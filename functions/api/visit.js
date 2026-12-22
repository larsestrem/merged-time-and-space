import { requireAdmin } from "./_admin.js";
/* Cloudflare Pages Function: the owner's visitor report.
 *
 *   POST /api/visit              one visit, sent by seo/tools/visit-beacon.mjs
 *   GET  /api/visit?month=YYYY-MM[&cursor=…]   owner only, read by /admin/
 *
 * ONE KV KEY PER VISIT, "s:<UTC day>:<visit>", with the whole record in the
 * key's metadata. A visit that opens four pages rewrites its own key, so there
 * is no counter to race on, and the report reads everything back from list()
 * without a get per visit. Records delete themselves after RETAIN days.
 *
 * NO IP ADDRESS IS STORED, hashed or otherwise, and no city: country, US state,
 * the kind of device, and whether the network calls itself a school. privacy.html
 * describes exactly this record.
 *
 * Needs the VIEWS KV namespace. Reading needs MOD_LOG_KEY (see _admin.js). */
const RETAIN = 90 * 86400;
const BOT_RE = /bot|crawl|spider|slurp|preview|headless|python|curl|wget|http|phantom|scrapy|monitor|uptime|pingdom|lighthouse|gtmetrix|ahrefs|semrush/i;
const SCHOOL_RE = /\b(school|schools|k-?12|unified|isd|academy|college|university|universit\w+|education\w*|educational)\b/i;
/* the EEA, the UK and Switzerland ask before analytics: until a visitor there
   has accepted, only the fact of a visit is kept, never the path through it */
const ASK_FIRST = new Set("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH".split(" "));
const ACTION_RE = /^[a-z0-9 .-]{2,60}$/;

const reply = (d, s = 200) => new Response(d === null ? null : JSON.stringify(d), {
  status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const whole = (x, max) => Math.max(0, Math.min(max, Math.round(+x) || 0));

/* one address cannot flood the store from one place. Memory only, never saved. */
const recent = new Map();
function tooMany(ip) {
  const hour = Math.floor(Date.now() / 36e5);
  if (recent.hour !== hour) { recent.clear(); recent.hour = hour; }
  const n = (recent.get(ip) || 0) + 1;
  recent.set(ip, n);
  return n > 400;
}

export async function onRequestPost({ request, env }) {
  if (!env.VIEWS) return reply({ error: "not configured" }, 501);
  const site = request.headers.get("Sec-Fetch-Site"), ua = request.headers.get("User-Agent") || "";
  if ((site && site !== "same-origin") || !ua || BOT_RE.test(ua.replace(/https?:\/\//g, ""))) return reply(null, 204);
  if (tooMany(request.headers.get("CF-Connecting-IP") || "0")) return reply(null, 204);
  const text = await request.text();
  if (text.length > 4000) return reply({ error: "too long" }, 413);
  let b; try { b = JSON.parse(text); } catch { return reply({ error: "bad request" }, 400); }

  /* the visit number starts with the time the visit began */
  const id = String(b?.i || ""), began = /^[a-z0-9]{12,20}$/.test(id) ? parseInt(id.slice(0, 8), 36) : NaN;
  if (!(began > Date.now() - 864e5 && began < Date.now() + 6e5)) return reply({ error: "bad visit" }, 400);
  let p = (Array.isArray(b.p) ? b.p : []).slice(0, 14).map((x) => String(x).slice(0, 80)).filter((x) => /^!?\/[\w./-]*$/.test(x));
  if (!p.length) return reply({ error: "no page" }, 400);

  const cf = request.cf || {}, country = /^[A-Z]{2}$/.test(cf.country || "") ? cf.country : "";
  const rec = {
    p, n: Math.max(p.length, whole(b.n, 999)), e: whole(b.e, 86400), r: b.r ? 1 : 0, w: whole(b.w, 99),
    s: /^[a-z0-9._-]{1,60}$/.test(b.s || "") ? b.s : "",
    a: (Array.isArray(b.a) ? b.a : []).slice(0, 8).map(String).filter((x) => ACTION_RE.test(x)),
    c: country, d: /iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) ? "tablet" : /Mobi|iPhone/i.test(ua) ? "phone" : /CrOS/.test(ua) ? "chromebook" : "computer",
  };
  if (country === "US" && /^[A-Z]{2}$/.test(cf.regionCode || "")) rec.g = cf.regionCode;
  if (SCHOOL_RE.test(cf.asOrganization || "")) rec.k = 1;
  if (ASK_FIRST.has(country) && !b.g) { rec.p = p.slice(0, 1); rec.n = 1; rec.a = []; rec.e = 0; rec.r = 0; rec.q = 1; delete rec.k; }
  /* KV metadata holds 1,024 bytes: shorten the middle of a long trail, so the
     first and last pages always survive */
  while (JSON.stringify(rec).length > 1000 && rec.p.length > 2) rec.p.splice(rec.p.length >> 1, 1);

  try { await env.VIEWS.put(`s:${new Date(began).toISOString().slice(0, 10)}:${id}`, "", { expirationTtl: RETAIN, metadata: rec }); }
  catch { return reply({ error: "not stored" }, 503); }   /* the day's free writes are used up */
  return reply(null, 204);
}

export async function onRequestGet({ request, env }) {
  const denied = requireAdmin(request, env);
  if (denied) return denied;
  if (!env.VIEWS) return reply({ error: "The VIEWS storage is not connected to this site in Cloudflare." }, 501);
  const q = new URL(request.url).searchParams, month = q.get("month") || "";
  if (!/^\d{4}-\d\d$/.test(month)) return reply({ error: "month must be YYYY-MM" }, 400);
  const page = await env.VIEWS.list({ prefix: `s:${month}`, cursor: q.get("cursor") || undefined });
  return reply({
    visits: page.keys.filter((k) => k.metadata).map((k) => ({ t: parseInt(k.name.slice(13, 21), 36), ...k.metadata })),
    cursor: page.list_complete ? null : page.cursor,
  });
}
