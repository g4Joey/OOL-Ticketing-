"use client";

import { useId, useRef, useState } from "react";
import { COVER_MAX_EDGE, fitWithin } from "@/lib/domain/images";
import { Icon } from "@/components/ui/Icon";
import { FormAlert } from "@/components/auth/Field";
import { buttonClass, inputClass, labelClass } from "@/lib/ui";

/**
 * Re-encode in the browser: shrinks 12 MP phone photos to ~300 KB (fast on
 * mobile data, under the 4 MB API limit) and strips EXIF, including GPS
 * location. createImageBitmap applies EXIF orientation, so photos stay upright.
 */
async function prepareImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const { width, height } = fitWithin(bitmap.width, bitmap.height, COVER_MAX_EDGE);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.85));
}

export function CoverImageField({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Choose a photo or image file.");
      return;
    }
    setBusy(true);
    try {
      const blob = await prepareImage(file);
      const body = new FormData();
      body.append("file", blob, "cover.jpg");
      const res = await fetch("/api/admin/uploads", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? "Upload failed. Please try again.");
      onChange(data.url);
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      setError(message === "canvas" || message === "encode" || message === "" ? "We couldn't read that image. Try a JPEG or PNG." : message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="space-y-3 sm:col-span-2">
      <p className={labelClass} id={`${id}-label`}>
        Cover image
      </p>
      <div className="relative aspect-video overflow-hidden rounded-2xl border border-outline-variant bg-surface-container" aria-labelledby={`${id}-label`}>
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="Cover image preview" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center text-center text-sm text-on-surface-variant">
            <div>
              <Icon name="add_photo_alternate" size={40} className="mx-auto" />
              <p className="mt-1">No cover image yet</p>
            </div>
          </div>
        )}
        {busy && (
          <div className="absolute inset-0 grid place-items-center bg-black/45 text-white" role="status">
            <span className="flex items-center gap-2 font-semibold">
              <Icon name="progress_activity" className="animate-spin" /> Uploading…
            </span>
          </div>
        )}
      </div>

      {error && <FormAlert>{error}</FormAlert>}

      <div className="flex flex-wrap gap-2">
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => upload(e.target.files?.[0])} />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className={buttonClass("secondary", "md")}>
          <Icon name="photo_camera" /> {value ? "Change photo" : "Upload photo"}
        </button>
        {value && !busy && (
          <button type="button" onClick={() => onChange("")} className={buttonClass("ghost", "md", "text-error")}>
            <Icon name="delete" /> Remove
          </button>
        )}
      </div>
      <p className="text-sm text-on-surface-variant">Landscape works best (16:9). Large photos are resized automatically.</p>

      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold text-primary">Or use an image link</summary>
        <label htmlFor={`${id}-url`} className="sr-only">
          Cover image URL (https)
        </label>
        <input
          id={`${id}-url`}
          type="url"
          inputMode="url"
          placeholder="https://…"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        />
      </details>
    </div>
  );
}
