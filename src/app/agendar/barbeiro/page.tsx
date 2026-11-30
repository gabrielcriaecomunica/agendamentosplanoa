"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronRight } from "lucide-react";
import { BarberAvatar } from "@/components/brand/BarberAvatar";
import { BookingHeader } from "@/components/booking/BookingHeader";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import { useBooking } from "@/context/BookingContext";

export default function SelectBarberPage() {
  const router = useRouter();
  const { barbers, services } = useBarbershop();
  const { draft, isDraftLoaded, selectBarber } = useBooking();

  const activeBarbers = barbers.filter((b) => b.active);
  const selectedService = services.find((s) => s.id === draft.serviceId);

  const selectedBarber =
    activeBarbers.find((b) => !draft.anyBarber && b.id === draft.barberId) ??
    (activeBarbers.length === 1 ? activeBarbers[0] : null);

  if (isDraftLoaded && !selectedService) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <BookingHeader
          backHref="/agendar/servico"
          step={2}
          totalSteps={4}
          title="Escolha o barbeiro"
        />
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 text-center">
          <p className="text-base text-zinc-300">
            Primeiro selecione qual serviço você deseja agendar.
          </p>
          <Link href="/agendar/servico" className="mt-5 w-full max-w-xs">
            <Button fullWidth>Escolher serviço</Button>
          </Link>
        </main>
      </div>
    );
  }

  function handleContinue() {
    if (!selectedBarber) return;
    selectBarber(selectedBarber.id, false);
    router.push("/agendar/horario");
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BookingHeader
        backHref="/agendar/servico"
        step={2}
        totalSteps={4}
        title="Escolha o barbeiro"
      />

      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-32 pt-5">
        {selectedService && (
          <div className="mb-4 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-xs text-zinc-300">
            Serviço selecionado:{" "}
            <span className="font-semibold text-gold-400">
              {selectedService.name}
            </span>
          </div>
        )}

        <div className="space-y-3">
          {activeBarbers.map((barber) => {
            const isSelected = selectedBarber?.id === barber.id;
            return (
              <button
                key={barber.id}
                type="button"
                onClick={() => selectBarber(barber.id, false)}
                className={`flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                  isSelected
                    ? "border-gold-500 bg-surface-elevated shadow-[0_0_0_1px_rgba(212,175,55,0.45)]"
                    : "border-border-subtle bg-surface hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <BarberAvatar
                    name={barber.name}
                    initials={barber.avatarInitials}
                    avatarUrl={barber.avatarUrl}
                  />
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-foreground">
                      {barber.name}
                    </p>
                    <p className="text-xs font-medium text-gold-400">
                      {barber.role}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      {barber.specialty}
                    </p>
                  </div>
                </div>

                <div
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                    isSelected
                      ? "border-gold-500 bg-gold-500 text-background"
                      : "border-zinc-600"
                  }`}
                >
                  {isSelected && <Check className="h-4 w-4 stroke-[2.5]" />}
                </div>
              </button>
            );
          })}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border-subtle bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-4 px-4 py-3.5">
          <div className="min-w-0">
            <p className="text-xs text-zinc-400">Profissional</p>
            <p className="truncate text-sm font-semibold text-foreground">
              {selectedBarber?.name ?? "Selecione uma opção"}
            </p>
          </div>

          <Button
            size="lg"
            disabled={!selectedBarber}
            onClick={handleContinue}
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
