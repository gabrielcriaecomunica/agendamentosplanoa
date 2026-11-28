"use client";

import { useBarbershop } from "@/context/BarbershopContext";

const INTERVAL_OPTIONS = [15, 20, 30, 45, 60];

export default function AdminHoursPage() {
  const { businessHours, profile, updateBusinessHour, updateSlotInterval } =
    useBarbershop();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">
          Expediente
        </p>
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">
          Dias e horários de atendimento
        </h1>
      </div>

      {/* Intervalo entre horários */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Intervalo padrão da grade
            </h2>
            <p className="text-xs text-zinc-400">
              Define de quantos em quantos minutos os horários aparecem ao
              cliente.
            </p>
          </div>

          <select
            aria-label="Intervalo entre horários"
            value={profile.slotIntervalMinutes}
            onChange={(e) => updateSlotInterval(Number(e.target.value))}
            className="min-h-[44px] rounded-xl border border-border-subtle bg-background px-3.5 text-sm font-medium text-gold-400 focus:border-gold-500 focus:outline-none"
          >
            {INTERVAL_OPTIONS.map((min) => (
              <option key={min} value={min}>
                A cada {min} minutos
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Dias da semana */}
      <section className="space-y-3">
        {businessHours.map((day) => (
          <div
            key={day.dayOfWeek}
            className="rounded-2xl border border-border-subtle bg-surface p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-base font-semibold text-foreground">
                {day.dayLabel}
              </span>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={day.isOpen}
                  onChange={(e) =>
                    updateBusinessHour(day.dayOfWeek, {
                      isOpen: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-gold-500"
                />
                {day.isOpen ? "Aberto" : "Fechado"}
              </label>
            </div>

            {day.isOpen && (
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border-subtle pt-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Abertura
                  </label>
                  <input
                    type="time"
                    value={day.openTime}
                    onChange={(e) =>
                      updateBusinessHour(day.dayOfWeek, {
                        openTime: e.target.value,
                      })
                    }
                    className="min-h-[42px] w-full rounded-xl border border-border-subtle bg-background px-3 text-sm text-foreground focus:border-gold-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Fechamento
                  </label>
                  <input
                    type="time"
                    value={day.closeTime}
                    onChange={(e) =>
                      updateBusinessHour(day.dayOfWeek, {
                        closeTime: e.target.value,
                      })
                    }
                    className="min-h-[42px] w-full rounded-xl border border-border-subtle bg-background px-3 text-sm text-foreground focus:border-gold-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Início pausa
                  </label>
                  <input
                    type="time"
                    value={day.breakStart ?? ""}
                    onChange={(e) =>
                      updateBusinessHour(day.dayOfWeek, {
                        breakStart: e.target.value || undefined,
                      })
                    }
                    className="min-h-[42px] w-full rounded-xl border border-border-subtle bg-background px-3 text-sm text-foreground focus:border-gold-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Fim pausa
                  </label>
                  <input
                    type="time"
                    value={day.breakEnd ?? ""}
                    onChange={(e) =>
                      updateBusinessHour(day.dayOfWeek, {
                        breakEnd: e.target.value || undefined,
                      })
                    }
                    className="min-h-[42px] w-full rounded-xl border border-border-subtle bg-background px-3 text-sm text-foreground focus:border-gold-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
