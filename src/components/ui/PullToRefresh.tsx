"use client";

import React, { useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { useBarbershop } from "@/context/BarbershopContext";

const PULL_THRESHOLD = 56;
const MAX_PULL = 88;

function hasScrolledParent(target: EventTarget | null): boolean {
  let el = target as HTMLElement | null;
  while (el && el !== document.body) {
    if (el.scrollTop > 0) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export function PullToRefresh({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { refreshFromSupabase } = useBarbershop();

  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const trackingRef = useRef(false);

  function handleTouchStart(e: React.TouchEvent) {
    if (refreshing) return;
    if (window.scrollY > 0 || hasScrolledParent(e.target)) {
      trackingRef.current = false;
      return;
    }
    const touch = e.touches[0];
    if (!touch) return;
    startYRef.current = touch.clientY;
    startXRef.current = touch.clientX;
    trackingRef.current = true;
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (!trackingRef.current || refreshing) return;
    const touch = e.touches[0];
    if (!touch || startYRef.current === null || startXRef.current === null) {
      return;
    }

    const deltaY = touch.clientY - startYRef.current;
    const deltaX = touch.clientX - startXRef.current;

    // Ignora rolagem para cima ou gestos horizontais (ex.: seletor de dias)
    if (deltaY <= 0 || Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaY <= 0) setPullDistance(0);
      return;
    }

    const damped = Math.min(MAX_PULL, Math.round(deltaY * 0.45));
    setPullDistance(damped);
  }

  async function handleTouchEnd() {
    if (!trackingRef.current) return;
    trackingRef.current = false;
    startYRef.current = null;
    startXRef.current = null;

    if (pullDistance >= PULL_THRESHOLD && !refreshing) {
      setRefreshing(true);
      setPullDistance(52);
      try {
        await refreshFromSupabase();
        if (pathname.startsWith("/admin")) {
          window.location.reload();
          return;
        }
        router.refresh();
      } finally {
        setTimeout(() => {
          setRefreshing(false);
          setPullDistance(0);
        }, 300);
      }
    } else {
      setPullDistance(0);
    }
  }

  const isVisible = pullDistance > 8 || refreshing;
  const readyToRelease = pullDistance >= PULL_THRESHOLD;

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className="relative flex min-h-full w-full max-w-full flex-1 flex-col overflow-x-clip"
    >
      {/* Indicador discreto de Pull-to-Refresh */}
      <div
        aria-hidden={!isVisible}
        className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center transition-all duration-150"
        style={{
          opacity: isVisible ? 1 : 0,
          transform: `translateY(${isVisible ? Math.min(pullDistance, 56) - 16 : -24}px)`,
        }}
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-gold-500/50 bg-surface-elevated/95 px-3.5 py-1.5 text-xs font-semibold text-gold-400 shadow-lg backdrop-blur-md">
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          <span>
            {refreshing
              ? "Atualizando..."
              : readyToRelease
              ? "Solte para atualizar"
              : "Puxe para atualizar"}
          </span>
        </div>
      </div>

      {children}
    </div>
  );
}
