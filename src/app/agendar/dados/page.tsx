"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Phone, User } from "lucide-react";
import { BookingHeader } from "@/components/booking/BookingHeader";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import { useBooking } from "@/context/BookingContext";
import {
  formatCurrencyBRL,
  formatDateLongBR,
  formatDateShortBR,
  formatPhoneMask,
  isValidBrazilPhone,
} from "@/lib/formatters";
import { getRecurringOccurrences } from "@/lib/slots";
import type { Appointment } from "@/types/database";

export default function ClientDetailsPage() {
  const router = useRouter();
  const {
    services,
    barbers,
    businessHours,
    occupiedSlots,
    blockedSlots,
    profile,
    createAppointment,
  } = useBarbershop();
  const { draft, isDraftLoaded, setClientInfo, setConfirmedAppointment } =
    useBooking();

  const [name, setName] = useState(draft.clientName);
  const [phone, setPhone] = useState(draft.clientPhone);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const selectedService = services.find((s) => s.id === draft.serviceId);
  const assignedBarber = barbers.find(
    (b) => b.id === (draft.assignedBarberId ?? draft.barberId)
  );

  const recurringOccurrences = useMemo(() => {
    if (!selectedService || !draft.date || !draft.startTime) return [];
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
    }).filter((occ) => occ.available && occ.assignedBarberId);
  }, [
    selectedService,
    draft.date,
    draft.startTime,
    draft.recurrence,
    draft.anyBarber,
    draft.barberId,
    draft.assignedBarberId,
    barbers,
    businessHours,
    occupiedSlots,
    blockedSlots,
    profile.slotIntervalMinutes,
  ]);

  if (
    isDraftLoaded &&
    (!selectedService || !draft.date || !draft.startTime || !assignedBarber)
  ) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <BookingHeader
          backHref="/agendar/horario"
          step={4}
          totalSteps={4}
          title="Seus dados"
        />
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 text-center">
          <p className="text-base text-zinc-300">
            Selecione o serviço, barbeiro e horário antes de finalizar.
          </p>
          <Link href="/agendar/servico" className="mt-5 w-full max-w-xs">
            <Button fullWidth>Iniciar agendamento</Button>
          </Link>
        </main>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedService || !draft.date || !draft.startTime || !assignedBarber) {
      return;
    }

    if (name.trim().length < 2) {
      setError("Informe seu nome completo.");
      return;
    }

    if (!isValidBrazilPhone(phone)) {
      setError("Informe um telefone/WhatsApp válido com DDD.");
      return;
    }

    setError("");
    setClientInfo(name.trim(), phone.trim());
    setSubmitting(true);

    const targets =
      recurringOccurrences.length > 0
        ? recurringOccurrences
        : [
            {
              date: draft.date,
              available: true,
              assignedBarberId: assignedBarber.id,
            },
          ];

    const recurrenceNote =
      draft.recurrence === "weekly"
        ? "Agendamento semanal"
        : draft.recurrence === "biweekly"
          ? "Agendamento a cada 15 dias"
          : undefined;

    const createdList: Appointment[] = [];

    for (let i = 0; i < targets.length; i += 1) {
      const target = targets[i];
      const targetBarberId = target.assignedBarberId ?? assignedBarber.id;
      const res = await createAppointment({
        serviceId: selectedService.id,
        barberId: draft.anyBarber ? null : draft.barberId,
        assignedBarberId: targetBarberId,
        date: target.date,
        startTime: draft.startTime,
        clientName: name.trim(),
        clientPhone: phone.trim(),
        notes: recurrenceNote,
        skipPushNotify: i > 0,
      });

      if (res.error || !res.appointment) {
        if (i === 0) {
          setSubmitting(false);
          setError(
            res.error ??
              "Não foi possível confirmar o agendamento. Tente novamente."
          );
          return;
        }
        break;
      }

      createdList.push(res.appointment);
    }

    setSubmitting(false);

    if (createdList.length === 0) {
      setError("Não foi possível confirmar o agendamento. Tente novamente.");
      return;
    }

    setConfirmedAppointment(createdList[0], createdList);
    router.push("/agendar/confirmacao");
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BookingHeader
        backHref="/agendar/horario"
        step={4}
        totalSteps={4}
        title="Seus dados"
      />

      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-10 pt-5">
        {/* Resumo do agendamento */}
        {selectedService && draft.date && draft.startTime && assignedBarber && (
          <section className="mb-6 rounded-2xl border border-gold-500/35 bg-surface p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">
              Resumo do agendamento
            </p>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">Serviço</span>
                <span className="font-semibold text-foreground text-right">
                  {selectedService.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">Barbeiro</span>
                <span className="font-medium text-foreground">
                  {assignedBarber.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">Data e horário</span>
                <span className="font-medium text-foreground">
                  {formatDateLongBR(draft.date)} às {draft.startTime}
                </span>
              </div>
              {draft.recurrence !== "single" && (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-zinc-400">Frequência</span>
                  <div className="text-right">
                    <span className="font-semibold text-gold-400">
                      {draft.recurrence === "weekly"
                        ? "Semanal"
                        : "A cada 15 dias"}
                    </span>
                    {recurringOccurrences.length > 1 && (
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {recurringOccurrences.length} datas:{" "}
                        {recurringOccurrences
                          .map((o) => formatDateShortBR(o.date))
                          .join(", ")}
                      </p>
                    )}
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-2">
                <span className="text-zinc-400">Valor</span>
                <span className="text-base font-bold text-gold-400">
                  {formatCurrencyBRL(selectedService.priceCents)}
                  {recurringOccurrences.length > 1 && (
                    <span className="ml-1 text-xs font-normal text-zinc-400">
                      / atendimento
                    </span>
                  )}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* Formulário simples: Nome e Telefone */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="clientName"
              className="mb-1.5 block text-sm font-medium text-zinc-200"
            >
              Nome completo
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500" />
              <input
                id="clientName"
                type="text"
                autoComplete="name"
                placeholder="Ex.: João Silva"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-[52px] w-full rounded-xl border border-border-subtle bg-surface pl-11 pr-4 text-base text-foreground placeholder:text-zinc-500 focus:border-gold-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="clientPhone"
              className="mb-1.5 block text-sm font-medium text-zinc-200"
            >
              Telefone / WhatsApp
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500" />
              <input
                id="clientPhone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(11) 99999-9999"
                value={phone}
                onChange={(e) => setPhone(formatPhoneMask(e.target.value))}
                className="min-h-[52px] w-full rounded-xl border border-border-subtle bg-surface pl-11 pr-4 text-base text-foreground placeholder:text-zinc-500 focus:border-gold-500 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-crimson-700/60 bg-crimson-900/40 px-3.5 py-2.5 text-sm text-red-200">
              {error}
            </p>
          )}

          <div className="pt-2">
            <Button type="submit" size="lg" fullWidth disabled={submitting}>
              <CheckCircle2 className="h-5 w-5" />
              {submitting ? "Confirmando..." : "Confirmar agendamento"}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
