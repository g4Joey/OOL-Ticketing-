import { getEvent } from "@/lib/data/events";
import { buildIcs } from "@/lib/domain/event-dates";
import { siteOrigin } from "@/lib/server/request";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const event = await getEvent(id);
  if (!event?.startsAt) return new Response("Not found", { status: 404 });
  const ics = buildIcs(event, new Date(event.startsAt), { url: `${siteOrigin(request)}/events/${event.id}` });
  const filename = event.id.replace(/[^a-z0-9-]/gi, "") || "event";
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
