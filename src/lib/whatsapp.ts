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
  barberName?: string;
  date: string;
  startTime: string;
  todayISO: string;
  address: string;
}): string | null {
  const waDigits = toBrazilWhatsAppDigits(params.clientPhone);
  if (!waDigits) return null;

  const firstName = params.clientName.trim().split(/\s+/)[0] || "parceiro";
  const isToday = params.date === params.todayISO;
  const whenLine = isToday
    ? `Hoje às *${params.startTime}*`
    : `${formatDateLongBR(params.date)} às *${params.startTime}*`;

  const lines = [
    `Fala, *${firstName}*! Tudo certo? 💈`,
    ``,
    isToday
      ? `Passando pra lembrar que hoje é dia de dar aquele trato no visual aqui na *Barbearia Plano A*!`
      : `Passando pra lembrar do seu horário reservado aqui na *Barbearia Plano A*!`,
    ``,
    `✂️ *Serviço:* ${params.serviceName}`,
    ...(params.barberName ? [`💈 *Barbeiro:* ${params.barberName}`] : []),
    `📅 *Quando:* ${whenLine}`,
    ...(params.address.trim() ? [`📍 *Endereço:* ${params.address.trim()}`] : []),
    ``,
    `Sua cadeira já está garantida. Se surgir qualquer imprevisto, é só avisar por aqui. Te esperamos! 👊`,
  ];

  const message = lines.join("\n");

  return `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`;
}
