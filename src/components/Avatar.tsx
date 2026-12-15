import { avatarUrl, initials } from "@/lib/profile";

/** Round profile photo, or the person's initials when they haven't uploaded one. */
export function Avatar({ userId, name, updatedAt, size = 28, className = "" }: { userId: string; name: string; updatedAt: Date | null; size?: number; className?: string }) {
  const url = avatarUrl(userId, updatedAt);
  const style = { width: size, height: size };
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element -- private, authenticated image route
    return <img src={url} alt="" width={size} height={size} style={style} className={`shrink-0 rounded-full object-cover ${className}`} />;
  }
  return (
    <span aria-hidden style={{ ...style, fontSize: Math.max(10, Math.round(size * 0.38)) }} className={`grid shrink-0 place-items-center rounded-full bg-ink font-semibold text-white dark:bg-gold dark:text-night ${className}`}>
      {initials(name)}
    </span>
  );
}
