"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";

interface BookingHeaderProps {
  backHref?: string;
  step: number; // 1..5
  totalSteps?: number;
  title: string;
}

export function BookingHeader({
  backHref,
  step,
  totalSteps = 4,
  title,
}: BookingHeaderProps) {
  const router = useRouter();
  const isConfirmation = step > totalSteps;
  const progressPct = isConfirmation
    ? 100
    : Math.round((step / totalSteps) * 100);

  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-xl items-center justify-between px-4 py-3">
        {backHref ? (
          <Link
            href={backHref}
            aria-label="Voltar"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-subtle bg-surface text-zinc-200 hover:border-gold-500/50"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Voltar"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-subtle bg-surface text-zinc-200 hover:border-gold-500/50 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}

        <Link href="/" className="focus:outline-none">
          <BrandLogo size="compact" />
        </Link>

        <div className="w-10 text-right">
          {!isConfirmation && (
            <span className="text-xs font-medium text-gold-400">
              {step}/{totalSteps}
            </span>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-xl px-4 pb-3">
        <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
          <div
            className="h-full rounded-full bg-gold-500 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <h1 className="text-lg font-semibold text-foreground">{title}</h1>
      </div>
    </header>
  );
}
