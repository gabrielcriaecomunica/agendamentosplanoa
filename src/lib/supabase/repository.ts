import type {
  Appointment,
  AppointmentStatus,
  Barber,
  BarbershopProfile,
  BlockedSlot,
  BusinessHour,
  OccupiedSlot,
  Service,
} from "@/types/database";
import { addDaysISO, toISODateLocal } from "@/lib/formatters";
import { getSupabaseClient } from "./client";

interface ServiceRow {
  id: string;
  name: string;
  description: string;
  duration_minutes: number;
  price_cents: number;
  active: boolean;
  display_order: number;
}

interface BarberRow {
  id: string;
  name: string;
  role: string;
  specialty: string;
  active: boolean;
  avatar_initials: string;
  avatar_url: string | null;
}

interface BusinessHourRow {
  day_of_week: number;
  day_label: string;
  is_open: boolean;
  open_time: string;
  close_time: string;
  break_start: string | null;
  break_end: string | null;
}

interface BlockedSlotRow {
  id: string;
  date: string;
  barber_id: string;
  all_day: boolean;
  start_time: string | null;
  end_time: string | null;
  reason: string;
}

interface AppointmentRow {
  id: string;
  code: string;
  service_id: string;
  barber_id: string | null;
  assigned_barber_id: string;
  date: string;
  start_time: string;
  end_time: string;
  client_name: string;
  client_phone: string;
  status: AppointmentStatus;
  notes: string | null;
  created_at: string;
}

interface OccupiedSlotRow {
  assigned_barber_id: string;
  date: string;
  start_time: string;
  end_time: string;
}

interface SettingsRow {
  id: string;
  name: string;
  subtitle: string;
  address: string;
  neighborhood: string;
  phone: string;
  whatsapp_digits: string;
  slot_interval_minutes: number;
}

function mapServiceFromRow(r: ServiceRow): Service {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    durationMinutes: r.duration_minutes,
    priceCents: r.price_cents,
    active: r.active,
    displayOrder: r.display_order,
  };
}

function mapBarberFromRow(r: BarberRow): Barber {
  return {
    id: r.id,
    name: r.name,
    role: r.role,
    specialty: r.specialty,
    active: r.active,
    avatarInitials: r.avatar_initials,
    avatarUrl: r.avatar_url ?? undefined,
  };
}

function mapHourFromRow(r: BusinessHourRow): BusinessHour {
  return {
    dayOfWeek: r.day_of_week,
    dayLabel: r.day_label,
    isOpen: r.is_open,
    openTime: r.open_time,
    closeTime: r.close_time,
    breakStart: r.break_start ?? undefined,
    breakEnd: r.break_end ?? undefined,
  };
}

function mapBlockFromRow(r: BlockedSlotRow): BlockedSlot {
  return {
    id: r.id,
    date: r.date.slice(0, 10),
    barberId: r.barber_id,
    allDay: r.all_day,
    startTime: r.start_time ?? undefined,
    endTime: r.end_time ?? undefined,
    reason: r.reason,
  };
}

function mapAppointmentFromRow(r: AppointmentRow): Appointment {
  return {
    id: r.id,
    code: r.code,
    serviceId: r.service_id,
    barberId: r.barber_id,
    assignedBarberId: r.assigned_barber_id,
    date: r.date.slice(0, 10),
    startTime: r.start_time,
    endTime: r.end_time,
    clientName: r.client_name,
    clientPhone: r.client_phone,
    status: r.status,
    notes: r.notes ?? undefined,
    createdAt: r.created_at,
  };
}

export interface RemoteBarbershopData {
  services: Service[];
  barbers: Barber[];
  businessHours: BusinessHour[];
  blockedSlots: BlockedSlot[];
  appointments: Appointment[]; // preenchido somente quando admin autenticado
  occupiedSlots: OccupiedSlot[]; // horários ocupados para o cliente agendar
  isAuthenticated: boolean;
  adminEmail: string | null;
  profile: BarbershopProfile | null;
}

export async function checkIsAuthorizedAdmin(userId: string): Promise<{
  authorized: boolean;
  missingTables: boolean;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { authorized: false, missingTables: false };
  }

  const { data, error } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    const missingTables =
      error.code === "PGRST205" || error.message.includes("schema cache");
    return { authorized: false, missingTables };
  }

  return { authorized: Boolean(data?.user_id), missingTables: false };
}

export async function fetchBarbershopFromSupabase(): Promise<
  | { ok: true; data: RemoteBarbershopData }
  | { ok: false; reason: "not_configured" | "missing_tables" | "error"; message: string }
> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      reason: "not_configured",
      message: "Variáveis de ambiente do Supabase não configuradas.",
    };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const session = sessionData.session;

  let isAuthenticated = false;
  if (session?.user?.id) {
    const adminCheck = await checkIsAuthorizedAdmin(session.user.id);
    if (adminCheck.missingTables) {
      return {
        ok: false,
        reason: "missing_tables",
        message: "Execute o arquivo supabase/schema.sql no SQL Editor do Supabase.",
      };
    }
    isAuthenticated = adminCheck.authorized;
  }

  const today = toISODateLocal(new Date());
  const toDate = addDaysISO(today, 30);

  const [servicesRes, barbersRes, hoursRes, blocksRes, settingsRes] =
    await Promise.all([
      supabase.from("services").select("*").order("display_order"),
      supabase.from("barbers").select("*").order("created_at"),
      supabase.from("business_hours").select("*").order("day_of_week"),
      supabase.from("blocked_slots").select("*").order("date"),
      supabase
        .from("barbershop_settings")
        .select("*")
        .eq("id", "default")
        .maybeSingle(),
    ]);

  const baseError =
    servicesRes.error ??
    barbersRes.error ??
    hoursRes.error ??
    blocksRes.error ??
    settingsRes.error;

  if (baseError) {
    if (
      baseError.code === "PGRST205" ||
      baseError.message.includes("schema cache")
    ) {
      return {
        ok: false,
        reason: "missing_tables",
        message: "Execute o arquivo supabase/schema.sql no SQL Editor do Supabase.",
      };
    }
    return {
      ok: false,
      reason: "error",
      message: baseError.message,
    };
  }

  let appointments: Appointment[] = [];
  let occupiedSlots: OccupiedSlot[] = [];

  if (isAuthenticated) {
    // Admin autenticado: consulta a lista completa de agendamentos
    const apptsRes = await supabase
      .from("appointments")
      .select("*")
      .order("date")
      .order("start_time");

    if (apptsRes.error) {
      return {
        ok: false,
        reason: "error",
        message: apptsRes.error.message,
      };
    }

    appointments = ((apptsRes.data ?? []) as AppointmentRow[]).map(
      mapAppointmentFromRow
    );
    occupiedSlots = appointments
      .filter((a) => a.status !== "cancelled")
      .map((a) => ({
        assignedBarberId: a.assignedBarberId,
        date: a.date,
        startTime: a.startTime,
        endTime: a.endTime,
      }));
  } else {
    // Cliente público: consulta apenas horários ocupados anonimizados via RPC
    const occRes = await supabase.rpc("get_occupied_slots", {
      p_from_date: today,
      p_to_date: toDate,
    });

    if (!occRes.error && Array.isArray(occRes.data)) {
      occupiedSlots = (occRes.data as OccupiedSlotRow[]).map((r) => ({
        assignedBarberId: r.assigned_barber_id,
        date: r.date.slice(0, 10),
        startTime: r.start_time,
        endTime: r.end_time,
      }));
    }
  }

  const settings = settingsRes.data as SettingsRow | null;

  return {
    ok: true,
    data: {
      services: ((servicesRes.data ?? []) as ServiceRow[]).map(mapServiceFromRow),
      barbers: ((barbersRes.data ?? []) as BarberRow[]).map(mapBarberFromRow),
      businessHours: ((hoursRes.data ?? []) as BusinessHourRow[]).map(
        mapHourFromRow
      ),
      blockedSlots: ((blocksRes.data ?? []) as BlockedSlotRow[]).map(
        mapBlockFromRow
      ),
      appointments,
      occupiedSlots,
      isAuthenticated,
      adminEmail: isAuthenticated ? (session?.user?.email ?? null) : null,
      profile: settings
        ? {
            name: settings.name,
            subtitle: settings.subtitle,
            address: settings.address,
            neighborhood: settings.neighborhood,
            phone: settings.phone,
            whatsappDigits: settings.whatsapp_digits,
            slotIntervalMinutes: settings.slot_interval_minutes,
          }
        : null,
    },
  };
}

export async function dbFindMyAppointmentsByPhone(
  phone: string
): Promise<{ data: Appointment[]; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase.rpc("get_my_appointments_by_phone", {
    p_phone: phone.trim(),
  });

  if (error) {
    return { data: [], error: error.message };
  }

  const rows = (data ?? []) as AppointmentRow[];
  return { data: rows.map(mapAppointmentFromRow), error: null };
}

export async function dbFindMyAppointment(
  code: string,
  phone: string
): Promise<{ data: Appointment | null; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: null, error: null };
  }

  const { data, error } = await supabase.rpc("get_my_appointment", {
    p_code: code.trim(),
    p_phone: phone.trim(),
  });

  if (error) {
    return { data: null, error: error.message };
  }

  const rows = (data ?? []) as AppointmentRow[];
  if (rows.length === 0) {
    return { data: null, error: null };
  }

  return { data: mapAppointmentFromRow(rows[0]), error: null };
}

export async function dbInsertAppointment(appt: Appointment) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: null };

  const { error } = await supabase.from("appointments").insert({
    id: appt.id,
    code: appt.code,
    service_id: appt.serviceId,
    barber_id: appt.barberId,
    assigned_barber_id: appt.assignedBarberId,
    date: appt.date,
    start_time: appt.startTime,
    end_time: appt.endTime,
    client_name: appt.clientName,
    client_phone: appt.clientPhone,
    status: appt.status,
    notes: appt.notes ?? null,
    created_at: appt.createdAt,
  });

  return { error };
}

export async function dbUpdateAppointmentStatus(
  id: string,
  status: AppointmentStatus
) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: null };
  return supabase.from("appointments").update({ status }).eq("id", id);
}

export async function dbDeleteAppointment(id: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: null };
  return supabase.from("appointments").delete().eq("id", id);
}

export async function dbDeleteCancelledAppointments() {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: null };
  return supabase.from("appointments").delete().eq("status", "cancelled");
}

export async function dbUpsertService(service: Service) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: null };
  return supabase.from("services").upsert({
    id: service.id,
    name: service.name,
    description: service.description,
    duration_minutes: service.durationMinutes,
    price_cents: service.priceCents,
    active: service.active,
    display_order: service.displayOrder,
  });
}

export async function dbDeleteService(id: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: null };
  return supabase.from("services").delete().eq("id", id);
}

export async function dbUpsertBarber(barber: Barber) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: null };
  return supabase.from("barbers").upsert({
    id: barber.id,
    name: barber.name,
    role: barber.role,
    specialty: barber.specialty,
    active: barber.active,
    avatar_initials: barber.avatarInitials,
    avatar_url: barber.avatarUrl ?? null,
  });
}

export async function dbDeleteBarber(id: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: null };
  return supabase.from("barbers").delete().eq("id", id);
}

export async function dbUpsertBusinessHour(hour: BusinessHour) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: null };
  return supabase.from("business_hours").upsert({
    day_of_week: hour.dayOfWeek,
    day_label: hour.dayLabel,
    is_open: hour.isOpen,
    open_time: hour.openTime,
    close_time: hour.closeTime,
    break_start: hour.breakStart ?? null,
    break_end: hour.breakEnd ?? null,
  });
}

export async function dbUpdateSlotInterval(minutes: number) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: null };
  return supabase
    .from("barbershop_settings")
    .update({ slot_interval_minutes: minutes })
    .eq("id", "default");
}

export async function dbInsertBlockedSlot(slot: BlockedSlot) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: null };
  return supabase.from("blocked_slots").insert({
    id: slot.id,
    date: slot.date,
    barber_id: slot.barberId,
    all_day: slot.allDay,
    start_time: slot.startTime ?? null,
    end_time: slot.endTime ?? null,
    reason: slot.reason,
  });
}

export async function dbDeleteBlockedSlot(id: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: null };
  return supabase.from("blocked_slots").delete().eq("id", id);
}
