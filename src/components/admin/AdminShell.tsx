"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  CalendarDays,
  ClipboardList,
  Clock,
  Database,
  ExternalLink,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  RefreshCw,
  RotateCcw,
  Scissors,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import { getSupabaseClient } from "@/lib/supabase/client";

const NAV_ITEMS = [
  { href: "/admin", label: "Agenda do dia", shortLabel: "Hoje", icon: LayoutDashboard },
  {
    href: "/admin/agendamentos",
    label: "Agendamentos",
    shortLabel: "Lista",
    icon: ClipboardList,
  },
  {
    href: "/admin/calendario",
    label: "Calendário",
    shortLabel: "Calendário",
    icon: CalendarDays,
  },
  { href: "/admin/servicos", label: "Serviços", shortLabel: "Serviços", icon: Scissors },
  { href: "/admin/barbeiros", label: "Barbeiros", shortLabel: "Equipe", icon: Users },
  { href: "/admin/horarios", label: "Horários", shortLabel: "Horários", icon: Clock },
  { href: "/admin/bloqueios", label: "Bloqueios", shortLabel: "Bloqueios", icon: Ban },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    supabaseStatus,
    isAuthenticated,
    adminEmail,
    syncMessage,
    clearSyncMessage,
    refreshFromSupabase,
    resetDemoData,
  } = useBarbershop();
  const [moreOpen, setMoreOpen] = useState(false);

  const primaryMobileItems = NAV_ITEMS.slice(0, 3);
  const secondaryMobileItems = NAV_ITEMS.slice(3);
  const isSecondaryActive = secondaryMobileItems.some(
    (item) => pathname === item.href
  );

  async function handleSignOut() {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/admin/login");
  }

  // Quando o Supabase está conectado, apenas o administrador autenticado pode acessar os agendamentos
  if (supabaseStatus === "connected" && !isAuthenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-8 text-center">
        <BrandLogo size="medium" />
        <div className="mt-6 w-full max-w-sm rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-gold-500/40 bg-gold-500/10 text-gold-400">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-foreground">
            Acesso restrito ao administrador
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            A lista completa de agendamentos e configurações é privada. Faça
            login com sua conta administrativa para continuar.
          </p>
          <div className="mt-5 space-y-2.5">
            <Link href="/admin/login" className="block">
              <Button size="lg" fullWidth>
                Fazer login de administrador
              </Button>
            </Link>
            <Link href="/" className="block">
              <Button variant="secondary" size="md" fullWidth>
                Voltar para área do cliente
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-border-subtle lg:bg-surface">
        <div className="border-b border-border-subtle px-5 py-5">
          <Link href="/admin">
            <BrandLogo size="compact" />
          </Link>
          <div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider">
            <span
              className={`h-2 w-2 rounded-full ${
                supabaseStatus === "connected"
                  ? "bg-emerald-400"
                  : supabaseStatus === "missing_tables"
                  ? "bg-gold-400"
                  : "bg-zinc-500"
              }`}
            />
            <span className="truncate text-zinc-400">
              {supabaseStatus === "connected"
                ? adminEmail ?? "Admin autenticado"
                : supabaseStatus === "missing_tables"
                ? "Aguardando schema SQL"
                : "Modo demonstração"}
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-gold-500 text-background font-semibold"
                    : "text-zinc-300 hover:bg-white/5 hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-border-subtle p-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/5"
          >
            <ExternalLink className="h-4 w-4 text-gold-400" />
            Ver área do cliente
          </Link>
          {supabaseStatus !== "connected" && (
            <button
              type="button"
              onClick={resetDemoData}
              className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-zinc-400 hover:bg-white/5 hover:text-zinc-200 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Restaurar dados demo
            </button>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-red-300 hover:bg-crimson-900/40 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </div>
      </aside>

      {/* Coluna principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar Mobile */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border-subtle bg-background/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <Link href="/admin">
            <BrandLogo size="compact" />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-medium text-zinc-300"
            >
              <ExternalLink className="h-3.5 w-3.5 text-gold-400" />
              Site
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sair"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface text-zinc-300 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-5 lg:px-8 lg:pb-10 lg:pt-7">
          {supabaseStatus === "missing_tables" && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-500/40 bg-gold-500/10 px-4 py-3 text-xs text-gold-400">
              <div className="flex items-center gap-2.5">
                <Database className="h-4 w-4 shrink-0" />
                <span>
                  Supabase conectado, mas as tabelas ainda não existem. Execute{" "}
                  <code className="rounded bg-black/40 px-1.5 py-0.5 text-foreground">
                    supabase/schema.sql
                  </code>{" "}
                  no SQL Editor do Supabase.
                </span>
              </div>
              <button
                type="button"
                onClick={() => void refreshFromSupabase()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gold-500/40 bg-background px-2.5 py-1 text-xs font-semibold text-gold-400 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Testar novamente
              </button>
            </div>
          )}

          {syncMessage && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-crimson-700/60 bg-crimson-900/40 px-4 py-3 text-xs text-red-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{syncMessage}</span>
              </div>
              <button
                type="button"
                onClick={clearSyncMessage}
                aria-label="Fechar aviso"
                className="text-red-200/80 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Bottom Navigation Mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border-subtle bg-surface/95 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-4">
          {primaryMobileItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium ${
                  active ? "text-gold-400" : "text-zinc-400"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium cursor-pointer ${
              isSecondaryActive ? "text-gold-400" : "text-zinc-400"
            }`}
          >
            <Menu className="h-5 w-5" />
            <span>Gerenciar</span>
          </button>
        </div>
      </nav>

      {/* Sheet "Gerenciar" no Mobile */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/75 backdrop-blur-xs lg:hidden">
          <div
            className="absolute inset-0"
            onClick={() => setMoreOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full rounded-t-2xl border-t border-border-subtle bg-surface p-5 pb-7 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-border-subtle pb-3">
              <span className="text-sm font-semibold uppercase tracking-wider text-gold-400">
                Gerenciamento
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Fechar menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {secondaryMobileItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`flex items-center gap-3 rounded-xl border p-3.5 text-sm font-medium ${
                      active
                        ? "border-gold-500 bg-gold-500/15 text-gold-400"
                        : "border-border-subtle bg-background text-zinc-200"
                    }`}
                  >
                    <Icon className="h-5 w-5 text-gold-400" />
                    {item.label}
                  </Link>
                );
              })}
            </div>

            {supabaseStatus !== "connected" && (
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setMoreOpen(false);
                }}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-background py-3 text-xs font-medium text-zinc-400"
              >
                <RotateCcw className="h-4 w-4" />
                Restaurar dados de demonstração
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
