"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Ban,
  CalendarDays,
  CalendarPlus,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Phone,
  X,
} from "lucide-react";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { PushNotificationBanner } from "@/components/admin/PushNotificationBanner";
import { WhatsAppReminderButton } from "@/components/admin/WhatsAppReminderButton";
import { useBarbershop } from "@/context/BarbershopContext";
import {
  formatCurrencyBRL,
  formatDateLongBR,
  formatDateShortBR,
  formatWeekdayShort,
} from "@/lib/formatters";
import type { Appointment } from "@/types/database";

export default function AdminDashboardPage() {
  const {
    todayISO,
    appointments,
    services,
    barbers,
    profile,
    isOwner,
    updateAppointmentStatus,
  } = useBarbershop();

  const todayAppointments = appointments
    .filter((a) => a.date === todayISO)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const [openDays, setOpenDays] = useState<Record<string, boolean>>({});

  const upcomingAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.date > todayISO && a.status !== "cancelled")
        .sort((a, b) => {
          const dateCmp = a.date.localeCompare(b.date);
          if (dateCmp !== 0) return dateCmp;
          return a.startTime.localeCompare(b.startTime);
        }),
    [appointments, todayISO]
  );

  const upcomingByDay = useMemo(() => {
    const grouped = new Map<string, Appointment[]>();
    for (const appt of upcomingAppointments) {
      const list = grouped.get(appt.date);
      if (list) {
        list.push(appt);
      } else {
        grouped.set(appt.date, [appt]);
      }
    }
    return Array.from(grouped.entries()).map(([date, items]) => ({
      date,
      items,
    }));
  }, [upcomingAppointments]);

  function toggleUpcomingDay(date: string) {
    setOpenDays((prev) => ({
      ...prev,
      [date]: !prev[date],
    }));
  }

  const activeToday = todayAppointments.filter((a) => a.status !== "cancelled");
  const completedCount = todayAppointments.filter(
    (a) => a.status === "completed"
  ).length;

  const estimatedRevenueCents = activeToday.reduce((acc, appt) => {
    const srv = services.find((s) => s.id === appt.serviceId);
    return acc + (srv?.priceCents ?? 0);
  }, 0);

  function renderAppointmentCard(appt: Appointment, showDateBadge = false) {
    const service = services.find((s) => s.id === appt.serviceId);
    const barber = barbers.find((b) => b.id === appt.assignedBarberId);

    return (
      <div
        key={appt.id}
        className="rounded-2xl border border-border-subtle bg-surface p-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-12 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-gold-500/35 bg-background px-1">
              {showDateBadge && (
                <span className="text-[10px] font-medium uppercase text-zinc-400">
                  {formatDateShortBR(appt.date)}
                </span>
              )}
              <span className="text-sm font-bold text-gold-400">
                {appt.startTime}
              </span>
              {!showDateBadge && (
                <span className="text-[10px] text-zinc-500">
                  {appt.endTime}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-foreground">
                {appt.clientName}
              </p>
              <p className="truncate text-xs text-zinc-400">
                {service?.name ?? "Serviço"} ·{" "}
                <span className="text-zinc-300">
                  {barber?.name ?? "Felipe"}
                </span>
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                  <Phone className="h-3 w-3 text-gold-400" />
                  {appt.clientPhone}
                </span>
                {appt.status !== "cancelled" && appt.status !== "completed" && (
                  <WhatsAppReminderButton
                    clientName={appt.clientName}
                    clientPhone={appt.clientPhone}
                    serviceName={service?.name ?? "Atendimento"}
                    barberName={barber?.name}
                    date={appt.date}
                    startTime={appt.startTime}
                    todayISO={todayISO}
                    address={profile.address}
                  />
                )}
              </div>
            </div>
          </div>

          <StatusBadge status={appt.status} />
        </div>

        {appt.status !== "completed" && appt.status !== "cancelled" && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-border-subtle pt-3">
            <button
              type="button"
              onClick={() => updateAppointmentStatus(appt.id, "completed")}
              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gold-500 px-3 text-xs font-semibold text-background hover:bg-gold-400 cursor-pointer"
            >
              <CheckCheck className="h-4 w-4" />
              Concluir
            </button>
            <button
              type="button"
              onClick={() => updateAppointmentStatus(appt.id, "cancelled")}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-crimson-700/60 bg-crimson-900/40 px-3 text-xs font-semibold text-red-200 cursor-pointer"
            >
              <X className="h-4 w-4" />
              Cancelar
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho do dia */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">
            Agenda do dia
          </p>
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">
            {formatDateLongBR(todayISO)}
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/agendar"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gold-500 px-3.5 py-2 text-xs font-semibold text-background hover:bg-gold-400"
          >
            <CalendarPlus className="h-4 w-4" />
            Marcar horário
          </Link>
          <Link
            href="/admin/historico"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-gold-500/40"
          >
            <History className="h-4 w-4 text-gold-400" />
            Histórico
          </Link>
          {isOwner && (
            <Link
              href="/admin/bloqueios"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-gold-500/40"
            >
              <Ban className="h-4 w-4 text-gold-400" />
              Bloquear horário
            </Link>
          )}
          <Link
            href="/admin/calendario"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-gold-500/40"
          >
            <CalendarDays className="h-4 w-4 text-gold-400" />
            Calendário
          </Link>
        </div>
      </div>

      <PushNotificationBanner />

      {/* Resumo objetivo */}
      <section
        className={`grid gap-2.5 sm:gap-4 ${
          isOwner ? "grid-cols-3" : "grid-cols-2"
        }`}
      >
        <div className="rounded-2xl border border-border-subtle bg-surface p-3.5 sm:p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Hoje
          </p>
          <p className="mt-1 text-2xl font-bold text-foreground">
            {activeToday.length}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {upcomingAppointments.length} próximos
          </p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-3.5 sm:p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Concluídos
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-300">
            {completedCount}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">hoje</p>
        </div>

        {isOwner && (
          <div className="rounded-2xl border border-border-subtle bg-surface p-3.5 sm:p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Previsão
            </p>
            <p className="mt-1 text-lg font-bold text-gold-400 sm:text-2xl">
              {formatCurrencyBRL(estimatedRevenueCents)}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500">bruto do dia</p>
          </div>
        )}
      </section>

      {/* Horários de hoje */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">
            Horários de hoje
          </h2>
          <Link
            href="/admin/agendamentos"
            className="text-xs font-semibold text-gold-400 hover:underline"
          >
            Ver todos
          </Link>
        </div>

        {todayAppointments.length === 0 ? (
          <div className="rounded-2xl border border-border-subtle bg-surface p-6 text-center">
            <Clock className="mx-auto h-7 w-7 text-zinc-500" />
            <p className="mt-2.5 text-sm font-medium text-zinc-300">
              Nenhum agendamento para hoje.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {todayAppointments.map((appt) => renderAppointmentCard(appt, false))}
          </div>
        )}
      </section>

      {/* Próximos agendamentos (dias futuros) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">
            Próximos agendamentos
          </h2>
          <Link
            href="/admin/agendamentos"
            className="text-xs font-medium text-gold-400 hover:underline"
          >
            {upcomingAppointments.length} agendado(s)
          </Link>
        </div>

        {upcomingAppointments.length === 0 ? (
          <div className="rounded-2xl border border-border-subtle bg-surface p-6 text-center">
            <p className="text-sm text-zinc-400">
              Nenhum agendamento futuro em aberto.
            </p>
            {appointments.length > 0 && (
              <Link
                href="/admin/agendamentos"
                className="mt-2 inline-block text-xs font-semibold text-gold-400 hover:underline"
              >
                Ver histórico completo ({appointments.length})
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {upcomingByDay.map((day) => {
              const isOpen = Boolean(openDays[day.date]);
              return (
                <div
                  key={day.date}
                  className="overflow-hidden rounded-2xl border border-border-subtle bg-surface"
                >
                  <button
                    type="button"
                    onClick={() => toggleUpcomingDay(day.date)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-3 p-3.5 text-left transition-colors hover:bg-white/[0.03] cursor-pointer sm:p-4"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-gold-500/35 bg-background px-1">
                        <span className="text-[10px] font-medium uppercase text-zinc-400">
                          {formatWeekdayShort(day.date)}
                        </span>
                        <span className="text-xs font-bold text-gold-400">
                          {formatDateShortBR(day.date)}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground sm:text-base">
                          {formatDateLongBR(day.date)}
                        </p>
                        <p className="text-xs text-zinc-400">
                          {day.items.length}{" "}
                          {day.items.length === 1
                            ? "agendamento"
                            : "agendamentos"}{" "}
                          · a partir das {day.items[0]?.startTime}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-gold-400">
                      <span className="hidden sm:inline">
                        {isOpen ? "Recolher" : "Ver horários"}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="h-5 w-5" />
                      ) : (
                        <ChevronDown className="h-5 w-5" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="space-y-2.5 border-t border-border-subtle bg-background/40 p-3 sm:p-4">
                      {day.items.map((appt) =>
                        renderAppointmentCard(appt, false)
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
