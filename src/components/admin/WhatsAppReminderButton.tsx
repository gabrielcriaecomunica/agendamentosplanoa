import { WhatsAppIcon } from "@/components/brand/WhatsAppIcon";
import { buildClientReminderWhatsAppUrl } from "@/lib/whatsapp";

interface WhatsAppReminderButtonProps {
  clientName: string;
  clientPhone: string;
  serviceName: string;
  barberName?: string;
  date: string;
  startTime: string;
  todayISO: string;
  address: string;
  compact?: boolean;
}

export function WhatsAppReminderButton({
  clientName,
  clientPhone,
  serviceName,
  barberName,
  date,
  startTime,
  todayISO,
  address,
  compact = false,
}: WhatsAppReminderButtonProps) {
  const url = buildClientReminderWhatsAppUrl({
    clientName,
    clientPhone,
    serviceName,
    barberName,
    date,
    startTime,
    todayISO,
    address,
  });

  if (!url) return null;

  if (compact) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        title={`Enviar lembrete no WhatsApp de ${clientName}`}
        aria-label={`Enviar lembrete no WhatsApp de ${clientName}`}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 transition-colors hover:bg-emerald-500/25"
      >
        <WhatsAppIcon className="h-4 w-4" />
      </a>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Abrir WhatsApp de ${clientName} com lembrete`}
      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25"
    >
      <WhatsAppIcon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
      <span>WhatsApp</span>
    </a>
  );
}
