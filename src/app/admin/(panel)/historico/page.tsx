"use client";

import { useMemo, useState } from "react";
import {
  CalendarCheck2,
  ChevronDown,
  ChevronUp,
  CircleDollarSign,
  History,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useBarbershop } from "@/context/BarbershopContext";
import {
  formatCurrencyBRL,
  formatDateShortBR,
  formatMonthYearBR,
} from "@/lib/formatters";
import type { Appointment } from "@/types/database";

interface MonthGroup {
  monthKey: string;
  label: string;
  items: Appointment[];
  revenueCents: number;
  averageTicketCents: number;
  barberBreakdown: {
    barberId: string;
    barberName: string;
    count: number;
    revenueCents: number;
  }[];
}

function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split("-");
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(monthIndex)) {
    return monthKey;
  }
  return formatMonthYearBR(year, monthIndex);
}

export default function AdminCompletedHistoryPage() {
  const { appointments, services, barbers, isOwner, deleteAppointment } =
    useBarbershop();

  const [query, setQuery] = useState("");
  const [barberFilter, setBarberFilter] = useState<string>("all");
  const [openMonths, setOpenMonths] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const monthGroups = useMemo<MonthGroup[]>(() => {
    const q = query.trim().toLowerCase();
    const servicePriceMap = new Map(services.map((s) => [s.id, s.priceCents]));
    const barberNameMap = new Map(barbers.map((b) => [b.id, b.name]));

    const filteredCompleted = appointments.filter((a) => {
      if (a.status !== "completed") return false;
      if (barberFilter !== "all" && a.assignedBarberId !== barberFilter) {
        return false;
      }
      if (q) {
        const matches =
          a.clientName.toLowerCase().includes(q) ||
          a.clientPhone.toLowerCase().includes(q) ||
          a.code.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

    const grouped = new Map<string, Appointment[]>();
    for (const appt of filteredCompleted) {
      const monthKey = appt.date.slice(0, 7);
      const list = grouped.get(monthKey);
      if (list) {
        list.push(appt);
      } else {
        grouped.set(monthKey, [appt]);
      }
    }

    return Array.from(grouped.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([monthKey, items]) => {
        const sortedItems = [...items].sort((a, b) => {
          const dateCmp = b.date.localeCompare(a.date);
          if (dateCmp !== 0) return dateCmp;
          return b.startTime.localeCompare(a.startTime);
        });

        let revenueCents = 0;
        const perBarber = new Map<
          string,
          { count: number; revenueCents: number }
        >();

        for (const item of sortedItems) {
          const price = servicePriceMap.get(item.serviceId) ?? 0;
          revenueCents += price;
          const prev = perBarber.get(item.assignedBarberId) ?? {
            count: 0,
            revenueCents: 0,
          };
          perBarber.set(item.assignedBarberId, {
            count: prev.count + 1,
            revenueCents: prev.revenueCents + price,
          });
        }

        const barberBreakdown = Array.from(perBarber.entries())
          .map(([barberId, stats]) => ({
            barberId,
            barberName: barberNameMap.get(barberId) ?? "Barbeiro",
            count: stats.count,
            revenueCents: stats.revenueCents,
          }))
          .sort((a, b) => b.count - a.count);

        return {
          monthKey,
          label: formatMonthLabel(monthKey),
          items: sortedItems,
          revenueCents,
          averageTicketCents:
            sortedItems.length > 0
              ? Math.round(revenueCents / sortedItems.length)
              : 0,
          barberBreakdown,
        };
      });
  }, [appointments, services, barbers, barberFilter, query]);

  function toggleMonth(monthKey: string) {
    setOpenMonths((prev) => ({
      ...prev,
      [monthKey]: !prev[monthKey],
    }));
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">
          {isOwner ? "Faturamento" : "Histórico"}
        </p>
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">
          Atendimentos concluídos
        </h1>
      </div>

      {/* Busca e filtro por barbeiro */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="search"
            placeholder="Buscar cliente, telefone ou código..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-surface pl-10 pr-4 text-sm text-foreground placeholder:text-zinc-500 focus:border-gold-500 focus:outline-none"
          />
        </div>

        <select
          aria-label="Filtrar histórico por barbeiro"
          value={barberFilter}
          onChange={(e) => setBarberFilter(e.target.value)}
          className="min-h-[46px] rounded-xl border border-border-subtle bg-surface px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
        >
          <option value="all">Todos os barbeiros</option>
          {barbers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Cards por mês */}
      {monthGroups.length === 0 ? (
        <div className="rounded-2xl border border-border-subtle bg-surface p-8 text-center">
          <History className="mx-auto h-7 w-7 text-zinc-500" />
          <p className="mt-2.5 text-sm font-medium text-zinc-300">
            Nenhum atendimento concluído encontrado.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Os atendimentos marcados como &ldquo;Concluir&rdquo; ficam
            organizados aqui por mês.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {monthGroups.map((group) => {
            const isOpen = Boolean(openMonths[group.monthKey]);

            return (
              <section
                key={group.monthKey}
                className="overflow-hidden rounded-2xl border border-border-subtle bg-surface"
              >
                <button
                  type="button"
                  onClick={() => toggleMonth(group.monthKey)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-white/[0.03] cursor-pointer sm:p-5"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold-500/35 bg-gold-500/10 text-gold-400">
                      <CalendarCheck2 className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold text-foreground sm:text-lg">
                        {group.label}
                      </h2>
                      <p className="text-xs text-zinc-400">
                        {group.items.length}{" "}
                        {group.items.length === 1
                          ? "atendimento concluído"
                          : "atendimentos concluídos"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 text-xs font-semibold text-gold-400">
                    <span className="hidden sm:inline">
                      {isOpen
                        ? "Recolher"
                        : isOwner
                          ? "Abrir faturamento"
                          : "Abrir mês"}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5" />
                    ) : (
                      <ChevronDown className="h-5 w-5" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-4 border-t border-border-subtle bg-background/40 p-4 sm:p-5">
                    {isOwner ? (
                      <div className="rounded-xl border border-gold-500/40 bg-gold-500/10 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-400">
                              <CircleDollarSign className="h-3.5 w-3.5" />
                              Faturamento do mês
                            </p>
                            <p className="mt-1 text-2xl font-bold text-gold-400">
                              {formatCurrencyBRL(group.revenueCents)}
                            </p>
                          </div>

                          <div className="flex gap-4 text-right">
                            <div>
                              <p className="text-[11px] text-zinc-400">
                                Concluídos
                              </p>
                              <p className="text-sm font-bold text-foreground">
                                {group.items.length}
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] text-zinc-400">
                                Ticket médio
                              </p>
                              <p className="text-sm font-bold text-foreground">
                                {formatCurrencyBRL(group.averageTicketCents)}
                              </p>
                            </div>
                          </div>
                        </div>

                        {barberFilter === "all" &&
                          group.barberBreakdown.length > 1 && (
                            <div className="mt-3 flex flex-wrap gap-2 border-t border-gold-500/20 pt-3">
                              {group.barberBreakdown.map((b) => (
                                <span
                                  key={b.barberId}
                                  className="rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-xs text-zinc-200"
                                >
                                  <strong className="text-foreground">
                                    {b.barberName}
                                  </strong>
                                  : {b.count} ·{" "}
                                  <span className="text-gold-400 font-semibold">
                                    {formatCurrencyBRL(b.revenueCents)}
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-xs text-zinc-300">
                        Total de atendimentos concluídos em {group.label}:{" "}
                        <strong className="text-foreground">
                          {group.items.length}
                        </strong>
                      </div>
                    )}

                    <div className="space-y-2">
                      {group.items.map((appt) => {
                        const service = services.find(
                          (s) => s.id === appt.serviceId
                        );
                        const barber = barbers.find(
                          (b) => b.id === appt.assignedBarberId
                        );

                        return (
                          <div
                            key={appt.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-gold-400">
                                  {formatDateShortBR(appt.date)} ·{" "}
                                  {appt.startTime}
                                </span>
                                <span className="text-[11px] text-zinc-500">
                                  {appt.code}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-sm font-semibold text-foreground">
                                {appt.clientName}
                              </p>
                              <p className="truncate text-xs text-zinc-400">
                                {service?.name ?? "Atendimento"} ·{" "}
                                {barber?.name ?? "Barbeiro"}
                              </p>
                            </div>

                            {isOwner && (
                              <div className="flex shrink-0 items-center gap-2">
                                {service && (
                                  <span className="text-sm font-bold text-gold-400">
                                    {formatCurrencyBRL(service.priceCents)}
                                  </span>
                                )}
                                {confirmDeleteId === appt.id ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        deleteAppointment(appt.id);
                                        setConfirmDeleteId(null);
                                      }}
                                      className="inline-flex h-8 items-center rounded-lg bg-crimson-700 px-2.5 text-[11px] font-semibold text-white cursor-pointer"
                                    >
                                      Confirmar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      aria-label="Cancelar exclusão"
                                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-background text-zinc-400 hover:text-white cursor-pointer"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(appt.id)}
                                    aria-label={`Excluir atendimento de ${appt.clientName}`}
                                    title="Excluir atendimento concluído"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-background text-zinc-400 hover:border-crimson-700/60 hover:text-red-300 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
