import type { SheetFormat } from "@prisma/client";

export const MAX_SHEET_BYTES = 20 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 50 * 1024 * 1024;

/**
 * Identify a sheet-music upload by its content (not its file name or the
 * browser-supplied type) so mislabelled or malicious files are rejected.
 */
export function sniffSheetFormat(buf: Buffer): SheetFormat | null {
  if (buf.length < 8) return null;
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return "PDF";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "PNG";
  const head = buf.subarray(0, 4096).toString("utf8").replace(/^﻿/, "").trimStart();
  if (!head.startsWith("<")) return null;
  if (/<score-(partwise|timewise)[\s>]/.test(head) || /<!DOCTYPE score-(partwise|timewise)/.test(head)) return "MUSICXML";
  if (/<svg[\s>]/i.test(head)) return "SVG";
  return null;
}

/** Reject SVGs that carry script or external references (defence in depth; SVGs are also served with a strict CSP). */
export function svgIsSafe(text: string) {
  return !/<script|\son[a-z]+\s*=|javascript:|<foreignObject|xlink:href\s*=\s*["']\s*(https?:|data:text)/i.test(text);
}

export const SHEET_MIME: Record<SheetFormat, string> = {
  PDF: "application/pdf",
  PNG: "image/png",
  SVG: "image/svg+xml",
  MUSICXML: "application/vnd.recordare.musicxml+xml",
};

export const SHEET_EXT: Record<SheetFormat, string> = { PDF: "pdf", PNG: "png", SVG: "svg", MUSICXML: "musicxml" };

/** Embeddable video URLs only (https YouTube / Vimeo / youtube-nocookie). */
export function normaliseVideoUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  let u: URL;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\./, "");
  const yt = (id: string | null | undefined) => (id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null);
  if (host === "youtu.be") return yt(u.pathname.slice(1));
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    if (u.searchParams.get("v")) return yt(u.searchParams.get("v"));
    const m = u.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/);
    if (m) return yt(m[1]);
  }
  if (host === "vimeo.com" && /^\/\d+/.test(u.pathname)) return `https://player.vimeo.com/video${u.pathname.match(/^\/\d+/)![0]}`;
  if (host === "player.vimeo.com" && /^\/video\/\d+$/.test(u.pathname)) return `https://player.vimeo.com${u.pathname}`;
  return null;
}

/** Validate a proposed lesson order: must be a permutation of the existing ids. */
export function validOrder(existing: string[], proposed: string[]) {
  if (existing.length !== proposed.length) return false;
  const a = new Set(existing);
  return proposed.every((id) => a.has(id)) && new Set(proposed).size === proposed.length;
}

export function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "item";
}

export function lines(text: FormDataEntryValue | null): string[] {
  return String(text ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 30);
}
