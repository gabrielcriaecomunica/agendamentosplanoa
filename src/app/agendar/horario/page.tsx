"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarX2,
  CheckCircle2,
  ChevronRight,
  Repeat,
} from "lucide-react";
import { BookingHeader } from "@/components/booking/BookingHeader";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import { useBooking } from "@/context/BookingContext";
import {
  addDaysISO,
  formatDateLongBR,
  formatDateShortBR,
  formatWeekdayShort,
  parseISODateLocal,
} from "@/lib/formatters";
import {
  getAvailableSlots,
  getRecurringOccurrences,
  isDateOpenForBooking,
  type BookingRecurrence,
} from "@/lib/slots";

const DAYS_TO_SHOW = 31;

const RECURRENCE_OPTIONS: {
  value: BookingRecurrence;
  label: string;
  hint: string;
}[] = [
  { value: "single", label: "Avulso", hint: "Só esta vez" },
  { value: "biweekly", label: "A cada 15 dias", hint: "3 horários" },
  { value: "weekly", label: "Semanal", hint: "4 semanas" },
];

export default function SelectSchedulePage() {
  const router = useRouter();
  const {
    todayISO,
    services,
    barbers,
    businessHours,
    occupiedSlots,
    blockedSlots,
    profile,
  } = useBarbershop();
  const { draft, isDraftLoaded, selectDateTime, setRecurrence } = useBooking();

  const selectedService = services.find((s) => s.id === draft.serviceId);
  const selectedBarber = draft.anyBarber
    ? null
    : barbers.find((b) => b.id === draft.barberId) ?? null;

  const daysList = useMemo(() => {
    return Array.from({ length: DAYS_TO_SHOW }, (_, idx) => {
      const iso = addDaysISO(todayISO, idx);
      const d = parseISODateLocal(iso);
      const dateOpenBySchedule = isDateOpenForBooking(
        iso,
        businessHours,
        blockedSlots
      );
      const isOpen =
        dateOpenBySchedule &&
        (!selectedService ||
          getAvailableSlots({
            date: iso,
            serviceDurationMinutes: selectedService.durationMinutes,
            selectedBarberId: draft.anyBarber ? null : draft.barberId,
            barbers,
            businessHours,
            occupiedSlots: [],
            blockedSlots,
            slotIntervalMinutes: profile.slotIntervalMinutes,
          }).length > 0);

      return {
        iso,
        dayNumber: String(d.getDate()).padStart(2, "0"),
        monthShort: formatDateShortBR(iso).slice(3),
        weekday: idx === 0 ? "Hoje" : formatWeekdayShort(iso),
        isOpen,
      };
    });
  }, [
    todayISO,
    selectedService,
    draft.anyBarber,
    draft.barberId,
    barbers,
    businessHours,
    blockedSlots,
    profile.slotIntervalMinutes,
  ]);

  const [userSelectedDate, setUserSelectedDate] = useState<string | null>(null);

  const activeDate = useMemo(() => {
    if (
      userSelectedDate &&
      daysList.some((d) => d.iso === userSelectedDate && d.isOpen)
    ) {
      return userSelectedDate;
    }
    if (draft.date && daysList.some((d) => d.iso === draft.date && d.isOpen)) {
      return draft.date;
    }
    return daysList.find((d) => d.isOpen)?.iso ?? todayISO;
  }, [userSelectedDate, draft.date, daysList, todayISO]);

  const slots = useMemo(() => {
    if (!selectedService) return [];
    return getAvailableSlots({
      date: activeDate,
      serviceDurationMinutes: selectedService.durationMinutes,
      selectedBarberId: draft.anyBarber ? null : draft.barberId,
      barbers,
      businessHours,
      occupiedSlots,
      blockedSlots,
      slotIntervalMinutes: profile.slotIntervalMinutes,
    });
  }, [
    selectedService,
    activeDate,
    draft.anyBarber,
    draft.barberId,
    barbers,
    businessHours,
    occupiedSlots,
    blockedSlots,
    profile.slotIntervalMinutes,
  ]);

  const recurringPreview = useMemo(() => {
    if (
      draft.recurrence === "single" ||
      !selectedService ||
      !draft.date ||
      !draft.startTime
    ) {
      return [];
    }
    return getRecurringOccurrences({
      startDate: draft.date,
      startTime: draft.startTime,
      recurrence: draft.recurrence,
      serviceDurationMinutes: selectedService.durationMinutes,
      selectedBarberId: draft.anyBarber ? null : draft.barberId,
      preferredAssignedBarberId: draft.assignedBarberId,
      barbers,
      businessHours,
      occupiedSlots,
      blockedSlots,
      slotIntervalMinutes: profile.slotIntervalMinutes,
    });
  }, [
    draft.recurrence,
    draft.date,
    draft.startTime,
    draft.anyBarber,
    draft.barberId,
    draft.assignedBarberId,
    selectedService,
    barbers,
    businessHours,
    occupiedSlots,
    blockedSlots,
    profile.slotIntervalMinutes,
  ]);

  const confirmedPreviewCount = recurringPreview.filter(
    (item) => item.available
  ).length;

  if (
    isDraftLoaded &&
    (!selectedService || (!draft.anyBarber && !selectedBarber))
  ) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <BookingHeader
          backHref="/agendar/barbeiro"
          step={3}
          totalSteps={4}
          title="Data e horário"
        />
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 text-center">
          <p className="text-base text-zinc-300">
            Escolha primeiro o serviço e o barbeiro.
          </p>
          <Link href="/agendar/servico" className="mt-5 w-full max-w-xs">
            <Button fullWidth>Voltar para serviços</Button>
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BookingHeader
        backHref="/agendar/barbeiro"
        step={3}
        totalSteps={4}
        title="Data e horário"
      />

      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-32 pt-5">
        {selectedService && (
          <div className="mb-5 flex flex-wrap items-center gap-2 text-xs text-zinc-300">
            <span className="rounded-lg border border-border-subtle bg-surface px-2.5 py-1">
              {selectedService.name}
            </span>
            <span className="rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-gold-400">
              {draft.anyBarber ? "Qualquer barbeiro" : selectedBarber?.name}
            </span>
          </div>
        )}

        <section>
          <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            1. Selecione o dia
          </h2>
          <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
            {daysList.map((day) => {
              const isSelected = activeDate === day.iso;
              return (
                <button
                  key={day.iso}
                  type="button"
                  disabled={!day.isOpen}
                  onClick={() => setUserSelectedDate(day.iso)}
                  className={`flex min-w-[68px] flex-col items-center justify-center rounded-2xl border py-3 px-2 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                    isSelected
                      ? "border-gold-500 bg-gold-500 text-background shadow-md"
                      : "border-border-subtle bg-surface text-foreground hover:border-zinc-700"
                  }`}
                >
                  <span
                    className={`text-[11px] font-medium ${
                      isSelected ? "text-background/80" : "text-zinc-400"
                    }`}
                  >
                    {day.weekday}
                  </span>
                  <span className="mt-0.5 text-lg font-bold leading-tight">
                    {day.dayNumber}
                  </span>
                  <span
                    className={`mt-0.5 text-[10px] uppercase ${
                      isSelected
                        ? "text-background/75"
                        : "text-zinc-500"
                    }`}
                  >
                    {day.isOpen ? day.monthShort : "Fechado"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              2. Horários disponíveis
            </h2>
            <span className="text-xs font-medium text-gold-400">
              {formatDateLongBR(activeDate)}
            </span>
          </div>

          {slots.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-border-subtle bg-surface px-4 py-10 text-center">
              <CalendarX2 className="h-8 w-8 text-zinc-500" />
              <p className="mt-3 text-sm font-medium text-zinc-300">
                Nenhum horário disponível neste dia.
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Selecione outra data acima para visualizar novos horários.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {slots.map((slot) => {
                const isSelected =
                  draft.date === activeDate && draft.startTime === slot.time;
                return (
                  <button
                    key={slot.time}
                    type="button"
                    onClick={() =>
                      selectDateTime(
                        activeDate,
                        slot.time,
                        slot.availableBarberIds[0]
                      )
                    }
                    className={`flex min-h-[48px] items-center justify-center rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? "border-gold-500 bg-gold-500 text-background shadow-md"
                        : "border-border-subtle bg-surface text-foreground hover:border-gold-500/50"
                    }`}
                  >
                    {slot.time}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Frequência opcional (Avulso por padrão, A cada 15 dias ou Semanal) */}
        <section className="mt-6">
          <div className="mb-2.5 flex items-center gap-1.5">
            <Repeat className="h-3.5 w-3.5 text-gold-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              3. Frequência (opcional)
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {RECURRENCE_OPTIONS.map((opt) => {
              const selected = draft.recurrence === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRecurrence(opt.value)}
                  className={`flex min-h-[56px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-all cursor-pointer ${
                    selected
                      ? "border-gold-500 bg-gold-500/15 text-gold-400 shadow-sm"
                      : "border-border-subtle bg-surface text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  <span className="text-xs font-bold leading-tight">
                    {opt.label}
                  </span>
                  <span
                    className={`mt-0.5 text-[10px] ${
                      selected ? "text-gold-400/80" : "text-zinc-500"
                    }`}
                  >
                    {opt.hint}
                  </span>
                </button>
              );
            })}
          </div>

          {draft.recurrence !== "single" && (
            <div className="mt-3 rounded-2xl border border-border-subtle bg-surface p-3.5">
              {!draft.date || !draft.startTime ? (
                <p className="text-xs text-zinc-400">
                  Selecione um dia e horário acima para ver as próximas datas
                  reservadas.
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-zinc-300">
                    Horários incluídos nesta frequência ({draft.startTime}):
                  </p>
                  <div className="space-y-1.5">
                    {recurringPreview.map((occ) => (
                      <div
                        key={occ.date}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-background px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-foreground">
                          {formatDateLongBR(occ.date)}
                        </span>
                        {occ.available ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Livre
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-zinc-400">
                            <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
                            {occ.reason ?? "Indisponível"} (pulado)
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border-subtle bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-4 px-4 py-3.5">
          <div className="min-w-0">
            <p className="text-xs text-zinc-400">Data e hora</p>
            <p className="truncate text-sm font-semibold text-foreground">
              {draft.date && draft.startTime
                ? `${formatDateLongBR(draft.date)} · ${draft.startTime}${
                    draft.recurrence !== "single" && confirmedPreviewCount > 1
                      ? ` (${confirmedPreviewCount}x)`
                      : ""
                  }`
                : "Escolha um horário"}
            </p>
          </div>

          <Button
            size="lg"
            disabled={!draft.date || !draft.startTime}
            onClick={() => router.push("/agendar/dados")}
            className="shrink-0"
          >
            Continuar
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
