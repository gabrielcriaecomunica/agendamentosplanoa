"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CalendarSearch, Phone, Search } from "lucide-react";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { BookingHeader } from "@/components/booking/BookingHeader";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import {
  formatCurrencyBRL,
  formatDateLongBR,
  formatDuration,
  formatPhoneMask,
  isValidBrazilPhone,
} from "@/lib/formatters";
import type { Appointment } from "@/types/database";

export default function LookupMyAppointmentPage() {
  const { services, barbers, findMyAppointmentsByPhone } = useBarbershop();

  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<Appointment[]>([]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSearched(false);

    if (!isValidBrazilPhone(phone)) {
      setError("Informe um telefone/WhatsApp válido com DDD.");
      return;
    }

    setLoading(true);
    const res = await findMyAppointmentsByPhone(phone);
    setLoading(false);
    setSearched(true);

    if (res.error) {
      setError("Não foi possível consultar agora. Tente novamente.");
      setResults([]);
      return;
    }

    setResults(res.appointments);
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BookingHeader
        backHref="/"
        step={5}
        totalSteps={4}
        title="Consultar meu agendamento"
      />

      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-10 pt-5">
        <p className="mb-4 text-sm text-zinc-400">
          Digite o número de telefone usado no agendamento para visualizar seus
          horários e serviços reservados.
        </p>

        <form
          onSubmit={handleSearch}
          className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5"
        >
          <div>
            <label
              htmlFor="lookup-phone"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-400"
            >
              Telefone / WhatsApp
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="lookup-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(47) 99999-9999"
                value={phone}
                onChange={(e) => setPhone(formatPhoneMask(e.target.value))}
                className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-background pl-10 pr-4 text-sm text-foreground placeholder:text-zinc-500 focus:border-gold-500 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-crimson-700/60 bg-crimson-900/40 px-3 py-2 text-xs text-red-200">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" fullWidth disabled={loading}>
            <Search className="h-4 w-4" />
            {loading ? "Consultando..." : "Consultar agendamento"}
          </Button>
        </form>

        {searched && results.length === 0 && !error && (
          <div className="mt-5 rounded-2xl border border-border-subtle bg-surface p-6 text-center">
            <CalendarSearch className="mx-auto h-8 w-8 text-zinc-500" />
            <p className="mt-3 text-sm font-medium text-zinc-300">
              Nenhum agendamento encontrado para esse telefone.
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Confira o número informado com DDD ou realize um novo agendamento.
            </p>
          </div>
        )}

        {results.length > 0 && (
          <div className="mt-5 space-y-3">
            {results.map((appt) => {
              const service = services.find((s) => s.id === appt.serviceId);
              const barber = barbers.find(
                (b) => b.id === appt.assignedBarberId
              );

              return (
                <section
                  key={appt.id}
                  className="rounded-2xl border border-gold-500/35 bg-surface p-5 shadow-lg"
                >
                  <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                    <div>
                      <span className="text-xs uppercase tracking-wider text-zinc-400">
                        Reserva
                      </span>
                      <p className="font-display text-lg font-bold tracking-wider text-gold-400">
                        {appt.code}
                      </p>
                    </div>
                    <StatusBadge status={appt.status} />
                  </div>

                  <dl className="mt-4 space-y-2.5 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-zinc-400">Serviço</dt>
                      <dd className="font-semibold text-foreground text-right">
                        {service?.name ?? "Atendimento"}
                      </dd>
                    </div>
                    {service && (
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-zinc-400">Duração e valor</dt>
                        <dd className="font-medium text-gold-400">
                          {formatDuration(service.durationMinutes)} ·{" "}
                          {formatCurrencyBRL(service.priceCents)}
                        </dd>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-zinc-400">Barbeiro</dt>
                      <dd className="font-medium text-foreground">
                        {barber?.name ?? "Felipe"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-zinc-400">Data</dt>
                      <dd className="font-medium text-foreground">
                        {formatDateLongBR(appt.date)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-zinc-400">Horário</dt>
                      <dd className="font-bold text-gold-400">
                        {appt.startTime} às {appt.endTime}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-zinc-400">Cliente</dt>
                      <dd className="font-medium text-foreground">
                        {appt.clientName}
                      </dd>
                    </div>
                  </dl>
                </section>
              );
            })}
          </div>
        )}

        <div className="mt-6 text-center">
          <Link
            href="/agendar/servico"
            className="text-xs font-semibold text-gold-400 hover:underline"
          >
            Fazer um novo agendamento
          </Link>
        </div>
      </main>
    </div>
  );
}
