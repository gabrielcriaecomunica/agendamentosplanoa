"use client";

import React, { useState } from "react";
import { Ban, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import { formatDateLongBR } from "@/lib/formatters";
import { isSpecialOpenSlot } from "@/lib/slots";

export default function AdminBlocksPage() {
  const { todayISO, barbers, blockedSlots, addBlockedSlot, removeBlockedSlot } =
    useBarbershop();

  const regularBlocks = blockedSlots.filter((blk) => !isSpecialOpenSlot(blk));

  const [customDate, setCustomDate] = useState<string | null>(null);
  const date = customDate ?? todayISO;

  const [barberId, setBarberId] = useState<string>("all");
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState("12:00");
  const [endTime, setEndTime] = useState("14:00");
  const [reason, setReason] = useState("");

  function handleAddBlock(e: React.FormEvent) {
    e.preventDefault();
    if (!date) return;

    addBlockedSlot({
      date,
      barberId,
      allDay,
      startTime: allDay ? undefined : startTime,
      endTime: allDay ? undefined : endTime,
      reason: reason.trim() || "Indisponibilidade",
    });

    setReason("");
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">
          Exceções
        </p>
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">
          Bloqueio de horários
        </h1>
      </div>

      <form
        onSubmit={handleAddBlock}
        className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5"
      >
        <h2 className="text-sm font-semibold text-foreground">Novo bloqueio</h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Data</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setCustomDate(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Profissional
            </label>
            <select
              value={barberId}
              onChange={(e) => setBarberId(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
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

        <label className="inline-flex items-center gap-2 text-sm text-zinc-200 cursor-pointer">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
            className="h-4 w-4 accent-gold-500"
          />
          Bloquear o dia inteiro
        </label>

        {!allDay && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Das</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Até</label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs text-zinc-400">
            Motivo (opcional)
          </label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ex.: Folga, feriado ou compromisso externo"
            className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
          />
        </div>

        <Button type="submit" size="md" fullWidth>
          <Plus className="h-4 w-4" />
          Adicionar bloqueio
        </Button>
      </form>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">
          Bloqueios cadastrados
        </h2>

        {regularBlocks.length === 0 ? (
          <div className="rounded-2xl border border-border-subtle bg-surface p-6 text-center text-sm text-zinc-400">
            Nenhum horário bloqueado no momento.
          </div>
        ) : (
          <div className="space-y-2.5">
            {regularBlocks.map((blk) => {
              const barberName =
                blk.barberId === "all"
                  ? "Toda a barbearia"
                  : barbers.find((b) => b.id === blk.barberId)?.name ??
                    "Barbeiro";
              return (
                <div
                  key={blk.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-crimson-900/50 border border-crimson-700/50 text-red-200">
                      <Ban className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        {formatDateLongBR(blk.date)}
                      </p>
                      <p className="text-xs text-gold-400">
                        {blk.allDay
                          ? "Dia inteiro"
                          : `${blk.startTime} às ${blk.endTime}`}{" "}
                        · {barberName}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {blk.reason}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeBlockedSlot(blk.id)}
                    aria-label="Remover bloqueio"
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
    </div>
  );
}
