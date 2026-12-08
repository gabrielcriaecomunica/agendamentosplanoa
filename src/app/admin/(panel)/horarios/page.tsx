"use client";

import React, { useMemo, useState } from "react";
import { CalendarCheck2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import {
  addDaysISO,
  formatDateLongBR,
  parseISODateLocal,
} from "@/lib/formatters";
import {
  decodeSpecialOpenMeta,
  encodeSpecialOpenMeta,
  isSpecialOpenSlot,
} from "@/lib/slots";

const INTERVAL_OPTIONS = [15, 20, 30, 45, 60];

export default function AdminHoursPage() {
  const {
    todayISO,
    barbers,
    businessHours,
    blockedSlots,
    profile,
    updateBusinessHour,
    updateSlotInterval,
    addBlockedSlot,
    removeBlockedSlot,
  } = useBarbershop();

  const nextClosedDate = useMemo(() => {
    for (let i = 0; i <= 30; i += 1) {
      const iso = addDaysISO(todayISO, i);
      const day = parseISODateLocal(iso).getDay();
      const cfg = businessHours.find((h) => h.dayOfWeek === day);
      if (cfg && !cfg.isOpen) return iso;
    }
    return todayISO;
  }, [todayISO, businessHours]);

  const [customOpenDate, setCustomOpenDate] = useState<string | null>(null);
  const openDate = customOpenDate ?? nextClosedDate;
  const [openBarberId, setOpenBarberId] = useState<string>("all");
  const [openStartTime, setOpenStartTime] = useState("09:00");
  const [openEndTime, setOpenEndTime] = useState("19:00");
  const [openBreakStart, setOpenBreakStart] = useState("12:00");
  const [openBreakEnd, setOpenBreakEnd] = useState("14:00");
  const [openNote, setOpenNote] = useState("");
  const [openError, setOpenError] = useState("");

  const specialOpenSlots = useMemo(
    () =>
      blockedSlots
        .filter(isSpecialOpenSlot)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [blockedSlots]
  );

  function handleAddSpecialOpen(e: React.FormEvent) {
    e.preventDefault();
    if (!openDate) return;

    if (openStartTime >= openEndTime) {
      setOpenError("O horário de fechamento precisa ser maior que o de abertura.");
      return;
    }

    setOpenError("");
    addBlockedSlot({
      date: openDate,
      barberId: openBarberId,
      allDay: false,
      startTime: openStartTime,
      endTime: openEndTime,
      reason: encodeSpecialOpenMeta({
        breakStart: openBreakStart || undefined,
        breakEnd: openBreakEnd || undefined,
        note: openNote,
      }),
    });

    setOpenNote("");
  }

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

      {/* Liberar dia fechado para agendamento */}
      <section className="space-y-4 rounded-2xl border border-gold-500/35 bg-surface p-4 sm:p-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-400">
            Abertura especial
          </p>
          <h2 className="text-base font-bold text-foreground">
            Liberar dia fechado para agendamento
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Abra uma data específica em que a barbearia normalmente não abre
            (ex.: segunda-feira ou domingo antes de feriado).
          </p>
        </div>

        <form onSubmit={handleAddSpecialOpen} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">
                Data a liberar
              </label>
              <input
                type="date"
                required
                value={openDate}
                onChange={(e) => setCustomOpenDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-zinc-400">
                Profissional
              </label>
              <select
                value={openBarberId}
                onChange={(e) => setOpenBarberId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              >
                <option value="all">Toda a barbearia</option>
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">
                Abertura
              </label>
              <input
                type="time"
                required
                value={openStartTime}
                onChange={(e) => setOpenStartTime(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-border-subtle bg-background px-3 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">
                Fechamento
              </label>
              <input
                type="time"
                required
                value={openEndTime}
                onChange={(e) => setOpenEndTime(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-border-subtle bg-background px-3 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">
                Início pausa (opcional)
              </label>
              <input
                type="time"
                value={openBreakStart}
                onChange={(e) => setOpenBreakStart(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-border-subtle bg-background px-3 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">
                Fim pausa (opcional)
              </label>
              <input
                type="time"
                value={openBreakEnd}
                onChange={(e) => setOpenBreakEnd(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-border-subtle bg-background px-3 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Observação (opcional)
            </label>
            <input
              type="text"
              value={openNote}
              onChange={(e) => setOpenNote(e.target.value)}
              placeholder="Ex.: Atendimento especial pré-Natal"
              className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
            />
          </div>

          {openError && (
            <p className="rounded-xl border border-crimson-700/60 bg-crimson-900/40 px-3 py-2 text-xs text-red-200">
              {openError}
            </p>
          )}

          <Button type="submit" size="md" fullWidth>
            <Plus className="h-4 w-4" />
            Liberar data para agendamento
          </Button>
        </form>

        {specialOpenSlots.length > 0 && (
          <div className="space-y-2 border-t border-border-subtle pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Datas liberadas ({specialOpenSlots.length})
            </h3>
            {specialOpenSlots.map((slot) => {
              const meta = decodeSpecialOpenMeta(slot.reason);
              const barberName =
                slot.barberId === "all"
                  ? "Toda a barbearia"
                  : barbers.find((b) => b.id === slot.barberId)?.name ??
                    "Barbeiro";
              return (
                <div
                  key={slot.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
                      <CalendarCheck2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        {formatDateLongBR(slot.date)}
                      </p>
                      <p className="text-xs text-emerald-300">
                        {slot.startTime ?? "09:00"} às {slot.endTime ?? "19:00"}
                        {meta.breakStart && meta.breakEnd
                          ? ` (pausa ${meta.breakStart}–${meta.breakEnd})`
                          : ""}{" "}
                        · {barberName}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {meta.note}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeBlockedSlot(slot.id)}
                    aria-label="Fechar data novamente"
                    title="Remover abertura especial"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-crimson-700/50 bg-crimson-900/30 text-red-200 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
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
