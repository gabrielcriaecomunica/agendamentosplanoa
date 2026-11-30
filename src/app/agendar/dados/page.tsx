"use client";

import React, { useState } from "react";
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
  formatDuration,
  formatPhoneMask,
  isValidBrazilPhone,
} from "@/lib/formatters";

export default function ClientDetailsPage() {
  const router = useRouter();
  const { services, barbers, createAppointment } = useBarbershop();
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

    const res = await createAppointment({
      serviceId: selectedService.id,
      barberId: draft.anyBarber ? null : draft.barberId,
      assignedBarberId: assignedBarber.id,
      date: draft.date,
      startTime: draft.startTime,
      clientName: name.trim(),
      clientPhone: phone.trim(),
    });

    setSubmitting(false);

    if (res.error || !res.appointment) {
      setError(
        res.error ?? "Não foi possível confirmar o agendamento. Tente novamente."
      );
      return;
    }

    setConfirmedAppointment(res.appointment);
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
              <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-2">
                <span className="text-zinc-400">
                  Valor ({formatDuration(selectedService.durationMinutes)})
                </span>
                <span className="text-base font-bold text-gold-400">
                  {formatCurrencyBRL(selectedService.priceCents)}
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
