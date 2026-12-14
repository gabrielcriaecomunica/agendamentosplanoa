import type {
  Barber,
  BlockedSlot,
  BusinessHour,
  OccupiedSlot,
} from "@/types/database";
import { addDaysISO, parseISODateLocal } from "./formatters";

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

export function minutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export interface AvailableSlot {
  time: string;
  availableBarberIds: string[];
}

function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): boolean {
  return startA < endB && endA > startB;
}

export const SPECIAL_OPEN_REASON_PREFIX = "__OPEN_DAY__:";

export function isSpecialOpenSlot(block: BlockedSlot): boolean {
  return block.reason.startsWith(SPECIAL_OPEN_REASON_PREFIX);
}

export function encodeSpecialOpenMeta(params: {
  breakStart?: string;
  breakEnd?: string;
  note?: string;
}): string {
  const bStart = (params.breakStart ?? "").trim();
  const bEnd = (params.breakEnd ?? "").trim();
  const note = (params.note ?? "").trim() || "Atendimento especial";
  return `${SPECIAL_OPEN_REASON_PREFIX}${bStart}|${bEnd}|${note}`;
}

export function decodeSpecialOpenMeta(reason: string): {
  breakStart?: string;
  breakEnd?: string;
  note: string;
} {
  if (!reason.startsWith(SPECIAL_OPEN_REASON_PREFIX)) {
    return { note: reason };
  }
  const raw = reason.slice(SPECIAL_OPEN_REASON_PREFIX.length);
  const parts = raw.split("|");
  if (parts.length >= 3) {
    const [bStart, bEnd, ...rest] = parts;
    return {
      breakStart: bStart || undefined,
      breakEnd: bEnd || undefined,
      note: rest.join("|").trim() || "Atendimento especial",
    };
  }
  return { note: raw.trim() || "Atendimento especial" };
}

export function isDateOpenForBooking(
  date: string,
  businessHours: BusinessHour[],
  blockedSlots: BlockedSlot[]
): boolean {
  const dayOfWeek = parseISODateLocal(date).getDay();
  const regular = businessHours.find((h) => h.dayOfWeek === dayOfWeek);
  if (regular?.isOpen) return true;
  return blockedSlots.some((b) => b.date === date && isSpecialOpenSlot(b));
}

export function isBarberFreeForSlot(params: {
  date: string;
  startMin: number;
  endMin: number;
  barberId: string;
  occupiedSlots: OccupiedSlot[];
  blockedSlots: BlockedSlot[];
}): boolean {
  const { date, startMin, endMin, barberId, occupiedSlots, blockedSlots } =
    params;

  // Verifica bloqueios administrativos (geral ou específico do barbeiro)
  for (const block of blockedSlots) {
    if (isSpecialOpenSlot(block)) continue;
    if (block.date !== date) continue;
    if (block.barberId !== "all" && block.barberId !== barberId) continue;

    if (block.allDay) return false;
    if (block.startTime && block.endTime) {
      const bStart = timeToMinutes(block.startTime);
      const bEnd = timeToMinutes(block.endTime);
      if (intervalsOverlap(startMin, endMin, bStart, bEnd)) {
        return false;
      }
    }
  }

  // Verifica horários já ocupados (sem expor dados pessoais de outros clientes)
  for (const occ of occupiedSlots) {
    if (occ.date !== date) continue;
    if (occ.assignedBarberId !== barberId) continue;

    const aStart = timeToMinutes(occ.startTime);
    const aEnd = timeToMinutes(occ.endTime);
    if (intervalsOverlap(startMin, endMin, aStart, aEnd)) {
      return false;
    }
  }

  return true;
}

export function getAvailableSlots(params: {
  date: string;
  serviceDurationMinutes: number;
  selectedBarberId: string | null;
  barbers: Barber[];
  businessHours: BusinessHour[];
  occupiedSlots: OccupiedSlot[];
  blockedSlots: BlockedSlot[];
  slotIntervalMinutes: number;
  nowTimeMinutes?: number;
}): AvailableSlot[] {
  const {
    date,
    serviceDurationMinutes,
    selectedBarberId,
    barbers,
    businessHours,
    occupiedSlots,
    blockedSlots,
    slotIntervalMinutes,
    nowTimeMinutes,
  } = params;

  const dayOfWeek = parseISODateLocal(date).getDay();
  const schedule = businessHours.find((h) => h.dayOfWeek === dayOfWeek);
  const specialOpens = blockedSlots.filter(
    (b) => b.date === date && isSpecialOpenSlot(b)
  );

  if ((!schedule || !schedule.isOpen) && specialOpens.length === 0) {
    return [];
  }

  const candidateBarbers = selectedBarberId
    ? barbers.filter((b) => b.id === selectedBarberId && b.active)
    : barbers.filter((b) => b.active);

  if (candidateBarbers.length === 0) {
    return [];
  }

  interface OpenWindow {
    openTime: string;
    closeTime: string;
    breakStart?: string;
    breakEnd?: string;
    barberId: string; // "all" ou id específico
  }

  const windows: OpenWindow[] = [];
  if (schedule?.isOpen) {
    windows.push({
      openTime: schedule.openTime,
      closeTime: schedule.closeTime,
      breakStart: schedule.breakStart,
      breakEnd: schedule.breakEnd,
      barberId: "all",
    });
  }

  for (const special of specialOpens) {
    const meta = decodeSpecialOpenMeta(special.reason);
    windows.push({
      openTime: special.startTime ?? "09:00",
      closeTime: special.endTime ?? "19:00",
      breakStart: meta.breakStart,
      breakEnd: meta.breakEnd,
      barberId: special.barberId,
    });
  }

  const slotMap = new Map<string, Set<string>>();

  for (const win of windows) {
    const windowBarbers =
      win.barberId === "all"
        ? candidateBarbers
        : candidateBarbers.filter((b) => b.id === win.barberId);

    if (windowBarbers.length === 0) continue;

    const openMin = timeToMinutes(win.openTime);
    const closeMin = timeToMinutes(win.closeTime);
    const breakStartMin = win.breakStart
      ? timeToMinutes(win.breakStart)
      : null;
    const breakEndMin = win.breakEnd ? timeToMinutes(win.breakEnd) : null;

    for (
      let startMin = openMin;
      startMin + serviceDurationMinutes <= closeMin;
      startMin += slotIntervalMinutes
    ) {
      if (nowTimeMinutes !== undefined && startMin <= nowTimeMinutes) {
        continue;
      }

      const endMin = startMin + serviceDurationMinutes;

      if (
        breakStartMin !== null &&
        breakEndMin !== null &&
        intervalsOverlap(startMin, endMin, breakStartMin, breakEndMin)
      ) {
        continue;
      }

      const freeBarbers = windowBarbers
        .filter((barber) =>
          isBarberFreeForSlot({
            date,
            startMin,
            endMin,
            barberId: barber.id,
            occupiedSlots,
            blockedSlots,
          })
        )
        .map((b) => b.id);

      if (freeBarbers.length > 0) {
        const timeStr = minutesToTime(startMin);
        const existingSet = slotMap.get(timeStr) ?? new Set<string>();
        for (const id of freeBarbers) {
          existingSet.add(id);
        }
        slotMap.set(timeStr, existingSet);
      }
    }
  }

  return Array.from(slotMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, barberSet]) => ({
      time,
      availableBarberIds: Array.from(barberSet),
    }));
}

export type BookingRecurrence = "single" | "biweekly" | "weekly";

export interface RecurringOccurrence {
  date: string;
  available: boolean;
  assignedBarberId: string | null;
  reason?: string;
}

export function getRecurringOccurrences(params: {
  startDate: string;
  startTime: string;
  recurrence: BookingRecurrence;
  serviceDurationMinutes: number;
  selectedBarberId: string | null;
  preferredAssignedBarberId: string | null;
  barbers: Barber[];
  businessHours: BusinessHour[];
  occupiedSlots: OccupiedSlot[];
  blockedSlots: BlockedSlot[];
  slotIntervalMinutes: number;
}): RecurringOccurrence[] {
  const {
    startDate,
    startTime,
    recurrence,
    serviceDurationMinutes,
    selectedBarberId,
    preferredAssignedBarberId,
    barbers,
    businessHours,
    occupiedSlots,
    blockedSlots,
    slotIntervalMinutes,
  } = params;

  const count = recurrence === "weekly" ? 4 : recurrence === "biweekly" ? 3 : 1;
  const stepDays =
    recurrence === "weekly" ? 7 : recurrence === "biweekly" ? 14 : 0;

  const result: RecurringOccurrence[] = [];

  for (let i = 0; i < count; i += 1) {
    const targetDate = i === 0 ? startDate : addDaysISO(startDate, i * stepDays);
    const daySlots = getAvailableSlots({
      date: targetDate,
      serviceDurationMinutes,
      selectedBarberId,
      barbers,
      businessHours,
      occupiedSlots,
      blockedSlots,
      slotIntervalMinutes,
    });
    const matched = daySlots.find((s) => s.time === startTime);

    if (matched && matched.availableBarberIds.length > 0) {
      const chosenBarber =
        preferredAssignedBarberId &&
        matched.availableBarberIds.includes(preferredAssignedBarberId)
          ? preferredAssignedBarberId
          : matched.availableBarberIds[0];

      result.push({
        date: targetDate,
        available: true,
        assignedBarberId: chosenBarber,
      });
    } else {
      const dayOpen = isDateOpenForBooking(
        targetDate,
        businessHours,
        blockedSlots
      );
      result.push({
        date: targetDate,
        available: false,
        assignedBarberId: null,
        reason: dayOpen ? "Horário ocupado" : "Fechado / bloqueado",
      });
    }
  }

  return result;
}
