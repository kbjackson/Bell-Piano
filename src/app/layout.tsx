import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import favicon from "@/assets/brand/favicon-32.png";
import appleIcon from "@/assets/brand/apple-touch-icon.png";

// Fonts live in the repo (SIL Open Font License) so a build never depends on Google Fonts.
const serif = localFont({ src: "../assets/fonts/cormorant-garamond-latin-wght-normal.woff2", weight: "300 700", variable: "--font-cormorant", adjustFontFallback: "Times New Roman" });
const sans = localFont({ src: "../assets/fonts/inter-latin-wght-normal.woff2", weight: "100 900", variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: "Bell Piano Academy — Learn. Practice. Record. Master.", template: "%s · Bell Piano Academy" },
  description: "An interactive digital piano method book from Susan Staples Bell Music Company.",
  // Static imports so the icons are served from /_next/static/media/ (see BellLogo.tsx).
  icons: { icon: [{ url: favicon.src, type: "image/png", sizes: "32x32" }], apple: [{ url: appleIcon.src, sizes: "180x180" }] },
};
export const viewport: Viewport = { themeColor: "#1f2a44" };

// Apply the saved theme before paint to avoid a flash.
const themeScript = `try{var t=localStorage.getItem('bp-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
