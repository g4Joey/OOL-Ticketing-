-- =============================================================================
-- 0003 — EVENT COVER IMAGES
-- -----------------------------------------------------------------------------
-- Public-read bucket for event covers. There are deliberately NO insert/update
-- policies on storage.objects: browsers cannot write here. Uploads go through
-- POST /api/admin/uploads, which checks the staff role, sniffs the file bytes
-- (JPEG/PNG/WebP only, never SVG/HTML) and writes with the service role.
--
-- Idempotent. (Already applied to the production project on 2026-12-18.)
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-images', 'event-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
