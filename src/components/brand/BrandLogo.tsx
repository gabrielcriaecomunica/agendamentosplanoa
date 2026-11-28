import Image from "next/image";

interface BrandLogoProps {
  size?: "hero" | "medium" | "compact";
  priority?: boolean;
}

export function BrandLogo({
  size = "medium",
  priority = false,
}: BrandLogoProps) {
  if (size === "compact") {
    return (
      <div className="flex items-center gap-2.5">
        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-gold-500/40 bg-black shadow-sm">
          <Image
            src="/images/logo-plano-a.jpg"
            alt="Barbearia Plano A"
            fill
            sizes="40px"
            className="object-cover"
            priority={priority}
          />
        </div>
        <div className="leading-none">
          <span className="block font-script text-sm text-gold-400">
            Barbearia
          </span>
          <span className="block font-display text-sm font-bold tracking-[0.16em] text-foreground">
            PLANO A
          </span>
        </div>
      </div>
    );
  }

  if (size === "hero") {
    return (
      <div className="relative mx-auto h-44 w-44 sm:h-52 sm:w-52 overflow-hidden rounded-2xl border border-gold-500/35 bg-black shadow-[0_12px_40px_rgba(0,0,0,0.75)]">
        <Image
          src="/images/logo-plano-a.jpg"
          alt="Logotipo oficial Barbearia Plano A"
          fill
          sizes="(max-width: 640px) 176px, 208px"
          className="object-cover"
          priority={priority}
        />
      </div>
    );
  }

  return (
    <div className="relative mx-auto h-24 w-24 overflow-hidden rounded-xl border border-gold-500/35 bg-black shadow-md">
      <Image
        src="/images/logo-plano-a.jpg"
        alt="Barbearia Plano A"
        fill
        sizes="96px"
        className="object-cover"
        priority={priority}
      />
    </div>
  );
}
