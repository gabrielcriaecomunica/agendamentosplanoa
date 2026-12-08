"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { WhatsAppReminderButton } from "@/components/admin/WhatsAppReminderButton";
import { useBarbershop } from "@/context/BarbershopContext";
import {
  formatDateLongBR,
  formatMonthYearBR,
  parseISODateLocal,
  toISODateLocal,
} from "@/lib/formatters";
import { decodeSpecialOpenMeta, isSpecialOpenSlot } from "@/lib/slots";

const WEEK_HEADERS = ["D", "S", "T", "Q", "Q", "S", "S"];

export default function AdminCalendarPage() {
  const { todayISO, appointments, services, barbers, blockedSlots, profile } =
    useBarbershop();

  const todayParsed = useMemo(() => parseISODateLocal(todayISO), [todayISO]);
  const [customSelectedDate, setCustomSelectedDate] = useState<string | null>(
    null
  );
  const [customMonth, setCustomMonth] = useState<{
    year: number;
    month: number;
  } | null>(null);

  const selectedDate = customSelectedDate ?? todayISO;
  const viewYear = customMonth?.year ?? todayParsed.getFullYear();
  const viewMonth = customMonth?.month ?? todayParsed.getMonth();

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: { iso: string | null; day: number | null }[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ iso: null, day: null });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = toISODateLocal(new Date(viewYear, viewMonth, day));
      cells.push({ iso, day });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const dayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.date === selectedDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [appointments, selectedDate]
  );

  const dayBlocks = useMemo(
    () => blockedSlots.filter((b) => b.date === selectedDate),
    [blockedSlots, selectedDate]
  );

  function goPrevMonth() {
    if (viewMonth === 0) {
      setCustomMonth({ year: viewYear - 1, month: 11 });
    } else {
      setCustomMonth({ year: viewYear, month: viewMonth - 1 });
    }
  }

  function goNextMonth() {
    if (viewMonth === 11) {
      setCustomMonth({ year: viewYear + 1, month: 0 });
    } else {
      setCustomMonth({ year: viewYear, month: viewMonth + 1 });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">
          Visão mensal
        </p>
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">
          Calendário
        </h1>
      </div>

      <section className="rounded-2xl border border-border-subtle bg-surface p-4">
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Mês anterior"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-subtle bg-background text-zinc-200 hover:border-gold-500/40 cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <h2 className="text-base font-semibold text-foreground">
            {formatMonthYearBR(viewYear, viewMonth)}
          </h2>

          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Próximo mês"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-subtle bg-background text-zinc-200 hover:border-gold-500/40 cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEK_HEADERS.map((label, index) => (
            <div
              key={`${label}-${index}`}
              className="py-1 text-xs font-semibold text-zinc-500"
            >
              {label}
            </div>
          ))}

          {calendarCells.map((cell, idx) => {
            if (!cell.iso || !cell.day) {
              return <div key={`empty-${idx}`} className="h-11" />;
            }

            const count = appointments.filter(
              (a) => a.date === cell.iso && a.status !== "cancelled"
            ).length;
            const hasBlock = blockedSlots.some(
              (b) => b.date === cell.iso && !isSpecialOpenSlot(b)
            );
            const hasSpecialOpen = blockedSlots.some(
              (b) => b.date === cell.iso && isSpecialOpenSlot(b)
            );
            const isSelected = selectedDate === cell.iso;
            const isToday = todayISO === cell.iso;

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setCustomSelectedDate(cell.iso!)}
                className={`relative flex h-12 flex-col items-center justify-center rounded-xl border text-sm font-medium transition-all cursor-pointer ${
                  isSelected
                    ? "border-gold-500 bg-gold-500 text-background font-bold"
                    : isToday
                    ? "border-gold-500/50 bg-background text-gold-400"
                    : "border-transparent bg-background/40 text-foreground hover:border-border-subtle"
                }`}
              >
                <span>{cell.day}</span>
                <div className="mt-0.5 flex items-center gap-1">
                  {count > 0 && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-background" : "bg-gold-400"
                      }`}
                    />
                  )}
                  {hasSpecialOpen && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-emerald-950" : "bg-emerald-400"
                      }`}
                    />
                  )}
                  {hasBlock && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-crimson-900" : "bg-crimson-700"
                      }`}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-border-subtle pt-3 text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-gold-400" />
            Com agendamentos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Dia liberado
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-crimson-700" />
            Com bloqueio
          </span>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">
            {formatDateLongBR(selectedDate)}
          </h2>
          {selectedDate >= todayISO && (
            <Link
              href={`/admin/agendar?date=${selectedDate}`}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-gold-500 px-3 py-1.5 text-xs font-semibold text-background hover:bg-gold-400"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Marcar nesta data
            </Link>
          )}
        </div>

        {dayBlocks.length > 0 && (
          <div className="space-y-2">
            {dayBlocks.map((blk) => {
              const barber =
                blk.barberId === "all"
                  ? "Toda a barbearia"
                  : barbers.find((b) => b.id === blk.barberId)?.name ??
                    "Barbeiro";
              if (isSpecialOpenSlot(blk)) {
                const meta = decodeSpecialOpenMeta(blk.reason);
                return (
                  <div
                    key={blk.id}
                    className="rounded-xl border border-emerald-500/45 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200"
                  >
                    <span className="font-semibold">Abertura especial:</span>{" "}
                    {blk.startTime ?? "09:00"} às {blk.endTime ?? "19:00"} ·{" "}
                    {barber} ({meta.note})
                  </div>
                );
              }
              return (
                <div
                  key={blk.id}
                  className="rounded-xl border border-crimson-700/50 bg-crimson-900/30 px-4 py-2.5 text-xs text-red-200"
                >
                  <span className="font-semibold">Bloqueio:</span>{" "}
                  {blk.allDay
                    ? "Dia inteiro"
                    : `${blk.startTime} às ${blk.endTime}`}{" "}
                  · {barber} ({blk.reason})
                </div>
              );
            })}
          </div>
        )}

        {dayAppointments.length === 0 ? (
          <div className="rounded-2xl border border-border-subtle bg-surface p-6 text-center text-sm text-zinc-400">
            Nenhum agendamento nesta data.
          </div>
        ) : (
          <div className="space-y-2.5">
            {dayAppointments.map((appt) => {
              const service = services.find((s) => s.id === appt.serviceId);
              const barber = barbers.find(
                (b) => b.id === appt.assignedBarberId
              );
              return (
                <div
                  key={appt.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gold-400">
                      {appt.startTime} - {appt.endTime}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-foreground">
                      {appt.clientName}
                    </p>
                    <p className="truncate text-xs text-zinc-400">
                      {service?.name} · {barber?.name}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {appt.status !== "cancelled" &&
                      appt.status !== "completed" && (
                        <WhatsAppReminderButton
                          clientName={appt.clientName}
                          clientPhone={appt.clientPhone}
                          serviceName={service?.name ?? "Atendimento"}
                          barberName={barber?.name}
                          date={appt.date}
                          startTime={appt.startTime}
                          todayISO={todayISO}
                          address={profile.address}
                          compact
                        />
                      )}
                    <StatusBadge status={appt.status} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
