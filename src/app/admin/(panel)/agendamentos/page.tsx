"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CalendarPlus,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { WhatsAppReminderButton } from "@/components/admin/WhatsAppReminderButton";
import { useBarbershop } from "@/context/BarbershopContext";
import {
  formatCurrencyBRL,
  formatDateShortBR,
  formatMonthYearBR,
} from "@/lib/formatters";
import type { Appointment, AppointmentStatus } from "@/types/database";

const STATUS_FILTERS: { value: "all" | AppointmentStatus; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "completed", label: "Concluídos" },
  { value: "cancelled", label: "Cancelados" },
];

export default function AdminAppointmentsListPage() {
  const {
    todayISO,
    appointments,
    services,
    barbers,
    profile,
    isOwner,
    updateAppointmentStatus,
    deleteAppointment,
    deleteCancelledAppointments,
  } = useBarbershop();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | AppointmentStatus>(
    "all"
  );
  const [barberFilter, setBarberFilter] = useState<string>("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [openMonths, setOpenMonths] = useState<Record<string, boolean>>({});

  const cancelledCount = useMemo(
    () => appointments.filter((a) => a.status === "cancelled").length,
    [appointments]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...appointments]
      .filter((a) => {
        if (statusFilter !== "all" && a.status !== statusFilter) return false;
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
      })
      .sort((a, b) => {
        const aIsUpcoming = a.date >= todayISO;
        const bIsUpcoming = b.date >= todayISO;
        if (aIsUpcoming !== bIsUpcoming) {
          return aIsUpcoming ? -1 : 1;
        }
        const dateCmp = aIsUpcoming
          ? a.date.localeCompare(b.date)
          : b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return a.startTime.localeCompare(b.startTime);
      });
  }, [appointments, statusFilter, barberFilter, query, todayISO]);

  const monthGroups = useMemo(() => {
    const currentMonthKey = todayISO.slice(0, 7);
    const grouped = new Map<string, Appointment[]>();

    for (const appt of filtered) {
      const monthKey = appt.date.slice(0, 7);
      const list = grouped.get(monthKey);
      if (list) {
        list.push(appt);
      } else {
        grouped.set(monthKey, [appt]);
      }
    }

    return Array.from(grouped.entries())
      .sort(([a], [b]) => {
        if (statusFilter !== "all") {
          return b.localeCompare(a);
        }
        const aIsUpcoming = a >= currentMonthKey;
        const bIsUpcoming = b >= currentMonthKey;
        if (aIsUpcoming !== bIsUpcoming) {
          return aIsUpcoming ? -1 : 1;
        }
        return aIsUpcoming ? a.localeCompare(b) : b.localeCompare(a);
      })
      .map(([monthKey, items]) => {
        const [yearStr, monthStr] = monthKey.split("-");
        const year = Number(yearStr);
        const monthIndex = Number(monthStr) - 1;
        const label =
          Number.isFinite(year) && Number.isFinite(monthIndex)
            ? formatMonthYearBR(year, monthIndex)
            : monthKey;
        return { monthKey, label, items };
      });
  }, [filtered, todayISO, statusFilter]);

  function toggleMonth(monthKey: string) {
    const stateKey = `${statusFilter}:${monthKey}`;
    setOpenMonths((prev) => ({
      ...prev,
      [stateKey]: !prev[stateKey],
    }));
  }

  function renderAppointmentCard(appt: Appointment) {
    const service = services.find((s) => s.id === appt.serviceId);
    const barber = barbers.find((b) => b.id === appt.assignedBarberId);

    return (
      <div
        key={appt.id}
        className="rounded-2xl border border-border-subtle bg-surface p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-gold-400">
                {formatDateShortBR(appt.date)} · {appt.startTime}
              </span>
              <span className="text-xs text-zinc-500">{appt.code}</span>
            </div>
            <h2 className="mt-1 text-base font-semibold text-foreground">
              {appt.clientName}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <p className="text-xs text-zinc-400">
                {appt.clientPhone} · {barber?.name ?? "Felipe"}
              </p>
              {appt.status !== "cancelled" && appt.status !== "completed" && (
                <WhatsAppReminderButton
                  clientName={appt.clientName}
                  clientPhone={appt.clientPhone}
                  serviceName={service?.name ?? "Atendimento"}
                  barberName={barber?.name}
                  date={appt.date}
                  startTime={appt.startTime}
                  todayISO={todayISO}
                  address={profile.address}
                />
              )}
            </div>
            <p className="mt-1 text-xs font-medium text-zinc-300">
              {service?.name ?? "Serviço"}
              {isOwner && service && (
                <span className="text-gold-400">
                  {" "}
                  · {formatCurrencyBRL(service.priceCents)}
                </span>
              )}
            </p>
          </div>

          <StatusBadge status={appt.status} />
        </div>

        {appt.status !== "completed" && appt.status !== "cancelled" && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-border-subtle pt-3">
            <button
              type="button"
              onClick={() => updateAppointmentStatus(appt.id, "completed")}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-gold-500 px-3 text-xs font-semibold text-background cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Concluir
            </button>
            <button
              type="button"
              onClick={() => updateAppointmentStatus(appt.id, "cancelled")}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-crimson-700/60 bg-crimson-900/40 px-3 text-xs font-semibold text-red-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Cancelar
            </button>
          </div>
        )}

        {appt.status === "cancelled" && (
          <div className="mt-3 flex justify-end border-t border-border-subtle pt-3">
            <button
              type="button"
              onClick={() => deleteAppointment(appt.id)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-crimson-700/60 bg-crimson-900/40 px-3 text-xs font-semibold text-red-200 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir
            </button>
          </div>
        )}

        {isOwner && appt.status === "completed" && (
          <div className="mt-3 flex justify-end gap-2 border-t border-border-subtle pt-3">
            {confirmDeleteId === appt.id ? (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="inline-flex min-h-[34px] items-center rounded-lg border border-border-subtle bg-background px-3 text-xs font-medium text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteAppointment(appt.id);
                    setConfirmDeleteId(null);
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-crimson-700 bg-crimson-700 px-3 text-xs font-semibold text-white cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Confirmar exclusão
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(appt.id)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-border-subtle bg-background px-3 text-xs font-medium text-zinc-400 hover:border-crimson-700/60 hover:text-red-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Excluir
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">
            Gestão
          </p>
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">
            Lista de agendamentos
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/agendar"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gold-500 px-3.5 py-2 text-xs font-semibold text-background hover:bg-gold-400"
          >
            <CalendarPlus className="h-4 w-4" />
            Marcar horário
          </Link>
          {cancelledCount > 0 && (
            <button
              type="button"
              onClick={deleteCancelledAppointments}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-crimson-700/60 bg-crimson-900/40 px-3.5 py-2 text-xs font-semibold text-red-200 hover:bg-crimson-700/50 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Limpar cancelados ({cancelledCount})
            </button>
          )}
        </div>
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
          aria-label="Filtrar por barbeiro"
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

      {/* Filtros de status */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.value;
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "border-gold-500 bg-gold-500 text-background"
                  : "border-border-subtle bg-surface text-zinc-300 hover:border-zinc-700"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Lista agrupada em cards por mês */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border-subtle bg-surface p-8 text-center text-sm text-zinc-400">
          Nenhum agendamento encontrado com esses filtros.
        </div>
      ) : (
        <div className="space-y-3">
          {monthGroups.map((group) => {
            const stateKey = `${statusFilter}:${group.monthKey}`;
            const isOpen =
              query.trim().length > 0 || Boolean(openMonths[stateKey]);

            const countNoun =
              statusFilter === "completed"
                ? group.items.length === 1
                  ? "concluído"
                  : "concluídos"
                : statusFilter === "cancelled"
                  ? group.items.length === 1
                    ? "cancelado"
                    : "cancelados"
                  : group.items.length === 1
                    ? "agendamento"
                    : "agendamentos";

            return (
              <section
                key={stateKey}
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
                      <CalendarDays className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold text-foreground sm:text-lg">
                        {group.label}
                      </h2>
                      <p className="text-xs text-zinc-400">
                        {group.items.length} {countNoun}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 text-xs font-semibold text-gold-400">
                    <span className="hidden sm:inline">
                      {isOpen ? "Recolher" : "Abrir mês"}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5" />
                    ) : (
                      <ChevronDown className="h-5 w-5" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-2.5 border-t border-border-subtle bg-background/40 p-3 sm:p-4">
                    {group.items.map(renderAppointmentCard)}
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
