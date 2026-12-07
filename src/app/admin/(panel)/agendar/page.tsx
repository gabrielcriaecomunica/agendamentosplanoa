"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarPlus,
  Clock,
  Phone,
  Scissors,
  User,
} from "lucide-react";
import { WhatsAppReminderButton } from "@/components/admin/WhatsAppReminderButton";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import {
  addDaysISO,
  formatCurrencyBRL,
  formatDateLongBR,
  formatDateShortBR,
  formatDuration,
  formatPhoneMask,
  isValidBrazilPhone,
  parseISODateLocal,
} from "@/lib/formatters";
import {
  getAvailableSlots,
  isBarberFreeForSlot,
  timeToMinutes,
} from "@/lib/slots";
import type { Appointment } from "@/types/database";

function isIsoDateString(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function AdminBookAppointmentForm() {
  const searchParams = useSearchParams();
  const {
    todayISO,
    services,
    barbers,
    businessHours,
    occupiedSlots,
    blockedSlots,
    profile,
    isOwner,
    createAppointment,
  } = useBarbershop();

  const dateParam = searchParams.get("date");
  const initialDate = isIsoDateString(dateParam) ? dateParam : todayISO;
  const tomorrowISO = useMemo(() => addDaysISO(todayISO, 1), [todayISO]);

  const activeServices = useMemo(
    () =>
      services
        .filter((s) => s.active)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [services]
  );

  const activeBarbers = useMemo(
    () => barbers.filter((b) => b.active),
    [barbers]
  );

  const [customServiceId, setCustomServiceId] = useState<string | null>(null);
  const [customBarberId, setCustomBarberId] = useState<string | null>(null);
  const [customDate, setCustomDate] = useState<string | null>(null);
  const [customTime, setCustomTime] = useState<string | null>(null);
  const [manualTimeMode, setManualTimeMode] = useState(false);
  const [manualTime, setManualTime] = useState("09:00");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [lastCreated, setLastCreated] = useState<{
    appointment: Appointment;
    serviceName: string;
    barberName: string;
  } | null>(null);

  const selectedServiceId =
    customServiceId && activeServices.some((s) => s.id === customServiceId)
      ? customServiceId
      : activeServices[0]?.id ?? "";

  const selectedBarberId =
    customBarberId && activeBarbers.some((b) => b.id === customBarberId)
      ? customBarberId
      : activeBarbers[0]?.id ?? "";

  const selectedDate = customDate ?? initialDate;

  const selectedService = activeServices.find(
    (s) => s.id === selectedServiceId
  );
  const selectedBarber = activeBarbers.find((b) => b.id === selectedBarberId);

  const daySchedule = useMemo(() => {
    if (!isIsoDateString(selectedDate)) return undefined;
    const dayOfWeek = parseISODateLocal(selectedDate).getDay();
    return businessHours.find((h) => h.dayOfWeek === dayOfWeek);
  }, [businessHours, selectedDate]);

  const availableSlots = useMemo(() => {
    if (!selectedService || !selectedBarber || !isIsoDateString(selectedDate)) {
      return [];
    }
    return getAvailableSlots({
      date: selectedDate,
      serviceDurationMinutes: selectedService.durationMinutes,
      selectedBarberId: selectedBarber.id,
      barbers,
      businessHours,
      occupiedSlots,
      blockedSlots,
      slotIntervalMinutes: profile.slotIntervalMinutes,
    });
  }, [
    selectedService,
    selectedBarber,
    selectedDate,
    barbers,
    businessHours,
    occupiedSlots,
    blockedSlots,
    profile.slotIntervalMinutes,
  ]);

  const selectedSlotTime = manualTimeMode
    ? manualTime
    : customTime && availableSlots.some((s) => s.time === customTime)
      ? customTime
      : availableSlots[0]?.time ?? "";

  const manualSlotHasConflict = useMemo(() => {
    if (
      !manualTimeMode ||
      !selectedService ||
      !selectedBarber ||
      !manualTime ||
      !isIsoDateString(selectedDate)
    ) {
      return false;
    }
    const startMin = timeToMinutes(manualTime);
    const endMin = startMin + selectedService.durationMinutes;
    return !isBarberFreeForSlot({
      date: selectedDate,
      startMin,
      endMin,
      barberId: selectedBarber.id,
      occupiedSlots,
      blockedSlots,
    });
  }, [
    manualTimeMode,
    selectedService,
    selectedBarber,
    manualTime,
    selectedDate,
    occupiedSlots,
    blockedSlots,
  ]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedService || !selectedBarber) {
      setError("Cadastre e ative ao menos um serviço e um barbeiro.");
      return;
    }

    if (!isIsoDateString(selectedDate)) {
      setError("Selecione uma data válida.");
      return;
    }

    if (!selectedSlotTime || !/^\d{2}:\d{2}$/.test(selectedSlotTime)) {
      setError(
        "Selecione um horário disponível ou ative o encaixe manual para informar o horário."
      );
      return;
    }

    if (clientName.trim().length < 2) {
      setError("Informe o nome do cliente.");
      return;
    }

    if (!isValidBrazilPhone(clientPhone)) {
      setError("Informe um telefone/WhatsApp válido com DDD.");
      return;
    }

    setError("");
    setSubmitting(true);

    const res = await createAppointment({
      serviceId: selectedService.id,
      barberId: selectedBarber.id,
      assignedBarberId: selectedBarber.id,
      date: selectedDate,
      startTime: selectedSlotTime,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      skipPushNotify: true,
    });

    setSubmitting(false);

    if (res.error || !res.appointment) {
      setError(
        res.error ?? "Não foi possível salvar o agendamento. Tente novamente."
      );
      return;
    }

    setLastCreated({
      appointment: res.appointment,
      serviceName: selectedService.name,
      barberName: selectedBarber.name,
    });
    setClientName("");
    setClientPhone("");
    setCustomTime(null);
    setManualTimeMode(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">
            Atendimento presencial / WhatsApp
          </p>
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">
            Marcar horário para cliente
          </h1>
        </div>

        <Link
          href="/admin"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-gold-500/40"
        >
          Agenda do dia
        </Link>
      </div>

      {lastCreated && (
        <div className="rounded-2xl border border-emerald-500/45 bg-emerald-500/10 p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                <CalendarCheck2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Horário marcado com sucesso
                </p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {lastCreated.appointment.clientName} · {lastCreated.serviceName}
                </p>
                <p className="mt-0.5 text-xs text-zinc-300">
                  {formatDateLongBR(lastCreated.appointment.date)} às{" "}
                  <strong className="text-gold-400">
                    {lastCreated.appointment.startTime}
                  </strong>{" "}
                  · {lastCreated.barberName} ({lastCreated.appointment.code})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <WhatsAppReminderButton
                clientName={lastCreated.appointment.clientName}
                clientPhone={lastCreated.appointment.clientPhone}
                serviceName={lastCreated.serviceName}
                barberName={lastCreated.barberName}
                date={lastCreated.appointment.date}
                startTime={lastCreated.appointment.startTime}
                todayISO={todayISO}
                address={profile.address}
              />
              <Link
                href="/admin"
                className="inline-flex min-h-[32px] items-center rounded-lg border border-border-subtle bg-surface px-3 py-1 text-xs font-medium text-zinc-200 hover:border-gold-500/40"
              >
                Ver na agenda
              </Link>
            </div>
          </div>
        </div>
      )}

      {activeServices.length === 0 || activeBarbers.length === 0 ? (
        <div className="rounded-2xl border border-border-subtle bg-surface p-6 text-center text-sm text-zinc-300">
          Para marcar um horário, certifique-se de que há pelo menos um serviço
          e um barbeiro ativos.
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5"
        >
          {/* Dados do cliente */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gold-400">
              1. Dados do cliente
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-client-name"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Nome do cliente
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="admin-client-name"
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Ex.: João Silva"
                    className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background pl-10 pr-3.5 text-sm text-foreground placeholder:text-zinc-500 focus:border-gold-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-client-phone"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  WhatsApp / Telefone (com DDD)
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="admin-client-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    value={clientPhone}
                    onChange={(e) =>
                      setClientPhone(formatPhoneMask(e.target.value))
                    }
                    placeholder="(47) 99999-9999"
                    className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background pl-10 pr-3.5 text-sm text-foreground placeholder:text-zinc-500 focus:border-gold-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Serviço e Barbeiro */}
          <div className="space-y-3 border-t border-border-subtle pt-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gold-400">
              2. Serviço e profissional
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-service"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Serviço
                </label>
                <div className="relative">
                  <Scissors className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <select
                    id="admin-service"
                    value={selectedServiceId}
                    onChange={(e) => {
                      setCustomServiceId(e.target.value);
                      setCustomTime(null);
                    }}
                    className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background pl-10 pr-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
                  >
                    {activeServices.map((srv) => (
                      <option key={srv.id} value={srv.id}>
                        {isOwner
                          ? `${srv.name} — ${formatCurrencyBRL(srv.priceCents)} (${formatDuration(srv.durationMinutes)})`
                          : `${srv.name} (${formatDuration(srv.durationMinutes)})`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-barber"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Barbeiro
                </label>
                <select
                  id="admin-barber"
                  value={selectedBarberId}
                  onChange={(e) => {
                    setCustomBarberId(e.target.value);
                    setCustomTime(null);
                  }}
                  className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
                >
                  {activeBarbers.map((brb) => (
                    <option key={brb.id} value={brb.id}>
                      {brb.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Data e Horário */}
          <div className="space-y-3 border-t border-border-subtle pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gold-400">
                3. Data e horário
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCustomDate(todayISO);
                    setCustomTime(null);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    selectedDate === todayISO
                      ? "border-gold-500 bg-gold-500/15 text-gold-400"
                      : "border-border-subtle bg-background text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  Hoje ({formatDateShortBR(todayISO)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomDate(tomorrowISO);
                    setCustomTime(null);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    selectedDate === tomorrowISO
                      ? "border-gold-500 bg-gold-500/15 text-gold-400"
                      : "border-border-subtle bg-background text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  Amanhã ({formatDateShortBR(tomorrowISO)})
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-date"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Data do atendimento
                </label>
                <input
                  id="admin-date"
                  type="date"
                  required
                  value={selectedDate}
                  onChange={(e) => {
                    setCustomDate(e.target.value);
                    setCustomTime(null);
                  }}
                  className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-col justify-end">
                <label className="inline-flex min-h-[46px] items-center gap-2.5 rounded-xl border border-border-subtle bg-background px-3.5 text-xs text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={manualTimeMode}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setManualTimeMode(next);
                      if (next && selectedSlotTime) {
                        setManualTime(selectedSlotTime);
                      }
                    }}
                    className="h-4 w-4 accent-gold-500"
                  />
                  <span>Encaixe manual (digitar qualquer horário)</span>
                </label>
              </div>
            </div>

            {manualTimeMode ? (
              <div className="space-y-2.5">
                <div>
                  <label
                    htmlFor="admin-manual-time"
                    className="mb-1.5 block text-xs font-medium text-zinc-300"
                  >
                    Horário do encaixe
                  </label>
                  <div className="relative max-w-[200px]">
                    <Clock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      id="admin-manual-time"
                      type="time"
                      required
                      value={manualTime}
                      onChange={(e) => setManualTime(e.target.value)}
                      className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background pl-10 pr-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
                    />
                  </div>
                </div>

                {manualSlotHasConflict && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-500/45 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      Já existe outro agendamento, intervalo ou bloqueio neste
                      horário para {selectedBarber?.name}. Como está em encaixe
                      manual, você ainda pode salvar se desejar.
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-medium text-zinc-300">
                  Horários disponíveis ({formatDateLongBR(selectedDate)})
                </p>

                {!daySchedule?.isOpen ? (
                  <div className="rounded-xl border border-border-subtle bg-background p-4 text-xs text-zinc-400">
                    A barbearia está configurada como fechada neste dia da
                    semana. Se quiser atender mesmo assim, marque{" "}
                    <strong className="text-zinc-200">Encaixe manual</strong>{" "}
                    acima.
                  </div>
                ) : availableSlots.length === 0 ? (
                  <div className="rounded-xl border border-border-subtle bg-background p-4 text-xs text-zinc-400">
                    Não há horários livres na grade padrão para esta data e
                    duração. Se precisar encaixar, marque{" "}
                    <strong className="text-zinc-200">Encaixe manual</strong>{" "}
                    acima.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {availableSlots.map((slot) => {
                      const active = selectedSlotTime === slot.time;
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          onClick={() => setCustomTime(slot.time)}
                          className={`min-h-[44px] rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                            active
                              ? "border-gold-500 bg-gold-500 text-background shadow-sm"
                              : "border-border-subtle bg-background text-zinc-200 hover:border-gold-500/50 hover:text-gold-400"
                          }`}
                        >
                          {slot.time}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-crimson-700/60 bg-crimson-900/40 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          <Button type="submit" size="lg" fullWidth disabled={submitting}>
            <CalendarPlus className="h-5 w-5" />
            {submitting ? "Salvando agendamento..." : "Confirmar agendamento"}
          </Button>
        </form>
      )}
    </div>
  );
}

export default function AdminBookAppointmentPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border-subtle bg-surface p-6 text-center text-sm text-zinc-400">
          Carregando agenda...
        </div>
      }
    >
      <AdminBookAppointmentForm />
    </Suspense>
  );
}
