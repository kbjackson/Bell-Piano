import logo320 from "@/assets/brand/logo-320.webp";
import logo640 from "@/assets/brand/logo-640.webp";
import seal from "@/assets/brand/seal.webp";

/**
 * Bell Music Studio brand logo (supplied by Ken, Dec 2026): the Susan Staples
 * Bell Music seal plus the "Bell Music Studio" wordmark, on a transparent
 * background so it reads on both the ivory (light) and night (dark) themes.
 * Imported statically so it is served from /_next/static/media/ (xCloud's
 * NGINX 404s image files under /public).
 */

/** Round seal only, for tight spaces (mobile header, lesson focus bar). */
export function BellMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={seal.src} width={seal.width} height={seal.height} alt="" aria-hidden="true" decoding="async" className={`shrink-0 ${className}`} />
  );
}

/** Full seal + wordmark. */
export function BellWordmark({ className = "h-12 w-auto" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logo320.src}
      srcSet={`${logo320.src} 320w, ${logo640.src} 640w`}
      sizes="260px"
      width={logo320.width}
      height={logo320.height}
      alt="Bell Music Studio"
      decoding="async"
      className={className}
    />
  );
}

/** Header logo: seal on phones, full logo from the sm breakpoint up. */
export function BellLogo() {
  return (
    <span className="flex items-center">
      <BellMark className="h-16 w-16 sm:hidden" />
      <BellWordmark className="hidden h-20 w-auto sm:block lg:h-[92px]" />
    </span>
  );
}
