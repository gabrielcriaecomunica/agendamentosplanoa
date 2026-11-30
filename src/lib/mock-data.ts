import type {
  Appointment,
  Barber,
  BarbershopProfile,
  BlockedSlot,
  BusinessHour,
  Service,
} from "@/types/database";
import { addDaysISO } from "./formatters";

export const DEFAULT_PROFILE: BarbershopProfile = {
  name: "Barbearia Plano A",
  subtitle: "Cortes clássicos, navalha e precisão",
  address: "R. Dr. Pedro Rangel, 548",
  neighborhood: "São João, Itajaí - SC, 88304-430",
  phone: "(11) 98420-1010",
  whatsappDigits: "5511984201010",
  slotIntervalMinutes: 30,
};

export const INITIAL_SERVICES: Service[] = [
  {
    id: "srv-corte",
    name: "Corte Tradicional ou Degradê",
    description: "Acabamento na navalha, lavagem e finalização.",
    durationMinutes: 40,
    priceCents: 5500,
    active: true,
    displayOrder: 1,
  },
  {
    id: "srv-barba",
    name: "Barba Completa na Navalha",
    description: "Toalha quente, alinhamento preciso e pós-barba.",
    durationMinutes: 30,
    priceCents: 4000,
    active: true,
    displayOrder: 2,
  },
  {
    id: "srv-combo",
    name: "Combo Plano A (Corte + Barba)",
    description: "Experiência completa de corte, barba e sobrancelha.",
    durationMinutes: 60,
    priceCents: 8500,
    active: true,
    displayOrder: 3,
  },
  {
    id: "srv-maquina",
    name: "Corte na Máquina",
    description: "Corte uniforme com acabamento limpo na navalha.",
    durationMinutes: 25,
    priceCents: 3500,
    active: true,
    displayOrder: 4,
  },
  {
    id: "srv-sobrancelha",
    name: "Sobrancelha na Navalha",
    description: "Design discreto e limpeza dos fios.",
    durationMinutes: 15,
    priceCents: 2000,
    active: true,
    displayOrder: 5,
  },
];

export const INITIAL_BARBERS: Barber[] = [
  {
    id: "brb-felipe",
    name: "Felipe",
    role: "Barbeiro",
    specialty: "Cortes clássicos, degradê e barba na navalha",
    active: true,
    avatarInitials: "FE",
  },
];

export const INITIAL_BUSINESS_HOURS: BusinessHour[] = [
  {
    dayOfWeek: 0,
    dayLabel: "Domingo",
    isOpen: false,
    openTime: "09:00",
    closeTime: "14:00",
  },
  {
    dayOfWeek: 1,
    dayLabel: "Segunda-feira",
    isOpen: false,
    openTime: "09:00",
    closeTime: "19:00",
  },
  {
    dayOfWeek: 2,
    dayLabel: "Terça-feira",
    isOpen: true,
    openTime: "09:00",
    closeTime: "20:00",
    breakStart: "12:00",
    breakEnd: "13:00",
  },
  {
    dayOfWeek: 3,
    dayLabel: "Quarta-feira",
    isOpen: true,
    openTime: "09:00",
    closeTime: "20:00",
    breakStart: "12:00",
    breakEnd: "13:00",
  },
  {
    dayOfWeek: 4,
    dayLabel: "Quinta-feira",
    isOpen: true,
    openTime: "09:00",
    closeTime: "20:00",
    breakStart: "12:00",
    breakEnd: "13:00",
  },
  {
    dayOfWeek: 5,
    dayLabel: "Sexta-feira",
    isOpen: true,
    openTime: "09:00",
    closeTime: "20:00",
    breakStart: "12:00",
    breakEnd: "13:00",
  },
  {
    dayOfWeek: 6,
    dayLabel: "Sábado",
    isOpen: true,
    openTime: "09:00",
    closeTime: "18:00",
  },
];

export function buildInitialAppointments(todayISO: string): Appointment[] {
  const tomorrowISO = addDaysISO(todayISO, 1);
  const inTwoDaysISO = addDaysISO(todayISO, 2);

  return [
    {
      id: "apt-101",
      code: "PA-1042",
      serviceId: "srv-combo",
      barberId: "brb-felipe",
      assignedBarberId: "brb-felipe",
      date: todayISO,
      startTime: "09:30",
      endTime: "10:30",
      clientName: "Marcelo Henrique",
      clientPhone: "(11) 99124-3380",
      status: "completed",
      createdAt: `${todayISO}T08:15:00`,
    },
    {
      id: "apt-102",
      code: "PA-1043",
      serviceId: "srv-corte",
      barberId: "brb-felipe",
      assignedBarberId: "brb-felipe",
      date: todayISO,
      startTime: "11:00",
      endTime: "11:40",
      clientName: "Thiago Almeida",
      clientPhone: "(11) 98711-2094",
      status: "confirmed",
      createdAt: `${todayISO}T08:40:00`,
    },
    {
      id: "apt-103",
      code: "PA-1044",
      serviceId: "srv-barba",
      barberId: "brb-felipe",
      assignedBarberId: "brb-felipe",
      date: todayISO,
      startTime: "14:00",
      endTime: "14:30",
      clientName: "Bruno Siqueira",
      clientPhone: "(11) 99605-4412",
      status: "confirmed",
      createdAt: `${todayISO}T09:10:00`,
    },
    {
      id: "apt-104",
      code: "PA-1045",
      serviceId: "srv-combo",
      barberId: "brb-felipe",
      assignedBarberId: "brb-felipe",
      date: todayISO,
      startTime: "16:30",
      endTime: "17:30",
      clientName: "Felipe Nogueira",
      clientPhone: "(11) 98233-7741",
      status: "pending",
      createdAt: `${todayISO}T10:05:00`,
    },
    {
      id: "apt-105",
      code: "PA-1046",
      serviceId: "srv-corte",
      barberId: "brb-felipe",
      assignedBarberId: "brb-felipe",
      date: tomorrowISO,
      startTime: "10:00",
      endTime: "10:40",
      clientName: "Rodrigo Vasconcelos",
      clientPhone: "(11) 99440-1129",
      status: "confirmed",
      createdAt: `${todayISO}T11:20:00`,
    },
    {
      id: "apt-106",
      code: "PA-1047",
      serviceId: "srv-combo",
      barberId: "brb-felipe",
      assignedBarberId: "brb-felipe",
      date: inTwoDaysISO,
      startTime: "15:00",
      endTime: "16:00",
      clientName: "Eduardo Pires",
      clientPhone: "(11) 99302-6618",
      status: "pending",
      createdAt: `${todayISO}T12:00:00`,
    },
  ];
}

export function buildInitialBlockedSlots(todayISO: string): BlockedSlot[] {
  const tomorrowISO = addDaysISO(todayISO, 1);
  return [
    {
      id: "blk-1",
      date: tomorrowISO,
      barberId: "brb-felipe",
      allDay: false,
      startTime: "17:00",
      endTime: "20:00",
      reason: "Compromisso pessoal",
    },
  ];
}
