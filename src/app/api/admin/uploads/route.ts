import { randomUUID } from "node:crypto";
import { getSessionUser, getSupabaseAdmin } from "@/lib/supabase/server";
import { isSameOrigin, json } from "@/lib/server/request";
import { uploadEventImage, type UploadDeps } from "@/lib/server/uploads";
import { MAX_UPLOAD_BYTES } from "@/lib/domain/images";

const EVENT_IMAGE_BUCKET = "event-images";

/** POST multipart/form-data with a `file` field → `{ url }` of the stored cover image. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "Forbidden" }, 403);
  // Cheap early reject before buffering the body (the service re-checks the real size).
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES + 64 * 1024) return json({ error: "That image is too large. The limit is 4 MB." }, 413);

  const user = await getSessionUser();
  if (!user) return json({ error: "Please sign in." }, 401); // before reading the body
  const admin = getSupabaseAdmin();
  if (!admin) return json({ error: "Uploads are not configured on this deployment." }, 503);

  let bytes = new Uint8Array();
  try {
    const file = (await request.formData()).get("file");
    if (file instanceof Blob) bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return json({ error: "Invalid upload." }, 400);
  }

  const deps: UploadDeps = {
    put: async (path, data, contentType) => {
      const bucket = admin.storage.from(EVENT_IMAGE_BUCKET);
      const { error } = await bucket.upload(path, data, { contentType, cacheControl: "31536000", upsert: false });
      if (error) return { url: null, error: error.message };
      return { url: bucket.getPublicUrl(path).data.publicUrl, error: null };
    },
    makeId: randomUUID,
    now: () => new Date(),
  };

  const result = await uploadEventImage({ id: user.id, role: user.role }, bytes, deps);
  if (!result.ok) {
    if (result.status === 502) console.error("event image upload failed");
    return json({ error: result.error }, result.status);
  }
  return json({ url: result.url }, 201);
}
