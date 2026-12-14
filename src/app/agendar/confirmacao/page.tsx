"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarCheck2,
  CheckCircle2,
  Home,
  MapPin,
  PlusCircle,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ShieldDivider } from "@/components/brand/ShieldDivider";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import { useBooking } from "@/context/BookingContext";
import { formatCurrencyBRL, formatDateLongBR } from "@/lib/formatters";

export default function BookingConfirmationPage() {
  const router = useRouter();
  const { services, barbers, profile } = useBarbershop();
  const { draft, isDraftLoaded, resetBooking } = useBooking();

  const appointment = draft.confirmedAppointment;
  const confirmedList =
    draft.confirmedAppointments && draft.confirmedAppointments.length > 0
      ? draft.confirmedAppointments
      : appointment
        ? [appointment]
        : [];
  const service = services.find((s) => s.id === appointment?.serviceId);
  const barber = barbers.find((b) => b.id === appointment?.assignedBarberId);

  function handleNewBooking() {
    resetBooking();
    router.push("/agendar/servico");
  }

  if (isDraftLoaded && !appointment) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
        <BrandLogo size="medium" />
        <h1 className="mt-5 text-xl font-semibold text-foreground">
          Nenhum agendamento recente encontrado
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          Inicie um novo agendamento para reservar seu horário na Barbearia
          Plano A.
        </p>
        <div className="mt-6 w-full max-w-xs space-y-3">
          <Link href="/agendar/servico" className="block">
            <Button fullWidth>Agendar horário</Button>
          </Link>
          <Link href="/" className="block">
            <Button variant="secondary" fullWidth>
              Voltar ao início
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background px-4 py-8">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center">
        <BrandLogo size="compact" />

        <div className="mt-7 flex h-16 w-16 items-center justify-center rounded-full border border-gold-500/50 bg-gold-500/15 text-gold-400">
          <CheckCircle2 className="h-9 w-9" />
        </div>

        <h1 className="mt-4 text-center text-2xl font-bold text-foreground">
          Agendamento confirmado
        </h1>
        <p className="mt-1.5 text-center text-sm text-zinc-400">
          Tudo certo, {appointment?.clientName.split(" ")[0]}. Seu horário está
          reservado.
        </p>

        <ShieldDivider className="mt-4" />

        {appointment && (
          <section className="mt-6 w-full rounded-2xl border border-gold-500/35 bg-surface p-5 shadow-lg">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3.5">
              <div>
                <span className="text-xs uppercase tracking-wider text-zinc-400">
                  Código da reserva
                </span>
                <p className="font-display text-lg font-bold tracking-wider text-gold-400">
                  {appointment.code}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-900 border border-navy-800 px-3 py-1 text-xs font-semibold text-gold-400">
                <CalendarCheck2 className="h-3.5 w-3.5" />
                Confirmado
              </span>
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-400">Serviço</dt>
                <dd className="font-semibold text-foreground text-right">
                  {service?.name ?? "Atendimento"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-400">Profissional</dt>
                <dd className="font-medium text-foreground">
                  {barber?.name ?? "Equipe Plano A"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-400">Data</dt>
                <dd className="font-medium text-foreground">
                  {formatDateLongBR(appointment.date)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-400">Horário</dt>
                <dd className="font-bold text-gold-400">
                  {appointment.startTime} às {appointment.endTime}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-400">Cliente</dt>
                <dd className="font-medium text-foreground">
                  {appointment.clientName}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-400">Telefone</dt>
                <dd className="font-medium text-zinc-300">
                  {appointment.clientPhone}
                </dd>
              </div>
              {service && (
                <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-3">
                  <dt className="text-zinc-400">Valor estimado</dt>
                  <dd className="text-base font-bold text-gold-400">
                    {formatCurrencyBRL(service.priceCents)}
                  </dd>
                </div>
              )}
            </dl>

            {confirmedList.length > 1 && (
              <div className="mt-4 border-t border-border-subtle pt-3.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">
                  Agendamentos recorrentes ({confirmedList.length})
                </p>
                <div className="mt-2 space-y-1.5">
                  {confirmedList.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl border border-border-subtle bg-background px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-foreground">
                        {formatDateLongBR(item.date)} · {item.startTime}
                      </span>
                      <span className="font-semibold text-gold-400">
                        {item.code}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        <div className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-border-subtle bg-surface p-4 text-sm">
          <MapPin className="h-5 w-5 shrink-0 text-gold-400" />
          <div>
            <p className="font-medium text-foreground">{profile.address}</p>
            <p className="text-xs text-zinc-400">
              {profile.neighborhood} · {profile.phone}
            </p>
          </div>
        </div>

        <div className="mt-6 w-full space-y-3">
          <Button size="lg" fullWidth onClick={handleNewBooking}>
            <PlusCircle className="h-5 w-5" />
            Fazer novo agendamento
          </Button>
          <Link href="/" className="block">
            <Button variant="secondary" size="lg" fullWidth>
              <Home className="h-5 w-5" />
              Voltar para o início
            </Button>
          </Link>
        </div>
      </main>
    </div>
  );
}
