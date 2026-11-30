/**
 * Tipos de dados preparados para futura integração com Supabase (PostgreSQL).
 * Cada interface espelha a estrutura esperada das tabelas no banco.
 */

export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled";

export interface Service {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  priceCents: number;
  active: boolean;
  displayOrder: number;
}

export interface Barber {
  id: string;
  name: string;
  role: string;
  specialty: string;
  active: boolean;
  avatarInitials: string;
  avatarUrl?: string;
}

export interface Appointment {
  id: string;
  code: string;
  serviceId: string;
  barberId: string | null; // null representa preferência automática / alocado
  assignedBarberId: string; // barbeiro efetivo do atendimento
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  clientName: string;
  clientPhone: string;
  status: AppointmentStatus;
  notes?: string;
  createdAt: string;
}

export interface OccupiedSlot {
  assignedBarberId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface BusinessHour {
  dayOfWeek: number; // 0 (Domingo) .. 6 (Sábado)
  dayLabel: string;
  isOpen: boolean;
  openTime: string; // HH:mm
  closeTime: string; // HH:mm
  breakStart?: string; // HH:mm
  breakEnd?: string; // HH:mm
}

export interface BlockedSlot {
  id: string;
  date: string; // YYYY-MM-DD
  barberId: string | "all";
  allDay: boolean;
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  reason: string;
}

export interface BarbershopProfile {
  name: string;
  subtitle: string;
  address: string;
  neighborhood: string;
  phone: string;
  whatsappDigits: string;
  slotIntervalMinutes: number;
}
