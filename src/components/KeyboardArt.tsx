import keyboard from "@/assets/keyboard.webp";
import keyboard2x from "@/assets/keyboard@2x.webp";

/**
 * Bell Piano keyboard graphic (supplied by Ken, Dec 2026).
 * Imported statically so it is served from /_next/static/media/ — xCloud's NGINX
 * only proxies /_next/ for static files, so files in /public with image
 * extensions would 404 in production.
 */
export function KeyboardArt({ className = "" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={keyboard.src}
      srcSet={`${keyboard.src} 1032w, ${keyboard2x.src} 2064w`}
      sizes="(min-width: 1024px) 600px, 100vw"
      width={1032}
      height={381}
      alt="Piano keyboard with gold trim"
      className={`h-auto ${className}`}
      decoding="async"
      fetchPriority="high"
    />
  );
}
