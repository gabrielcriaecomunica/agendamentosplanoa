"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  ChevronRight,
  Clock,
  Lock,
  MapPin,
  Scissors,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ShieldDivider } from "@/components/brand/ShieldDivider";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useBarbershop } from "@/context/BarbershopContext";
import { useBooking } from "@/context/BookingContext";
import {
  formatCurrencyBRL,
  formatDuration,
  parseISODateLocal,
} from "@/lib/formatters";

const WEEK_DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export default function HomePage() {
  const router = useRouter();
  const { todayISO, services, profile, businessHours } = useBarbershop();
  const { selectService, resetBooking } = useBooking();
  const [hoursModalOpen, setHoursModalOpen] = useState(false);

  const todayWeekday = useMemo(
    () => parseISODateLocal(todayISO).getDay(),
    [todayISO]
  );

  const orderedBusinessHours = useMemo(
    () =>
      WEEK_DISPLAY_ORDER.map((day) =>
        businessHours.find((h) => h.dayOfWeek === day)
      ).filter((h): h is NonNullable<typeof h> => Boolean(h)),
    [businessHours]
  );

  const activeServices = services
    .filter((s) => s.active)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const openDaysSummary = businessHours
    .filter((h) => h.isOpen)
    .map((h) => h.dayLabel.slice(0, 3))
    .join(" · ");

  function handleStartBooking() {
    resetBooking();
    router.push("/agendar/servico");
  }

  function handleQuickSelectService(serviceId: string) {
    resetBooking();
    selectService(serviceId);
    router.push("/agendar/barbeiro");
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Barra superior discreta */}
      <header className="mx-auto flex w-full max-w-xl items-center justify-between px-4 pt-4">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs font-medium text-zinc-300">
          <span className="h-2 w-2 rounded-full bg-gold-500" />
          Agendamento online
        </span>

        <Link
          href="/admin/login"
          className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-gold-500/40 hover:text-gold-400 transition-colors"
        >
          <Lock className="h-3.5 w-3.5" />
          Área do Barbeiro
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pb-10 pt-6">
        {/* Hero da Marca */}
        <section className="flex flex-col items-center text-center">
          <BrandLogo size="hero" priority />

          <div className="mt-5 flex flex-col items-center">
            <span className="font-script text-2xl text-gold-400">
              Barbearia
            </span>
            <h1 className="font-display text-3xl font-bold tracking-[0.18em] text-foreground sm:text-4xl">
              PLANO A
            </h1>
            <ShieldDivider className="mt-3" />
            <p className="mt-3 max-w-sm text-sm text-zinc-300">
              {profile.subtitle}. Escolha o serviço, o barbeiro e o melhor
              horário em menos de 1 minuto.
            </p>
          </div>

          {/* CTA Principal */}
          <div className="mt-7 w-full space-y-2.5">
            <button
              type="button"
              onClick={handleStartBooking}
              className="flex min-h-[58px] w-full items-center justify-center gap-3 rounded-2xl bg-gold-500 px-6 py-4 text-base font-bold text-background shadow-[0_10px_30px_rgba(212,175,55,0.28)] transition-colors hover:bg-gold-400 active:bg-gold-600 cursor-pointer"
            >
              <CalendarCheck className="h-5 w-5" />
              Agendar horário
              <ChevronRight className="h-5 w-5" />
            </button>

            <Link
              href="/agendar/consultar"
              className="block py-1.5 text-center text-xs font-medium text-zinc-400 hover:text-gold-400 transition-colors"
            >
              Já agendou? Consultar meu agendamento
            </Link>
          </div>
        </section>

        {/* Informações essenciais */}
        <section className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-900 border border-navy-800 text-gold-400">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                Endereço
              </p>
              <p className="mt-0.5 text-sm font-medium text-foreground">
                {profile.address}
              </p>
              <p className="text-xs text-zinc-400">{profile.neighborhood}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setHoursModalOpen(true)}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 text-left transition-colors hover:border-gold-500/50 active:bg-surface-elevated cursor-pointer"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-crimson-900/50 border border-crimson-700/50 text-gold-400">
                <Clock className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  Atendimento
                </p>
                <p className="mt-0.5 text-sm font-medium text-foreground">
                  {openDaysSummary || "Ter a Sáb"}
                </p>
                <p className="text-xs font-medium text-gold-400">
                  Ver horários de funcionamento
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-gold-400" />
          </button>
        </section>

        {/* Serviços em destaque para acesso direto */}
        <section className="mt-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-300">
              <Scissors className="h-4 w-4 text-gold-400" />
              Principais serviços
            </h2>
            <Link
              href="/agendar/servico"
              className="inline-flex items-center gap-1 rounded-full border border-gold-500/50 bg-gold-500/15 px-3.5 py-1.5 text-sm font-bold text-gold-400 transition-colors hover:bg-gold-500/25 active:bg-gold-500/30"
            >
              Ver todos
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {activeServices.slice(0, 4).map((service) => (
              <button
                key={service.id}
                type="button"
                onClick={() => handleQuickSelectService(service.id)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 text-left transition-colors hover:border-gold-500/50 active:bg-surface-elevated cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-base font-semibold text-foreground">
                    {service.name}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {formatDuration(service.durationMinutes)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-base font-bold text-gold-400">
                    {formatCurrencyBRL(service.priceCents)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-zinc-500" />
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border-subtle py-5 text-center text-xs text-zinc-500">
        Barbearia Plano A · {profile.phone}
      </footer>

      <Modal
        open={hoursModalOpen}
        onClose={() => setHoursModalOpen(false)}
        title="Horários de funcionamento"
      >
        <div className="space-y-2.5">
          {orderedBusinessHours.map((day) => {
            const isToday = day.dayOfWeek === todayWeekday;
            const timeLabel = !day.isOpen
              ? "Fechado"
              : day.breakStart && day.breakEnd
              ? `${day.openTime}–${day.breakStart} · ${day.breakEnd}–${day.closeTime}`
              : `${day.openTime}–${day.closeTime}`;

            return (
              <div
                key={day.dayOfWeek}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-sm ${
                  isToday
                    ? "border-gold-500/50 bg-surface-elevated"
                    : "border-border-subtle bg-background/70"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`font-medium ${
                      day.isOpen ? "text-foreground" : "text-zinc-500"
                    }`}
                  >
                    {day.dayLabel}
                  </span>
                  {isToday && (
                    <span className="rounded-full bg-gold-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-gold-400">
                      Hoje
                    </span>
                  )}
                </div>

                <span
                  className={`text-xs font-semibold ${
                    day.isOpen ? "text-gold-400" : "text-zinc-500"
                  }`}
                >
                  {timeLabel}
                </span>
              </div>
            );
          })}

          <div className="pt-2">
            <Button
              size="lg"
              fullWidth
              onClick={() => {
                setHoursModalOpen(false);
                handleStartBooking();
              }}
            >
              <CalendarCheck className="h-5 w-5" />
              Agendar horário
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
