import type {
  Appointment,
  Barber,
  BlockedSlot,
  BusinessHour,
} from "@/types/database";
import { parseISODateLocal } from "./formatters";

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

export function isBarberFreeForSlot(params: {
  date: string;
  startMin: number;
  endMin: number;
  barberId: string;
  appointments: Appointment[];
  blockedSlots: BlockedSlot[];
}): boolean {
  const { date, startMin, endMin, barberId, appointments, blockedSlots } =
    params;

  // Verifica bloqueios administrativos (geral ou específico do barbeiro)
  for (const block of blockedSlots) {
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

  // Verifica agendamentos ativos (não cancelados)
  for (const appt of appointments) {
    if (appt.date !== date) continue;
    if (appt.status === "cancelled") continue;
    if (appt.assignedBarberId !== barberId) continue;

    const aStart = timeToMinutes(appt.startTime);
    const aEnd = timeToMinutes(appt.endTime);
    if (intervalsOverlap(startMin, endMin, aStart, aEnd)) {
      return false;
    }
  }

  return true;
}

export function getAvailableSlots(params: {
  date: string;
  serviceDurationMinutes: number;
  selectedBarberId: string | null; // null = qualquer barbeiro disponível
  barbers: Barber[];
  businessHours: BusinessHour[];
  appointments: Appointment[];
  blockedSlots: BlockedSlot[];
  slotIntervalMinutes: number;
  nowTimeMinutes?: number; // se a data for hoje, filtra horários passados
}): AvailableSlot[] {
  const {
    date,
    serviceDurationMinutes,
    selectedBarberId,
    barbers,
    businessHours,
    appointments,
    blockedSlots,
    slotIntervalMinutes,
    nowTimeMinutes,
  } = params;

  const dayOfWeek = parseISODateLocal(date).getDay();
  const schedule = businessHours.find((h) => h.dayOfWeek === dayOfWeek);
  if (!schedule || !schedule.isOpen) {
    return [];
  }

  const candidateBarbers = selectedBarberId
    ? barbers.filter((b) => b.id === selectedBarberId && b.active)
    : barbers.filter((b) => b.active);

  if (candidateBarbers.length === 0) {
    return [];
  }

  const openMin = timeToMinutes(schedule.openTime);
  const closeMin = timeToMinutes(schedule.closeTime);
  const breakStartMin = schedule.breakStart
    ? timeToMinutes(schedule.breakStart)
    : null;
  const breakEndMin = schedule.breakEnd ? timeToMinutes(schedule.breakEnd) : null;

  const slots: AvailableSlot[] = [];

  for (
    let startMin = openMin;
    startMin + serviceDurationMinutes <= closeMin;
    startMin += slotIntervalMinutes
  ) {
    if (nowTimeMinutes !== undefined && startMin <= nowTimeMinutes) {
      continue;
    }

    const endMin = startMin + serviceDurationMinutes;

    // Respeita horário de intervalo/almoço da barbearia
    if (
      breakStartMin !== null &&
      breakEndMin !== null &&
      intervalsOverlap(startMin, endMin, breakStartMin, breakEndMin)
    ) {
      continue;
    }

    const freeBarbers = candidateBarbers
      .filter((barber) =>
        isBarberFreeForSlot({
          date,
          startMin,
          endMin,
          barberId: barber.id,
          appointments,
          blockedSlots,
        })
      )
      .map((b) => b.id);

    if (freeBarbers.length > 0) {
      slots.push({
        time: minutesToTime(startMin),
        availableBarberIds: freeBarbers,
      });
    }
  }

  return slots;
}
