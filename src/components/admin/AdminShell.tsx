"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  BellRing,
  CalendarDays,
  CalendarPlus,
  CircleDollarSign,
  ClipboardList,
  Clock,
  ExternalLink,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Scissors,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { PushNotificationMenuButton } from "@/components/admin/PushNotificationBanner";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import { formatDateShortBR } from "@/lib/formatters";

interface AdminNavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
}

const NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "Agenda do dia", shortLabel: "Hoje", icon: LayoutDashboard },
  {
    href: "/admin/agendamentos",
    label: "Agendamentos",
    shortLabel: "Lista",
    icon: ClipboardList,
  },
  {
    href: "/admin/historico",
    label: "Histórico",
    shortLabel: "Histórico",
    icon: History,
  },
  {
    href: "/admin/calendario",
    label: "Calendário",
    shortLabel: "Calendário",
    icon: CalendarDays,
  },
  {
    href: "/admin/agendar",
    label: "Marcar horário",
    shortLabel: "Marcar",
    icon: CalendarPlus,
  },
  {
    href: "/admin/servicos",
    label: "Serviços",
    shortLabel: "Serviços",
    icon: Scissors,
    ownerOnly: true,
  },
  {
    href: "/admin/barbeiros",
    label: "Barbeiros",
    shortLabel: "Equipe",
    icon: Users,
    ownerOnly: true,
  },
  {
    href: "/admin/horarios",
    label: "Horários",
    shortLabel: "Horários",
    icon: Clock,
    ownerOnly: true,
  },
  {
    href: "/admin/bloqueios",
    label: "Bloqueios",
    shortLabel: "Bloqueios",
    icon: Ban,
    ownerOnly: true,
  },
];

type SwipeTarget =
  | { kind: "route"; href: string; label: string }
  | { kind: "sheet"; label: string };

const SWIPE_TARGETS: SwipeTarget[] = [
  { kind: "route", href: "/admin", label: "Hoje" },
  { kind: "route", href: "/admin/agendamentos", label: "Lista" },
  { kind: "route", href: "/admin/historico", label: "Histórico" },
  { kind: "sheet", label: "Gerenciar" },
];

const SWIPE_THRESHOLD = 70;

function shouldIgnoreSwipe(target: EventTarget | null): boolean {
  let el = target as HTMLElement | null;
  while (el && el !== document.body) {
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
      return true;
    }
    if (el.scrollWidth > el.clientWidth + 4) {
      const overflowX = window.getComputedStyle(el).overflowX;
      if (overflowX === "auto" || overflowX === "scroll") {
        return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    isAuthChecking,
    supabaseStatus,
    isAuthenticated,
    isOwner,
    adminEmail,
    syncMessage,
    clearSyncMessage,
    newBookingAlert,
    dismissNewBookingAlert,
    signOutAdmin,
  } = useBarbershop();
  const [moreOpen, setMoreOpen] = useState(false);
  const [sheetMotion, setSheetMotion] = useState<{
    x: number;
    y: number;
    dragging: boolean;
  }>({ x: 0, y: 0, dragging: false });
  const [swipeHint, setSwipeHint] = useState<{
    label: string;
    direction: "right" | "left";
    ready: boolean;
  } | null>(null);
  const [swipeVisual, setSwipeVisual] = useState<{
    dragX: number;
    isDragging: boolean;
    settling: boolean;
    exitingPathname: string | null;
  }>({ dragX: 0, isDragging: false, settling: false, exitingPathname: null });
  const [entryAnimation, setEntryAnimation] = useState<{
    forPath: string;
    direction: "from-right" | "from-left";
  } | null>(null);

  const swipeRef = useRef<{
    startX: number;
    startY: number;
    active: boolean;
    deltaX: number;
    deltaY: number;
  }>({ startX: 0, startY: 0, active: false, deltaX: 0, deltaY: 0 });
  const sheetSwipeRef = useRef<{ startX: number; startY: number }>({
    startX: 0,
    startY: 0,
  });
  const navTimerRef = useRef<number | null>(null);

  const currentSwipeIndex = SWIPE_TARGETS.findIndex(
    (t) => t.kind === "route" && t.href === pathname
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    for (const tab of SWIPE_TARGETS) {
      if (tab.kind === "route") {
        router.prefetch(tab.href);
      }
    }
  }, [isAuthenticated, router]);

  useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  function prepareTabEntry(targetHref: string) {
    const targetIdx = SWIPE_TARGETS.findIndex(
      (t) => t.kind === "route" && t.href === targetHref
    );
    if (
      currentSwipeIndex !== -1 &&
      targetIdx !== -1 &&
      targetIdx !== currentSwipeIndex
    ) {
      setEntryAnimation({
        forPath: targetHref,
        direction: targetIdx > currentSwipeIndex ? "from-right" : "from-left",
      });
    }
  }

  function resolveSwipeTarget(deltaX: number): SwipeTarget | undefined {
    const advancing = deltaX < 0;
    if (currentSwipeIndex === -1) {
      // Em subpáginas do menu Gerenciar, arrastar para a direita reabre o menu
      return !advancing ? SWIPE_TARGETS[SWIPE_TARGETS.length - 1] : undefined;
    }
    const nextIndex = advancing
      ? currentSwipeIndex + 1
      : currentSwipeIndex - 1;
    return SWIPE_TARGETS[nextIndex];
  }

  function handleSwipeTouchStart(e: React.TouchEvent) {
    if (moreOpen || shouldIgnoreSwipe(e.target)) {
      swipeRef.current.active = false;
      return;
    }
    const touch = e.touches[0];
    if (!touch) return;
    swipeRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      active: true,
      deltaX: 0,
      deltaY: 0,
    };
  }

  function handleSwipeTouchMove(e: React.TouchEvent) {
    if (!swipeRef.current.active) return;
    const touch = e.touches[0];
    if (!touch) return;

    const deltaX = touch.clientX - swipeRef.current.startX;
    const deltaY = touch.clientY - swipeRef.current.startY;
    swipeRef.current.deltaX = deltaX;
    swipeRef.current.deltaY = deltaY;

    if (Math.abs(deltaY) > 28 && Math.abs(deltaY) >= Math.abs(deltaX)) {
      swipeRef.current.active = false;
      setSwipeHint(null);
      setSwipeVisual((prev) =>
        prev.dragX !== 0
          ? { dragX: 0, isDragging: false, settling: true, exitingPathname: null }
          : { dragX: 0, isDragging: false, settling: false, exitingPathname: null }
      );
      return;
    }

    if (Math.abs(deltaX) > 12 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4) {
      // Deslizar o dedo para a esquerda avança para a próxima aba; para a direita volta
      const advancing = deltaX < 0;
      const targetTab = resolveSwipeTarget(deltaX);

      const clampedDrag = targetTab
        ? targetTab.kind === "sheet"
          ? Math.max(-56, Math.min(56, Math.round(deltaX * 0.35)))
          : Math.max(-140, Math.min(140, Math.round(deltaX * 0.72)))
        : Math.max(-28, Math.min(28, Math.round(deltaX * 0.18)));

      setSwipeVisual({
        dragX: clampedDrag,
        isDragging: true,
        settling: false,
        exitingPathname: null,
      });

      if (!targetTab || Math.abs(deltaX) <= 22) {
        setSwipeHint(null);
        return;
      }
      const hintLabel =
        targetTab.kind === "route" &&
        targetTab.href === "/admin/historico" &&
        isOwner
          ? "Faturamento"
          : targetTab.label;

      setSwipeHint({
        label: hintLabel,
        direction: advancing ? "right" : "left",
        ready: Math.abs(deltaX) >= SWIPE_THRESHOLD,
      });
    } else {
      setSwipeHint(null);
    }
  }

  function handleSwipeTouchEnd() {
    if (!swipeRef.current.active) {
      setSwipeHint(null);
      setSwipeVisual((prev) =>
        prev.exitingPathname
          ? prev
          : prev.dragX !== 0
            ? { dragX: 0, isDragging: false, settling: true, exitingPathname: null }
            : { dragX: 0, isDragging: false, settling: false, exitingPathname: null }
      );
      return;
    }

    const { deltaX, deltaY } = swipeRef.current;
    swipeRef.current.active = false;
    setSwipeHint(null);

    if (
      Math.abs(deltaX) >= SWIPE_THRESHOLD &&
      Math.abs(deltaX) > Math.abs(deltaY) * 1.5
    ) {
      const advancing = deltaX < 0;
      const targetTab = resolveSwipeTarget(deltaX);
      if (targetTab?.kind === "sheet") {
        setSwipeVisual({
          dragX: 0,
          isDragging: false,
          settling: true,
          exitingPathname: null,
        });
        setMoreOpen(true);
        return;
      }

      if (targetTab?.kind === "route") {
        setEntryAnimation({
          forPath: targetTab.href,
          direction: advancing ? "from-right" : "from-left",
        });
        setSwipeVisual({
          dragX: advancing ? -160 : 160,
          isDragging: false,
          settling: false,
          exitingPathname: pathname,
        });

        if (navTimerRef.current !== null) {
          window.clearTimeout(navTimerRef.current);
        }
        navTimerRef.current = window.setTimeout(() => {
          router.push(targetTab.href);
          navTimerRef.current = window.setTimeout(() => {
            setSwipeVisual({
              dragX: 0,
              isDragging: false,
              settling: false,
              exitingPathname: null,
            });
          }, 400);
        }, 105);
        return;
      }
    }

    setSwipeVisual((prev) =>
      prev.dragX !== 0
        ? { dragX: 0, isDragging: false, settling: true, exitingPathname: null }
        : { dragX: 0, isDragging: false, settling: false, exitingPathname: null }
    );
  }

  const isExitingCurrent = swipeVisual.exitingPathname === pathname;
  const isDraggingCurrent = swipeVisual.isDragging;
  const isSettlingCurrent = swipeVisual.settling && !isExitingCurrent;

  const contentMotionStyle: React.CSSProperties | undefined = isExitingCurrent
    ? {
        transform: `translate3d(${swipeVisual.dragX}px, 0, 0)`,
        opacity: 0,
        transition:
          "transform 120ms cubic-bezier(0.4, 0, 1, 1), opacity 110ms ease-out",
      }
    : isDraggingCurrent
      ? {
          transform: `translate3d(${swipeVisual.dragX}px, 0, 0)`,
          opacity: Math.max(0.7, 1 - Math.abs(swipeVisual.dragX) / 360),
          transition: "none",
        }
      : isSettlingCurrent
        ? {
            transform: "translate3d(0, 0, 0)",
            opacity: 1,
            transition:
              "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease",
          }
        : undefined;

  const entryAnimationClass =
    entryAnimation?.forPath === pathname
      ? entryAnimation.direction === "from-right"
        ? "animate-tab-from-right"
        : "animate-tab-from-left"
      : "";

  const visibleNavItems = (
    isOwner ? NAV_ITEMS : NAV_ITEMS.filter((item) => !item.ownerOnly)
  ).map((item) =>
    item.href === "/admin/historico" && isOwner
      ? {
          ...item,
          label: "Faturamento",
          shortLabel: "Faturamento",
          icon: CircleDollarSign,
        }
      : item
  );
  const primaryMobileItems = visibleNavItems.slice(0, 3);
  const secondaryMobileItems = visibleNavItems.slice(3);
  const isSecondaryActive = secondaryMobileItems.some(
    (item) => pathname === item.href
  );
  const isRestrictedRoute =
    !isOwner &&
    NAV_ITEMS.some((item) => item.ownerOnly && item.href === pathname);

  useEffect(() => {
    if (!isAuthChecking && !isAuthenticated) {
      router.replace("/admin/login");
    }
  }, [isAuthChecking, isAuthenticated, router]);

  async function handleSignOut() {
    await signOutAdmin();
    router.replace("/admin/login");
  }

  if (isAuthChecking) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
        <BrandLogo size="medium" />
        <p className="mt-5 text-sm text-zinc-400">
          Verificando sessão administrativa...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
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
            Entre com a conta autorizada da Barbearia Plano A para acessar a
            agenda e as configurações.
          </p>
          <div className="mt-5 space-y-2.5">
            <Link href="/admin/login" className="block">
              <Button size="lg" fullWidth>
                Ir para o login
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
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-clip bg-background lg:flex-row">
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
                  : "bg-gold-400"
              }`}
            />
            <span className="truncate text-zinc-400">
              {adminEmail
                ? adminEmail.replace(/@planoa\.local$/i, "")
                : isOwner
                  ? "Felipe"
                  : "Barbeiro"}
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {visibleNavItems.map((item) => {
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
          <PushNotificationMenuButton variant="sidebar" />
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/5"
          >
            <ExternalLink className="h-4 w-4 text-gold-400" />
            Ver área do cliente
          </Link>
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
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border-subtle bg-background/95 px-3 py-2.5 backdrop-blur-md lg:hidden">
          <Link href="/admin" className="min-w-0 shrink">
            <BrandLogo size="compact" />
          </Link>
          <div className="flex shrink-0 items-center gap-1.5">
            <PushNotificationMenuButton variant="mobile-top" />
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2 text-xs font-medium text-zinc-300"
            >
              <ExternalLink className="h-3.5 w-3.5 text-gold-400" />
              <span>Site</span>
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

        <main
          onTouchStart={handleSwipeTouchStart}
          onTouchMove={handleSwipeTouchMove}
          onTouchEnd={handleSwipeTouchEnd}
          onTouchCancel={handleSwipeTouchEnd}
          className="relative mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-5 lg:px-8 lg:pb-10 lg:pt-7"
        >
          {swipeHint && (
            <div className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center lg:hidden">
              <div
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-lg backdrop-blur-md transition-colors ${
                  swipeHint.ready
                    ? "border-gold-500 bg-gold-500 text-background"
                    : "border-gold-500/45 bg-surface-elevated/95 text-gold-400"
                }`}
              >
                <span>
                  {swipeHint.direction === "left" ? "←" : ""} {swipeHint.label}{" "}
                  {swipeHint.direction === "right" ? "→" : ""}
                </span>
              </div>
            </div>
          )}
          {newBookingAlert && (
            <div className="mb-5 flex items-start justify-between gap-3 rounded-2xl border border-gold-500/70 bg-gold-500/15 px-4 py-3.5 shadow-lg">
              <Link
                href="/admin"
                onClick={dismissNewBookingAlert}
                className="flex items-start gap-3 min-w-0 flex-1"
              >
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-500 text-background">
                  <BellRing className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-gold-400">
                    Novo agendamento recebido
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground">
                    {newBookingAlert.clientName} · {newBookingAlert.serviceName}
                  </p>
                  <p className="text-xs text-zinc-300">
                    {formatDateShortBR(newBookingAlert.date)} às{" "}
                    {newBookingAlert.startTime}
                  </p>
                </div>
              </Link>
              <button
                type="button"
                onClick={dismissNewBookingAlert}
                aria-label="Fechar alerta"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gold-400 hover:bg-white/5 cursor-pointer"
              >
                <X className="h-4 w-4" />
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

          {isRestrictedRoute ? (
            <div className="rounded-2xl border border-border-subtle bg-surface p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-gold-500/40 bg-gold-500/10 text-gold-400">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h1 className="mt-4 text-lg font-bold text-foreground">
                Acesso exclusivo do Felipe
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Sua conta de barbeiro tem acesso aos agendamentos e ao histórico
                de atendimentos concluídos.
              </p>
              <div className="mt-5 flex justify-center gap-2">
                <Link href="/admin">
                  <Button size="md">Ver agendamentos</Button>
                </Link>
                <Link href="/admin/historico">
                  <Button variant="secondary" size="md">
                    Ver histórico
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div
              key={pathname}
              style={contentMotionStyle}
              className={entryAnimationClass}
              onTransitionEnd={() => {
                if (isSettlingCurrent) {
                  setSwipeVisual({
                    dragX: 0,
                    isDragging: false,
                    settling: false,
                    exitingPathname: null,
                  });
                }
              }}
            >
              {children}
            </div>
          )}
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
                onClick={() => prepareTabEntry(item.href)}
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
        <div
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) {
              sheetSwipeRef.current = { startX: t.clientX, startY: t.clientY };
            }
          }}
          onTouchMove={(e) => {
            const t = e.touches[0];
            if (!t) return;
            const dx = t.clientX - sheetSwipeRef.current.startX;
            const dy = t.clientY - sheetSwipeRef.current.startY;
            if (dx > 10 && dx > Math.abs(dy)) {
              setSheetMotion({
                x: Math.min(220, Math.round(dx * 0.78)),
                y: 0,
                dragging: true,
              });
            } else if (dy > 10 && dy > Math.abs(dx)) {
              setSheetMotion({
                x: 0,
                y: Math.min(220, Math.round(dy * 0.78)),
                dragging: true,
              });
            }
          }}
          onTouchEnd={(e) => {
            const t = e.changedTouches[0];
            setSheetMotion({ x: 0, y: 0, dragging: false });
            if (!t) return;
            const dx = t.clientX - sheetSwipeRef.current.startX;
            const dy = t.clientY - sheetSwipeRef.current.startY;
            if (dx >= 56 && Math.abs(dx) >= Math.abs(dy)) {
              setMoreOpen(false);
              if (pathname !== "/admin/historico") {
                setEntryAnimation({
                  forPath: "/admin/historico",
                  direction: "from-left",
                });
                router.push("/admin/historico");
              }
              return;
            }
            if (dy >= 56 && dy > Math.abs(dx)) {
              setMoreOpen(false);
            }
          }}
          onTouchCancel={() =>
            setSheetMotion({ x: 0, y: 0, dragging: false })
          }
          className="fixed inset-0 z-50 flex items-end bg-black/75 backdrop-blur-xs lg:hidden"
        >
          <div
            className="absolute inset-0"
            onClick={() => setMoreOpen(false)}
            aria-hidden="true"
          />
          <div
            style={
              sheetMotion.dragging || sheetMotion.x > 0 || sheetMotion.y > 0
                ? {
                    transform: `translate3d(${sheetMotion.x}px, ${sheetMotion.y}px, 0)`,
                    opacity: Math.max(
                      0.35,
                      1 - Math.max(sheetMotion.x, sheetMotion.y) / 280
                    ),
                    transition: sheetMotion.dragging
                      ? "none"
                      : "transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease",
                  }
                : undefined
            }
            className="animate-sheet-up relative z-10 w-full rounded-t-2xl border-t border-border-subtle bg-surface p-5 pb-7 shadow-2xl"
          >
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
          </div>
        </div>
      )}
    </div>
  );
}
