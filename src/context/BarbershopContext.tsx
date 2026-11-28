"use client";

import React, {
  createContext,
  useCallback,
  useContext,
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
import type {
  Appointment,
  AppointmentStatus,
  Barber,
  BarbershopProfile,
  BlockedSlot,
  BusinessHour,
  Service,
} from "@/types/database";

const STORAGE_KEY = "planoa_barbershop_store_v1";
const FALLBACK_ANCHOR_DATE = "2026-11-27";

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
  };
  return clientSnapshot;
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
    ...nextStore,
    todayISO: current.todayISO,
    isHydrated: true,
  };

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
  } catch {
    // Ignora erro de quota
  }

  notifyListeners();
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

  const addService = useCallback(
    (input: Omit<Service, "id" | "displayOrder">) => {
      updateClientStore((prev) => ({
        ...prev,
        services: [
          ...prev.services,
          {
            ...input,
            id: `srv-${Date.now()}`,
            displayOrder: prev.services.length + 1,
          },
        ],
      }));
    },
    []
  );

  const updateService = useCallback((id: string, patch: Partial<Service>) => {
    updateClientStore((prev) => ({
      ...prev,
      services: prev.services.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const deleteService = useCallback((id: string) => {
    updateClientStore((prev) => ({
      ...prev,
      services: prev.services.filter((s) => s.id !== id),
    }));
  }, []);

  const addBarber = useCallback(
    (input: Omit<Barber, "id" | "avatarInitials">) => {
      updateClientStore((prev) => ({
        ...prev,
        barbers: [
          ...prev.barbers,
          {
            ...input,
            id: `brb-${Date.now()}`,
            avatarInitials: getInitials(input.name),
          },
        ],
      }));
    },
    []
  );

  const updateBarber = useCallback((id: string, patch: Partial<Barber>) => {
    updateClientStore((prev) => ({
      ...prev,
      barbers: prev.barbers.map((b) => {
        if (b.id !== id) return b;
        const nextName = patch.name ?? b.name;
        return {
          ...b,
          ...patch,
          avatarInitials: getInitials(nextName),
        };
      }),
    }));
  }, []);

  const deleteBarber = useCallback((id: string) => {
    updateClientStore((prev) => ({
      ...prev,
      barbers: prev.barbers.filter((b) => b.id !== id),
    }));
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
    },
    []
  );

  const updateBusinessHour = useCallback(
    (dayOfWeek: number, patch: Partial<BusinessHour>) => {
      updateClientStore((prev) => ({
        ...prev,
        businessHours: prev.businessHours.map((h) =>
          h.dayOfWeek === dayOfWeek ? { ...h, ...patch } : h
        ),
      }));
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
  }, []);

  const addBlockedSlot = useCallback((input: Omit<BlockedSlot, "id">) => {
    updateClientStore((prev) => ({
      ...prev,
      blockedSlots: [
        ...prev.blockedSlots,
        {
          ...input,
          id: `blk-${Date.now()}`,
        },
      ],
    }));
  }, []);

  const removeBlockedSlot = useCallback((id: string) => {
    updateClientStore((prev) => ({
      ...prev,
      blockedSlots: prev.blockedSlots.filter((b) => b.id !== id),
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    const realToday = toISODateLocal(new Date());
    const fresh = createDefaultStore(realToday);
    clientSnapshot = {
      ...fresh,
      todayISO: realToday,
      isHydrated: true,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignora erro
    }
    notifyListeners();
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
