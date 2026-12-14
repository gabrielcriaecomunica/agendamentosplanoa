"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import type { BookingRecurrence } from "@/lib/slots";
import type { Appointment } from "@/types/database";

const BOOKING_STORAGE_KEY = "planoa_booking_draft_v1";

export interface BookingDraft {
  serviceId: string | null;
  barberId: string | null;
  anyBarber: boolean;
  date: string | null;
  startTime: string | null;
  assignedBarberId: string | null;
  recurrence: BookingRecurrence;
  clientName: string;
  clientPhone: string;
  confirmedAppointment: Appointment | null;
  confirmedAppointments: Appointment[];
}

const INITIAL_DRAFT: BookingDraft = {
  serviceId: null,
  barberId: null,
  anyBarber: false,
  date: null,
  startTime: null,
  assignedBarberId: null,
  recurrence: "single",
  clientName: "",
  clientPhone: "",
  confirmedAppointment: null,
  confirmedAppointments: [],
};

interface BookingSnapshot {
  draft: BookingDraft;
  isDraftLoaded: boolean;
}

const SERVER_SNAPSHOT: BookingSnapshot = {
  draft: INITIAL_DRAFT,
  isDraftLoaded: false,
};

let clientBookingSnapshot: BookingSnapshot | null = null;
const bookingListeners = new Set<() => void>();

function notifyBookingListeners() {
  for (const listener of bookingListeners) {
    listener();
  }
}

function initClientBookingSnapshot(): BookingSnapshot {
  if (clientBookingSnapshot) return clientBookingSnapshot;
  try {
    const saved = window.sessionStorage.getItem(BOOKING_STORAGE_KEY);
    if (saved) {
      clientBookingSnapshot = {
        draft: { ...INITIAL_DRAFT, ...JSON.parse(saved) },
        isDraftLoaded: true,
      };
      return clientBookingSnapshot;
    }
  } catch {
    // Ignora erro
  }
  clientBookingSnapshot = {
    draft: INITIAL_DRAFT,
    isDraftLoaded: true,
  };
  return clientBookingSnapshot;
}

function updateDraft(updater: (prev: BookingDraft) => BookingDraft) {
  const current = initClientBookingSnapshot();
  const nextDraft = updater(current.draft);
  clientBookingSnapshot = {
    draft: nextDraft,
    isDraftLoaded: true,
  };
  try {
    window.sessionStorage.setItem(
      BOOKING_STORAGE_KEY,
      JSON.stringify(nextDraft)
    );
  } catch {
    // Ignora erro
  }
  notifyBookingListeners();
}

function subscribe(callback: () => void): () => void {
  bookingListeners.add(callback);
  return () => {
    bookingListeners.delete(callback);
  };
}

function getClientSnapshot(): BookingSnapshot {
  return initClientBookingSnapshot();
}

function getServerSnapshot(): BookingSnapshot {
  return SERVER_SNAPSHOT;
}

interface BookingContextValue {
  draft: BookingDraft;
  isDraftLoaded: boolean;
  selectService: (serviceId: string) => void;
  selectBarber: (barberId: string | null, anyBarber?: boolean) => void;
  selectDateTime: (
    date: string,
    startTime: string,
    assignedBarberId: string
  ) => void;
  setRecurrence: (recurrence: BookingRecurrence) => void;
  setClientInfo: (clientName: string, clientPhone: string) => void;
  setConfirmedAppointment: (
    appointment: Appointment,
    allAppointments?: Appointment[]
  ) => void;
  resetBooking: () => void;
}

const BookingContext = createContext<BookingContextValue | null>(null);

export function BookingProvider({ children }: { children: React.ReactNode }) {
  const snapshot = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const selectService = useCallback((serviceId: string) => {
    updateDraft((prev) => ({
      ...prev,
      serviceId,
      startTime: prev.serviceId === serviceId ? prev.startTime : null,
      confirmedAppointment: null,
      confirmedAppointments: [],
    }));
  }, []);

  const selectBarber = useCallback(
    (barberId: string | null, anyBarber = false) => {
      updateDraft((prev) => ({
        ...prev,
        barberId,
        anyBarber,
        startTime: null,
        assignedBarberId: null,
      }));
    },
    []
  );

  const selectDateTime = useCallback(
    (date: string, startTime: string, assignedBarberId: string) => {
      updateDraft((prev) => ({
        ...prev,
        date,
        startTime,
        assignedBarberId,
      }));
    },
    []
  );

  const setRecurrence = useCallback((recurrence: BookingRecurrence) => {
    updateDraft((prev) => ({
      ...prev,
      recurrence,
    }));
  }, []);

  const setClientInfo = useCallback(
    (clientName: string, clientPhone: string) => {
      updateDraft((prev) => ({
        ...prev,
        clientName,
        clientPhone,
      }));
    },
    []
  );

  const setConfirmedAppointment = useCallback(
    (appointment: Appointment, allAppointments?: Appointment[]) => {
      updateDraft((prev) => ({
        ...prev,
        confirmedAppointment: appointment,
        confirmedAppointments:
          allAppointments && allAppointments.length > 0
            ? allAppointments
            : [appointment],
      }));
    },
    []
  );

  const resetBooking = useCallback(() => {
    clientBookingSnapshot = {
      draft: INITIAL_DRAFT,
      isDraftLoaded: true,
    };
    try {
      window.sessionStorage.removeItem(BOOKING_STORAGE_KEY);
    } catch {
      // Ignora erro
    }
    notifyBookingListeners();
  }, []);

  const value = useMemo<BookingContextValue>(
    () => ({
      draft: snapshot.draft,
      isDraftLoaded: snapshot.isDraftLoaded,
      selectService,
      selectBarber,
      selectDateTime,
      setRecurrence,
      setClientInfo,
      setConfirmedAppointment,
      resetBooking,
    }),
    [
      snapshot,
      selectService,
      selectBarber,
      selectDateTime,
      setRecurrence,
      setClientInfo,
      setConfirmedAppointment,
      resetBooking,
    ]
  );

  return (
    <BookingContext.Provider value={value}>{children}</BookingContext.Provider>
  );
}

export function useBooking() {
  const ctx = useContext(BookingContext);
  if (!ctx) {
    throw new Error("useBooking deve ser usado dentro de BookingProvider");
  }
  return ctx;
}
