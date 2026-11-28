"use client";

import { useRouter } from "next/navigation";
import { Check, Clock, ChevronRight } from "lucide-react";
import { BookingHeader } from "@/components/booking/BookingHeader";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import { useBooking } from "@/context/BookingContext";
import { formatCurrencyBRL, formatDuration } from "@/lib/formatters";

export default function SelectServicePage() {
  const router = useRouter();
  const { services } = useBarbershop();
  const { draft, selectService } = useBooking();

  const activeServices = services
    .filter((s) => s.active)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const selectedService = activeServices.find((s) => s.id === draft.serviceId);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BookingHeader
        backHref="/"
        step={1}
        totalSteps={4}
        title="Escolha o serviço"
      />

      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-32 pt-5">
        <p className="mb-4 text-sm text-zinc-400">
          Selecione o atendimento desejado para ver os profissionais e horários.
        </p>

        <div className="space-y-3">
          {activeServices.map((service) => {
            const isSelected = draft.serviceId === service.id;
            return (
              <button
                key={service.id}
                type="button"
                onClick={() => selectService(service.id)}
                className={`flex w-full items-start justify-between gap-4 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                  isSelected
                    ? "border-gold-500 bg-surface-elevated shadow-[0_0_0_1px_rgba(212,175,55,0.45)]"
                    : "border-border-subtle bg-surface hover:border-zinc-700"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-foreground">
                      {service.name}
                    </h2>
                  </div>
                  {service.description && (
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {service.description}
                    </p>
                  )}
                  <div className="mt-3 flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-background/80 px-2.5 py-1 text-xs font-medium text-zinc-300 border border-border-subtle">
                      <Clock className="h-3.5 w-3.5 text-gold-400" />
                      {formatDuration(service.durationMinutes)}
                    </span>
                    <span className="text-base font-bold text-gold-400">
                      {formatCurrencyBRL(service.priceCents)}
                    </span>
                  </div>
                </div>

                <div
                  className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                    isSelected
                      ? "border-gold-500 bg-gold-500 text-background"
                      : "border-zinc-600 bg-transparent"
                  }`}
                >
                  {isSelected && <Check className="h-4 w-4 stroke-[2.5]" />}
                </div>
              </button>
            );
          })}
        </div>
      </main>

      {/* Rodapé fixo mobile-first */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border-subtle bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-4 px-4 py-3.5">
          <div className="min-w-0">
            {selectedService ? (
              <>
                <p className="truncate text-xs text-zinc-400">
                  {selectedService.name}
                </p>
                <p className="text-base font-bold text-gold-400">
                  {formatCurrencyBRL(selectedService.priceCents)} ·{" "}
                  <span className="text-xs font-normal text-zinc-300">
                    {formatDuration(selectedService.durationMinutes)}
                  </span>
                </p>
              </>
            ) : (
              <p className="text-sm text-zinc-400">Selecione um serviço</p>
            )}
          </div>

          <Button
            size="lg"
            disabled={!selectedService}
            onClick={() => router.push("/agendar/barbeiro")}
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
