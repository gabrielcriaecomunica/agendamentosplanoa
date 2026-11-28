import React from "react";

type ButtonVariant = "primary" | "secondary" | "outline" | "danger" | "ghost";
type ButtonSize = "lg" | "md" | "sm";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-gold-500 text-background hover:bg-gold-400 active:bg-gold-600 font-semibold shadow-[0_6px_20px_rgba(212,175,55,0.22)] disabled:bg-gold-500/35 disabled:text-background/60 disabled:shadow-none",
  secondary:
    "bg-surface-elevated text-foreground border border-border-subtle hover:border-gold-500/50 active:bg-surface font-medium",
  outline:
    "bg-transparent text-gold-400 border border-gold-500/50 hover:bg-gold-500/10 font-medium",
  danger:
    "bg-crimson-900/60 text-red-200 border border-crimson-700/60 hover:bg-crimson-700/70 font-medium",
  ghost:
    "bg-transparent text-zinc-300 hover:bg-white/5 hover:text-foreground font-medium",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  lg: "min-h-[54px] px-6 py-3.5 text-base rounded-xl",
  md: "min-h-[44px] px-4 py-2.5 text-sm rounded-xl",
  sm: "min-h-[36px] px-3 py-1.5 text-xs rounded-lg",
};

export function Button({
  variant = "primary",
  size = "lg",
  fullWidth = false,
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    />
  );
}
