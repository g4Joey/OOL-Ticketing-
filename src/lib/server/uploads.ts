import { isStaffRole, type UserRole } from "@/lib/domain/roles";
import { MAX_UPLOAD_BYTES, detectImageType, extensionFor, type ImageType } from "@/lib/domain/images";

export interface UploadDeps {
  /** Store the bytes at `path` and return the public URL. */
  put: (path: string, bytes: Uint8Array, contentType: ImageType) => Promise<{ url: string | null; error: string | null }>;
  makeId: () => string;
  now: () => Date;
}

type Actor = { id: string; role: UserRole } | null;
export type UploadResult = { ok: true; url: string } | { ok: false; status: number; error: string };

/**
 * Event cover upload. Staff only (the same people who can edit events). The
 * stored name and content type are chosen here, never taken from the client.
 */
export async function uploadEventImage(actor: Actor, bytes: Uint8Array, deps: UploadDeps): Promise<UploadResult> {
  if (!actor) return { ok: false, status: 401, error: "Please sign in." };
  if (!isStaffRole(actor.role)) return { ok: false, status: 403, error: "Forbidden" };
  if (bytes.length === 0) return { ok: false, status: 400, error: "Choose an image to upload." };
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, status: 413, error: "That image is too large. The limit is 4 MB." };

  const type = detectImageType(bytes);
  if (!type) return { ok: false, status: 415, error: "Use a JPEG, PNG or WebP image." };

  const now = deps.now();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const path = `events/${now.getUTCFullYear()}/${month}/${deps.makeId()}.${extensionFor(type)}`;
  const { url, error } = await deps.put(path, bytes, type);
  if (error || !url) return { ok: false, status: 502, error: "Upload failed. Please try again." };
  return { ok: true, url };
}
