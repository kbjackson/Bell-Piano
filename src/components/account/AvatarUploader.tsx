"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

const SIZE = 512;

/** Crop to a centred square and shrink to 512px so uploads stay small and fast. */
async function prepare(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const out = Math.min(SIZE, side);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = out;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("Your browser can't process images.");
  g.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, out, out);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.88));
  if (!blob) throw new Error("Couldn't read that photo.");
  return blob;
}

export function AvatarUploader({ initialUrl, initials }: { initialUrl: string | null; initials: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      if (!file.type.startsWith("image/")) throw new Error("Choose a photo (JPEG, PNG, WebP or HEIC).");
      const body = new FormData();
      body.append("file", await prepare(file), "avatar.jpg");
      const res = await fetch("/api/account/avatar", { method: "POST", body });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Upload failed");
      setUrl(json.url);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/account/avatar", { method: "DELETE" });
    setBusy(false);
    if (!res.ok) return setError("Couldn't remove the photo.");
    setUrl(null);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-5">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- private, authenticated image route
        <img src={url} alt="Your profile photo" width={96} height={96} className="h-24 w-24 rounded-full object-cover ring-2 ring-gold/40" />
      ) : (
        <span aria-label="No profile photo yet" className="grid h-24 w-24 place-items-center rounded-full bg-ink text-3xl font-semibold text-white dark:bg-gold dark:text-night">{initials}</span>
      )}
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Saving…" : url ? "Change photo" : "Upload photo"}
          </button>
          {url && <button type="button" className="btn-ghost" disabled={busy} onClick={remove}>Remove</button>}
        </div>
        <p className="text-xs text-ink/60 dark:text-gray-400">Square photos look best. It&apos;s cropped to a circle and shown in the menu at the top of every page.</p>
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
        <input ref={input} type="file" accept="image/*" className="sr-only" aria-label="Choose a profile photo" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </div>
    </div>
  );
}
