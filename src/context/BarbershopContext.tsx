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
import { getInitials, toISODateLocal } from "@/lib/formatters";
import { minutesToTime, timeToMinutes } from "@/lib/slots";
import { supabaseConfig } from "@/lib/supabase/client";
import {
  dbDeleteBarber,
  dbDeleteBlockedSlot,
  dbDeleteService,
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
  Service,
} from "@/types/database";

const STORAGE_KEY = "planoa_barbershop_store_v2";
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

interface BarbershopSnapshot extends PersistedStore {
  todayISO: string;
  isHydrated: boolean;
  supabaseStatus: SupabaseStatus;
  syncMessage: string | null;
}

interface BarbershopContextValue extends BarbershopSnapshot {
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
  }) => Appointment;
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  updateBusinessHour: (dayOfWeek: number, patch: Partial<BusinessHour>) => void;
  updateSlotInterval: (minutes: number) => void;
  addBlockedSlot: (input: Omit<BlockedSlot, "id">) => void;
  removeBlockedSlot: (id: string) => void;
  resetDemoData: () => void;
  refreshFromSupabase: () => Promise<void>;
  clearSyncMessage: () => void;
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

const SERVER_SNAPSHOT: BarbershopSnapshot = {
  ...createDefaultStore(FALLBACK_ANCHOR_DATE),
  todayISO: FALLBACK_ANCHOR_DATE,
  isHydrated: false,
  supabaseStatus: supabaseConfig.isConfigured ? "checking" : "not_configured",
  syncMessage: null,
};

let clientSnapshot: BarbershopSnapshot | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function initClientSnapshot(): BarbershopSnapshot {
  if (clientSnapshot) return clientSnapshot;

  const realToday = toISODateLocal(new Date());
  const initialStatus: SupabaseStatus = supabaseConfig.isConfigured
    ? "checking"
    : "not_configured";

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
          businessHours: parsed.businessHours,
          blockedSlots: parsed.blockedSlots,
          profile: parsed.profile ?? DEFAULT_PROFILE,
          todayISO: realToday,
          isHydrated: true,
          supabaseStatus: initialStatus,
          syncMessage: null,
        };
        return clientSnapshot;
      }
    }
  } catch {
    // Ignora erro de localStorage corrompido
  }

  clientSnapshot = {
    ...createDefaultStore(realToday),
    todayISO: realToday,
    isHydrated: true,
    supabaseStatus: initialStatus,
    syncMessage: null,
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
    isHydrated: true,
  };

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
  } catch {
    // Ignora erro de quota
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
        "Alteração salva apenas localmente. Entre com sua conta administrativa do Supabase em /admin/login para gravar no banco.",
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
      setSnapshot({ supabaseStatus: "not_configured" });
      return;
    }

    const res = await fetchBarbershopFromSupabase();
    if (!res.ok) {
      setSnapshot({
        supabaseStatus:
          res.reason === "missing_tables" ? "missing_tables" : "error",
        syncMessage: res.reason === "error" ? res.message : null,
      });
      return;
    }

    const current = initClientSnapshot();
    setSnapshot({
      services:
        res.data.services.length > 0 ? res.data.services : current.services,
      barbers: res.data.barbers.length > 0 ? res.data.barbers : current.barbers,
      businessHours:
        res.data.businessHours.length > 0
          ? res.data.businessHours
          : current.businessHours,
      blockedSlots: res.data.blockedSlots,
      appointments: res.data.appointments,
      profile: res.data.profile ?? current.profile,
      supabaseStatus: "connected",
      syncMessage: null,
    });
  }, []);

  useEffect(() => {
    void refreshFromSupabase();
  }, [refreshFromSupabase]);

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
    (input: {
      serviceId: string;
      barberId: string | null;
      assignedBarberId: string;
      date: string;
      startTime: string;
      clientName: string;
      clientPhone: string;
    }): Appointment => {
      const service = snapshot.services.find((s) => s.id === input.serviceId);
      const duration = service?.durationMinutes ?? 30;
      const endTime = minutesToTime(timeToMinutes(input.startTime) + duration);
      const randomSuffix = String(Math.floor(1000 + Math.random() * 9000));

      const created: Appointment = {
        id: `apt-${Date.now()}`,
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
        createdAt: new Date().toISOString(),
      };

      updateClientStore((prev) => ({
        ...prev,
        appointments: [...prev.appointments, created],
      }));

      if (initClientSnapshot().supabaseStatus === "connected") {
        void dbInsertAppointment(created).then(handleSupabaseWriteResult);
      }

      return created;
    },
    [snapshot.services]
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

  const resetDemoData = useCallback(() => {
    const realToday = toISODateLocal(new Date());
    const fresh = createDefaultStore(realToday);
    setSnapshot({
      ...fresh,
      todayISO: realToday,
      isHydrated: true,
      syncMessage: null,
    });
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignora erro
    }
  }, []);

  const clearSyncMessage = useCallback(() => {
    setSnapshot({ syncMessage: null });
  }, []);

  const value = useMemo<BarbershopContextValue>(
    () => ({
      ...snapshot,
      addService,
      updateService,
      deleteService,
      addBarber,
      updateBarber,
      deleteBarber,
      createAppointment,
      updateAppointmentStatus,
      updateBusinessHour,
      updateSlotInterval,
      addBlockedSlot,
      removeBlockedSlot,
      resetDemoData,
      refreshFromSupabase,
      clearSyncMessage,
    }),
    [
      snapshot,
      addService,
      updateService,
      deleteService,
      addBarber,
      updateBarber,
      deleteBarber,
      createAppointment,
      updateAppointmentStatus,
      updateBusinessHour,
      updateSlotInterval,
      addBlockedSlot,
      removeBlockedSlot,
      resetDemoData,
      refreshFromSupabase,
      clearSyncMessage,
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
