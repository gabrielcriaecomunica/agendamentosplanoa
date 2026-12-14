"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  buildInitialAppointments,
  buildInitialBlockedSlots,
  DEFAULT_PROFILE,
  INITIAL_BARBERS,
  INITIAL_BUSINESS_HOURS,
  INITIAL_SERVICES,
} from "@/lib/mock-data";
import {
  extractPhoneDigits,
  formatDateShortBR,
  getInitials,
  toISODateLocal,
} from "@/lib/formatters";
import { playNewAppointmentAlert } from "@/lib/sound";
import { minutesToTime, timeToMinutes } from "@/lib/slots";
import { getSupabaseClient, supabaseConfig } from "@/lib/supabase/client";
import {
  dbDeleteAppointment,
  dbDeleteBarber,
  dbDeleteBlockedSlot,
  dbDeleteCancelledAppointments,
  dbDeleteService,
  dbFindMyAppointment,
  dbFindMyAppointmentsByPhone,
  dbInsertAppointment,
  dbInsertBlockedSlot,
  dbUpdateAppointmentStatus,
  dbUpdateSlotInterval,
  dbUpsertBarber,
  dbUpsertBusinessHour,
  dbUpsertService,
  fetchBarbershopFromSupabase,
} from "@/lib/supabase/repository";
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

const STORAGE_KEY = "planoa_barbershop_store_v5";
const FALLBACK_ANCHOR_DATE = "2026-11-27";

export type SupabaseStatus =
  | "checking"
  | "connected"
  | "missing_tables"
  | "not_configured"
  | "error";

interface PersistedStore {
  services: Service[];
  barbers: Barber[];
  appointments: Appointment[];
  businessHours: BusinessHour[];
  blockedSlots: BlockedSlot[];
  profile: BarbershopProfile;
}

export interface NewBookingAlert {
  id: string;
  clientName: string;
  serviceName: string;
  date: string;
  startTime: string;
}

interface BarbershopSnapshot extends PersistedStore {
  todayISO: string;
  isHydrated: boolean;
  isAuthChecking: boolean;
  supabaseStatus: SupabaseStatus;
  isAuthenticated: boolean;
  adminEmail: string | null;
  occupiedSlots: OccupiedSlot[];
  syncMessage: string | null;
  newBookingAlert: NewBookingAlert | null;
}

interface BarbershopContextValue extends BarbershopSnapshot {
  isOwner: boolean;
  addService: (input: Omit<Service, "id" | "displayOrder">) => void;
  updateService: (id: string, patch: Partial<Service>) => void;
  deleteService: (id: string) => void;
  addBarber: (input: Omit<Barber, "id" | "avatarInitials">) => void;
  updateBarber: (id: string, patch: Partial<Barber>) => void;
  deleteBarber: (id: string) => void;
  createAppointment: (input: {
    serviceId: string;
    barberId: string | null;
    assignedBarberId: string;
    date: string;
    startTime: string;
    clientName: string;
    clientPhone: string;
    notes?: string;
    skipPushNotify?: boolean;
  }) => Promise<{ appointment?: Appointment; error?: string }>;
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  deleteAppointment: (id: string) => void;
  deleteCancelledAppointments: () => void;
  updateBusinessHour: (dayOfWeek: number, patch: Partial<BusinessHour>) => void;
  updateSlotInterval: (minutes: number) => void;
  addBlockedSlot: (input: Omit<BlockedSlot, "id">) => void;
  removeBlockedSlot: (id: string) => void;
  findMyAppointment: (
    code: string,
    phone: string
  ) => Promise<{ appointment: Appointment | null; error: string | null }>;
  findMyAppointmentsByPhone: (
    phone: string
  ) => Promise<{ appointments: Appointment[]; error: string | null }>;
  signOutAdmin: () => Promise<void>;
  resetDemoData: () => void;
  refreshFromSupabase: () => Promise<void>;
  clearSyncMessage: () => void;
  dismissNewBookingAlert: () => void;
}

function createDefaultStore(anchorDate: string): PersistedStore {
  return {
    services: INITIAL_SERVICES,
    barbers: INITIAL_BARBERS,
    appointments: buildInitialAppointments(anchorDate),
    businessHours: INITIAL_BUSINESS_HOURS,
    blockedSlots: buildInitialBlockedSlots(anchorDate),
    profile: DEFAULT_PROFILE,
  };
}

function toOccupiedSlots(appointments: Appointment[]): OccupiedSlot[] {
  return appointments
    .filter((a) => a.status !== "cancelled")
    .map((a) => ({
      assignedBarberId: a.assignedBarberId,
      date: a.date,
      startTime: a.startTime,
      endTime: a.endTime,
    }));
}

const DEFAULT_SERVER_STORE = createDefaultStore(FALLBACK_ANCHOR_DATE);

const SERVER_SNAPSHOT: BarbershopSnapshot = {
  ...DEFAULT_SERVER_STORE,
  appointments: supabaseConfig.isConfigured
    ? []
    : DEFAULT_SERVER_STORE.appointments,
  occupiedSlots: toOccupiedSlots(DEFAULT_SERVER_STORE.appointments),
  todayISO: FALLBACK_ANCHOR_DATE,
  isHydrated: false,
  isAuthChecking: supabaseConfig.isConfigured,
  supabaseStatus: supabaseConfig.isConfigured ? "checking" : "not_configured",
  isAuthenticated: false,
  adminEmail: null,
  syncMessage: null,
  newBookingAlert: null,
};

let clientSnapshot: BarbershopSnapshot | null = null;
const listeners = new Set<() => void>();
const knownAppointmentIds = new Set<string>();
let hasLoadedAdminAppointments = false;

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function initClientSnapshot(): BarbershopSnapshot {
  if (clientSnapshot) return clientSnapshot;

  const realToday = toISODateLocal(new Date());
  const isConfigured = supabaseConfig.isConfigured;
  const initialStatus: SupabaseStatus = isConfigured
    ? "checking"
    : "not_configured";

  if (!isConfigured) {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<PersistedStore>;
        if (
          Array.isArray(parsed.services) &&
          Array.isArray(parsed.barbers) &&
          Array.isArray(parsed.appointments) &&
          Array.isArray(parsed.businessHours) &&
          Array.isArray(parsed.blockedSlots)
        ) {
          clientSnapshot = {
            services: parsed.services,
            barbers: parsed.barbers,
            appointments: parsed.appointments,
            occupiedSlots: toOccupiedSlots(parsed.appointments),
            businessHours: parsed.businessHours,
            blockedSlots: parsed.blockedSlots,
            profile: parsed.profile ?? DEFAULT_PROFILE,
            todayISO: realToday,
            isHydrated: true,
            isAuthChecking: false,
            supabaseStatus: initialStatus,
            isAuthenticated: false,
            adminEmail: null,
            syncMessage: null,
            newBookingAlert: null,
          };
          return clientSnapshot;
        }
      }
    } catch {
      // Ignora erro de localStorage corrompido
    }
  }

  const fresh = createDefaultStore(realToday);
  clientSnapshot = {
    ...fresh,
    // Quando Supabase está configurado, nunca pré-popula agendamentos privados na memória pública
    appointments: isConfigured ? [] : fresh.appointments,
    occupiedSlots: isConfigured ? [] : toOccupiedSlots(fresh.appointments),
    todayISO: realToday,
    isHydrated: true,
    isAuthChecking: isConfigured,
    supabaseStatus: initialStatus,
    isAuthenticated: false,
    adminEmail: null,
    syncMessage: null,
    newBookingAlert: null,
  };
  return clientSnapshot;
}

function setSnapshot(patch: Partial<BarbershopSnapshot>) {
  const current = initClientSnapshot();
  clientSnapshot = {
    ...current,
    ...patch,
  };
  notifyListeners();
}

function updateClientStore(updater: (prev: PersistedStore) => PersistedStore) {
  const current = initClientSnapshot();
  const nextStore = updater({
    services: current.services,
    barbers: current.barbers,
    appointments: current.appointments,
    businessHours: current.businessHours,
    blockedSlots: current.blockedSlots,
    profile: current.profile,
  });

  clientSnapshot = {
    ...current,
    ...nextStore,
    occupiedSlots:
      current.supabaseStatus === "connected" && !current.isAuthenticated
        ? current.occupiedSlots
        : toOccupiedSlots(nextStore.appointments),
    isHydrated: true,
  };

  if (!supabaseConfig.isConfigured) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
    } catch {
      // Ignora erro de quota
    }
  }

  notifyListeners();
}

function handleSupabaseWriteResult(
  result: { error: { message: string; code?: string } | null } | undefined
) {
  if (!result?.error) return;
  const msg = result.error.message ?? "";
  if (
    result.error.code === "42501" ||
    msg.toLowerCase().includes("row-level security")
  ) {
    setSnapshot({
      syncMessage:
        "Permissão negada no banco: apenas o administrador autorizado (Felipe) pode alterar dados.",
    });
  } else {
    setSnapshot({
      syncMessage: `Aviso Supabase: ${msg}`,
    });
  }
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function getClientSnapshot(): BarbershopSnapshot {
  return initClientSnapshot();
}

function getServerSnapshot(): BarbershopSnapshot {
  return SERVER_SNAPSHOT;
}

const BarbershopContext = createContext<BarbershopContextValue | null>(null);

export function BarbershopProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const snapshot = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const refreshFromSupabase = useCallback(async () => {
    if (!supabaseConfig.isConfigured) {
      setSnapshot({
        supabaseStatus: "not_configured",
        isAuthChecking: false,
        isAuthenticated: false,
        adminEmail: null,
      });
      return;
    }

    const res = await fetchBarbershopFromSupabase();
    if (!res.ok) {
      setSnapshot({
        supabaseStatus:
          res.reason === "missing_tables" ? "missing_tables" : "error",
        isAuthChecking: false,
        isAuthenticated: false,
        adminEmail: null,
        appointments: [],
        syncMessage: res.reason === "error" ? res.message : null,
      });
      return;
    }

    const current = initClientSnapshot();
    const loadedServices =
      res.data.services.length > 0 ? res.data.services : current.services;

    let detectedNewAlert: NewBookingAlert | null = current.newBookingAlert;

    if (res.data.isAuthenticated) {
      if (!hasLoadedAdminAppointments) {
        for (const appt of res.data.appointments) {
          knownAppointmentIds.add(appt.id);
        }
        hasLoadedAdminAppointments = true;
      } else {
        const freshNew = res.data.appointments.filter(
          (a) => a.status !== "cancelled" && !knownAppointmentIds.has(a.id)
        );
        for (const appt of res.data.appointments) {
          knownAppointmentIds.add(appt.id);
        }

        if (freshNew.length > 0) {
          const latest = freshNew[freshNew.length - 1];
          const srvName =
            loadedServices.find((s) => s.id === latest.serviceId)?.name ??
            "Atendimento";

          detectedNewAlert = {
            id: latest.id,
            clientName: latest.clientName,
            serviceName: srvName,
            date: latest.date,
            startTime: latest.startTime,
          };

          playNewAppointmentAlert();

          // Garante notificação do sistema mesmo com o app aberto em primeiro plano
          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted" &&
            "serviceWorker" in navigator
          ) {
            void navigator.serviceWorker
              .getRegistration("/sw.js")
              .then((reg) => {
                if (reg) {
                  return reg.showNotification("Novo agendamento — Plano A", {
                    body: `${latest.clientName} · ${srvName} (${formatDateShortBR(
                      latest.date
                    )} às ${latest.startTime})`,
                    icon: "/icons/icon-192.png",
                    badge: "/icons/icon-192.png",
                    tag: `planoa-${latest.id}`,
                    data: { url: "/admin" },
                  });
                }
                return undefined;
              })
              .catch(() => undefined);
          }
        }
      }
    } else {
      knownAppointmentIds.clear();
      hasLoadedAdminAppointments = false;
      detectedNewAlert = null;
    }

    setSnapshot({
      services: loadedServices,
      barbers: res.data.barbers.length > 0 ? res.data.barbers : current.barbers,
      businessHours:
        res.data.businessHours.length > 0
          ? res.data.businessHours
          : current.businessHours,
      blockedSlots: res.data.blockedSlots,
      appointments: res.data.appointments,
      occupiedSlots: res.data.occupiedSlots,
      isAuthChecking: false,
      isAuthenticated: res.data.isAuthenticated,
      adminEmail: res.data.adminEmail,
      profile: res.data.profile ?? current.profile,
      supabaseStatus: "connected",
      syncMessage: null,
      newBookingAlert: detectedNewAlert,
    });
  }, []);

  useEffect(() => {
    void refreshFromSupabase();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshFromSupabase();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const supabase = getSupabaseClient();
    if (!supabase) {
      return () => {
        document.removeEventListener("visibilitychange", handleVisibility);
      };
    }

    const { data: subscription } = supabase.auth.onAuthStateChange(() => {
      void refreshFromSupabase();
    });

    // Mantém o painel sincronizado enquanto o app estiver aberto
    const channel = supabase
      .channel("planoa-admin-appointments")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "appointments" },
        () => {
          void refreshFromSupabase();
        }
      )
      .subscribe();

    const pollTimer = window.setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        initClientSnapshot().isAuthenticated
      ) {
        void refreshFromSupabase();
      }
    }, 12000);

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "PLANOA_NEW_BOOKING") {
        void refreshFromSupabase();
      }
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", handleSwMessage);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      subscription.subscription.unsubscribe();
      void supabase.removeChannel(channel);
      window.clearInterval(pollTimer);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      }
    };
  }, [refreshFromSupabase]);

  const signOutAdmin = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSnapshot({
      isAuthenticated: false,
      adminEmail: null,
      appointments: [],
      syncMessage: null,
    });
  }, []);

  const addService = useCallback(
    (input: Omit<Service, "id" | "displayOrder">) => {
      const current = initClientSnapshot();
      const created: Service = {
        ...input,
        id: `srv-${Date.now()}`,
        displayOrder: current.services.length + 1,
      };
      updateClientStore((prev) => ({
        ...prev,
        services: [...prev.services, created],
      }));
      if (current.supabaseStatus === "connected") {
        void dbUpsertService(created).then(handleSupabaseWriteResult);
      }
    },
    []
  );

  const updateService = useCallback((id: string, patch: Partial<Service>) => {
    let updatedItem: Service | null = null;
    updateClientStore((prev) => ({
      ...prev,
      services: prev.services.map((s) => {
        if (s.id !== id) return s;
        updatedItem = { ...s, ...patch };
        return updatedItem;
      }),
    }));
    if (initClientSnapshot().supabaseStatus === "connected" && updatedItem) {
      void dbUpsertService(updatedItem).then(handleSupabaseWriteResult);
    }
  }, []);

  const deleteService = useCallback((id: string) => {
    updateClientStore((prev) => ({
      ...prev,
      services: prev.services.filter((s) => s.id !== id),
    }));
    if (initClientSnapshot().supabaseStatus === "connected") {
      void dbDeleteService(id).then(handleSupabaseWriteResult);
    }
  }, []);

  const addBarber = useCallback(
    (input: Omit<Barber, "id" | "avatarInitials">) => {
      const created: Barber = {
        ...input,
        id: `brb-${Date.now()}`,
        avatarInitials: getInitials(input.name),
      };
      updateClientStore((prev) => ({
        ...prev,
        barbers: [...prev.barbers, created],
      }));
      if (initClientSnapshot().supabaseStatus === "connected") {
        void dbUpsertBarber(created).then(handleSupabaseWriteResult);
      }
    },
    []
  );

  const updateBarber = useCallback((id: string, patch: Partial<Barber>) => {
    let updatedItem: Barber | null = null;
    updateClientStore((prev) => ({
      ...prev,
      barbers: prev.barbers.map((b) => {
        if (b.id !== id) return b;
        const nextName = patch.name ?? b.name;
        updatedItem = {
          ...b,
          ...patch,
          avatarInitials: getInitials(nextName),
        };
        return updatedItem;
      }),
    }));
    if (initClientSnapshot().supabaseStatus === "connected" && updatedItem) {
      void dbUpsertBarber(updatedItem).then(handleSupabaseWriteResult);
    }
  }, []);

  const deleteBarber = useCallback((id: string) => {
    updateClientStore((prev) => ({
      ...prev,
      barbers: prev.barbers.filter((b) => b.id !== id),
    }));
    if (initClientSnapshot().supabaseStatus === "connected") {
      void dbDeleteBarber(id).then(handleSupabaseWriteResult);
    }
  }, []);

  const createAppointment = useCallback(
    async (input: {
      serviceId: string;
      barberId: string | null;
      assignedBarberId: string;
      date: string;
      startTime: string;
      clientName: string;
      clientPhone: string;
      notes?: string;
      skipPushNotify?: boolean;
    }): Promise<{ appointment?: Appointment; error?: string }> => {
      const current = initClientSnapshot();
      const service = current.services.find((s) => s.id === input.serviceId);
      const duration = service?.durationMinutes ?? 30;
      const endTime = minutesToTime(timeToMinutes(input.startTime) + duration);
      const randomSuffix = String(Math.floor(1000 + Math.random() * 9000));
      const uniquePart = Math.random().toString(36).slice(2, 6);

      const created: Appointment = {
        id: `apt-${Date.now()}-${uniquePart}`,
        code: `PA-${randomSuffix}`,
        serviceId: input.serviceId,
        barberId: input.barberId,
        assignedBarberId: input.assignedBarberId,
        date: input.date,
        startTime: input.startTime,
        endTime,
        clientName: input.clientName.trim(),
        clientPhone: input.clientPhone.trim(),
        status: "confirmed",
        notes: input.notes,
        createdAt: new Date().toISOString(),
      };

      if (input.skipPushNotify) {
        knownAppointmentIds.add(created.id);
      }

      if (supabaseConfig.isConfigured) {
        const res = await dbInsertAppointment(created);
        if (res?.error) {
          handleSupabaseWriteResult(res);
          return {
            error:
              "Não foi possível registrar o agendamento no momento. Tente novamente.",
          };
        }

        if (!input.skipPushNotify) {
          void fetch("/api/push/notify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ appointmentId: created.id }),
            keepalive: true,
          }).catch(() => undefined);
        }
      }

      if (current.supabaseStatus === "connected" && !current.isAuthenticated) {
        setSnapshot({
          occupiedSlots: [
            ...current.occupiedSlots,
            {
              assignedBarberId: created.assignedBarberId,
              date: created.date,
              startTime: created.startTime,
              endTime: created.endTime,
            },
          ],
        });
      } else {
        updateClientStore((prev) => ({
          ...prev,
          appointments: [...prev.appointments, created],
        }));
      }

      return { appointment: created };
    },
    []
  );

  const updateAppointmentStatus = useCallback(
    (id: string, status: AppointmentStatus) => {
      updateClientStore((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === id ? { ...a, status } : a
        ),
      }));
      if (initClientSnapshot().supabaseStatus === "connected") {
        void dbUpdateAppointmentStatus(id, status).then(
          handleSupabaseWriteResult
        );
      }
    },
    []
  );

  const deleteAppointment = useCallback((id: string) => {
    updateClientStore((prev) => ({
      ...prev,
      appointments: prev.appointments.filter((a) => a.id !== id),
    }));
    if (initClientSnapshot().supabaseStatus === "connected") {
      void dbDeleteAppointment(id).then(handleSupabaseWriteResult);
    }
  }, []);

  const deleteCancelledAppointments = useCallback(() => {
    updateClientStore((prev) => ({
      ...prev,
      appointments: prev.appointments.filter((a) => a.status !== "cancelled"),
    }));
    if (initClientSnapshot().supabaseStatus === "connected") {
      void dbDeleteCancelledAppointments().then(handleSupabaseWriteResult);
    }
  }, []);

  const updateBusinessHour = useCallback(
    (dayOfWeek: number, patch: Partial<BusinessHour>) => {
      let updatedHour: BusinessHour | null = null;
      updateClientStore((prev) => ({
        ...prev,
        businessHours: prev.businessHours.map((h) => {
          if (h.dayOfWeek !== dayOfWeek) return h;
          updatedHour = { ...h, ...patch };
          return updatedHour;
        }),
      }));
      if (initClientSnapshot().supabaseStatus === "connected" && updatedHour) {
        void dbUpsertBusinessHour(updatedHour).then(handleSupabaseWriteResult);
      }
    },
    []
  );

  const updateSlotInterval = useCallback((minutes: number) => {
    updateClientStore((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        slotIntervalMinutes: minutes,
      },
    }));
    if (initClientSnapshot().supabaseStatus === "connected") {
      void dbUpdateSlotInterval(minutes).then(handleSupabaseWriteResult);
    }
  }, []);

  const addBlockedSlot = useCallback((input: Omit<BlockedSlot, "id">) => {
    const created: BlockedSlot = {
      ...input,
      id: `blk-${Date.now()}`,
    };
    updateClientStore((prev) => ({
      ...prev,
      blockedSlots: [...prev.blockedSlots, created],
    }));
    if (initClientSnapshot().supabaseStatus === "connected") {
      void dbInsertBlockedSlot(created).then(handleSupabaseWriteResult);
    }
  }, []);

  const removeBlockedSlot = useCallback((id: string) => {
    updateClientStore((prev) => ({
      ...prev,
      blockedSlots: prev.blockedSlots.filter((b) => b.id !== id),
    }));
    if (initClientSnapshot().supabaseStatus === "connected") {
      void dbDeleteBlockedSlot(id).then(handleSupabaseWriteResult);
    }
  }, []);

  const findMyAppointmentsByPhone = useCallback(
    async (
      phone: string
    ): Promise<{ appointments: Appointment[]; error: string | null }> => {
      const current = initClientSnapshot();
      if (current.supabaseStatus === "connected") {
        const res = await dbFindMyAppointmentsByPhone(phone);
        return { appointments: res.data, error: res.error };
      }

      const phoneDigits = extractPhoneDigits(phone);
      const found = current.appointments
        .filter((a) => extractPhoneDigits(a.clientPhone) === phoneDigits)
        .sort((a, b) => {
          const dateCmp = b.date.localeCompare(a.date);
          if (dateCmp !== 0) return dateCmp;
          return b.startTime.localeCompare(a.startTime);
        });

      return { appointments: found, error: null };
    },
    []
  );

  const findMyAppointment = useCallback(
    async (
      code: string,
      phone: string
    ): Promise<{ appointment: Appointment | null; error: string | null }> => {
      const current = initClientSnapshot();
      if (current.supabaseStatus === "connected") {
        const res = await dbFindMyAppointment(code, phone);
        return { appointment: res.data, error: res.error };
      }

      const normalizedCode = code.trim().toUpperCase();
      const phoneDigits = extractPhoneDigits(phone);
      const found =
        current.appointments.find(
          (a) =>
            a.code.toUpperCase() === normalizedCode &&
            extractPhoneDigits(a.clientPhone) === phoneDigits
        ) ?? null;

      return { appointment: found, error: null };
    },
    []
  );

  const resetDemoData = useCallback(() => {
    const realToday = toISODateLocal(new Date());
    const fresh = createDefaultStore(realToday);
    setSnapshot({
      ...fresh,
      occupiedSlots: toOccupiedSlots(fresh.appointments),
      todayISO: realToday,
      isHydrated: true,
      syncMessage: null,
    });
    if (!supabaseConfig.isConfigured) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      } catch {
        // Ignora erro
      }
    }
  }, []);

  const clearSyncMessage = useCallback(() => {
    setSnapshot({ syncMessage: null });
  }, []);

  const dismissNewBookingAlert = useCallback(() => {
    setSnapshot({ newBookingAlert: null });
  }, []);

  const isOwner = useMemo(() => {
    if (!supabaseConfig.isConfigured) return true;
    if (!snapshot.isAuthenticated || !snapshot.adminEmail) return false;
    return snapshot.adminEmail.trim().toLowerCase() === "felipe@planoa.local";
  }, [snapshot.isAuthenticated, snapshot.adminEmail]);

  const value = useMemo<BarbershopContextValue>(
    () => ({
      ...snapshot,
      isOwner,
      addService,
      updateService,
      deleteService,
      addBarber,
      updateBarber,
      deleteBarber,
      createAppointment,
      updateAppointmentStatus,
      deleteAppointment,
      deleteCancelledAppointments,
      updateBusinessHour,
      updateSlotInterval,
      addBlockedSlot,
      removeBlockedSlot,
      findMyAppointment,
      findMyAppointmentsByPhone,
      signOutAdmin,
      resetDemoData,
      refreshFromSupabase,
      clearSyncMessage,
      dismissNewBookingAlert,
    }),
    [
      snapshot,
      isOwner,
      addService,
      updateService,
      deleteService,
      addBarber,
      updateBarber,
      deleteBarber,
      createAppointment,
      updateAppointmentStatus,
      deleteAppointment,
      deleteCancelledAppointments,
      updateBusinessHour,
      updateSlotInterval,
      addBlockedSlot,
      removeBlockedSlot,
      findMyAppointment,
      findMyAppointmentsByPhone,
      signOutAdmin,
      resetDemoData,
      refreshFromSupabase,
      clearSyncMessage,
      dismissNewBookingAlert,
    ]
  );

  return (
    <BarbershopContext.Provider value={value}>
      {children}
    </BarbershopContext.Provider>
  );
}

export function useBarbershop() {
  const ctx = useContext(BarbershopContext);
  if (!ctx) {
    throw new Error(
      "useBarbershop deve ser usado dentro de BarbershopProvider"
    );
  }
  return ctx;
}
