import type { AppointmentStatus } from "@/types/database";

const STATUS_META: Record<
  AppointmentStatus,
  { label: string; classes: string }
> = {
  confirmed: {
    label: "Confirmado",
    classes: "bg-navy-900 border-navy-800 text-gold-400",
  },
  pending: {
    label: "Pendente",
    classes: "bg-gold-500/15 border-gold-500/40 text-gold-400",
  },
  completed: {
    label: "Concluído",
    classes: "bg-emerald-950/60 border-emerald-700/50 text-emerald-300",
  },
  cancelled: {
    label: "Cancelado",
    classes: "bg-crimson-900/50 border-crimson-700/50 text-red-200",
  },
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.classes}`}
    >
      {meta.label}
    </span>
  );
}
