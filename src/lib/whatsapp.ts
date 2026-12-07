import { extractPhoneDigits, formatDateLongBR } from "@/lib/formatters";

export function toBrazilWhatsAppDigits(rawPhone: string): string {
  const digits = extractPhoneDigits(rawPhone);
  if (!digits) return "";
  if (digits.startsWith("55") && digits.length >= 12) {
    return digits;
  }
  return `55${digits}`;
}

export function buildClientReminderWhatsAppUrl(params: {
  clientName: string;
  clientPhone: string;
  serviceName: string;
  date: string;
  startTime: string;
  todayISO: string;
  address: string;
}): string | null {
  const waDigits = toBrazilWhatsAppDigits(params.clientPhone);
  if (!waDigits) return null;

  const firstName = params.clientName.trim().split(/\s+/)[0] || "cliente";
  const whenText =
    params.date === params.todayISO
      ? `hoje às ${params.startTime}`
      : `${formatDateLongBR(params.date)} às ${params.startTime}`;

  const message = `Olá, ${firstName}! Passando para lembrar do seu agendamento ${whenText} (${params.serviceName}) na Barbearia Plano A (${params.address}). Te esperamos!`;

  return `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`;
}
