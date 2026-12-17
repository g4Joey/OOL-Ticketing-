-- Demo catalogue refresh (optional). The original seed events were dated
-- Oct–Dec 2026 and have now passed; this moves the demo events into 2027 so the
-- storefront has upcoming inventory. Safe to re-run. Run AFTER 0002.
update public.events e set
  starts_at = v.starts_at,
  date_display = to_char(v.starts_at at time zone 'UTC', 'Dy, Mon DD, YYYY') || ' • ' ||
                 ltrim(to_char(v.starts_at at time zone 'UTC', 'HH12:MI AM'), '0'),
  is_published = true
from (values
  ('neon-nights-2026',        timestamptz '2027-03-19 20:00+00'),
  ('city-vipers-metro-stars', timestamptz '2027-04-03 19:00+00'),
  ('glass-menagerie',         timestamptz '2027-05-16 19:30+00'),
  ('laugh-out-loud-gala',     timestamptz '2027-02-26 20:00+00')
) as v(id, starts_at)
where e.id = v.id;

-- Seeded titles carried the year; keep them in step with the new dates.
update public.events set title = replace(title, '2026', '2027')
where id in ('neon-nights-2026', 'city-vipers-metro-stars', 'glass-menagerie', 'laugh-out-loud-gala');
