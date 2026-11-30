interface BarberAvatarProps {
  name: string;
  initials: string;
  avatarUrl?: string;
  size?: "md" | "lg";
}

export function BarberAvatar({
  name,
  initials,
  avatarUrl,
  size = "md",
}: BarberAvatarProps) {
  const sizeClass = size === "lg" ? "h-16 w-16 text-base" : "h-12 w-12 text-sm";

  if (avatarUrl) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden rounded-full border border-gold-500/60 bg-background ${sizeClass}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarUrl}
          alt={name}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full border border-gold-500/50 bg-background font-display font-bold text-gold-400 ${sizeClass}`}
    >
      {initials}
    </div>
  );
}
