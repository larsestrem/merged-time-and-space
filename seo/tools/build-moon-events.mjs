#!/usr/bin/env node
/* build-moon-events.mjs — /moon/supermoons/ and /moon/blue-moons/.
 *
 * Both were already half-built and had nowhere to land. "Supermoon" appeared on
 * 1,173 pages of this site with no page to send anyone to, and the moon code
 * carries a longer distance series SPECIFICALLY so the supermoon threshold is
 * decided correctly — the comment in moon.mjs says so. The data was there; the
 * destination wasn't.
 *
 * THE THRESHOLD IS STATED, NOT HIDDEN. There is no official definition of a
 * supermoon — it is not an astronomical term, it was coined by an astrologer in
 * 1979 and adopted by everyone else afterwards. So the page names the number it
 * uses (Espenak's 361,885 km, the common "within 90% of perigee" reading),
 * gives every full moon's actual distance, and says plainly that a different
 * source drawing the line elsewhere will list a different set. Publishing a
 * list without the rule would be presenting one arbitrary choice as fact.
 *
 * BLUE MOONS: the MONTHLY definition only. The seasonal one (third of four full
 * moons in an astronomical season) is explained but not tabulated, because
 * listing it needs the solstice and equinox instants and this site does not
 * solve for them. An explained-but-not-listed definition is honest; a listed
 * one computed from approximate season boundaries would not be.
 *
 *   node seo/tools/build-moon-events.mjs   (run before build-sitemap + build-inline)
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { esc, GA_SNIPPET, brand, faqLd, breadcrumbLD } from "./lib.mjs";
import { kmSig } from "./units.mjs";
import { phasesBetween, moonDistance, moonIllum, moonGlyph, SUPERMOON_KM } from "./moon.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const SITE = JSON.parse(readFileSync(join(root, "seo/_data/site.json"), "utf8")).origin;
const NOW = Date.now();
const Y = new Date().getUTCFullYear();
const FROM = Date.UTC(Y - 1, 0, 1), TO = Date.UTC(Y + 4, 0, 1);

/* Espenak's threshold comes from moon.mjs, which is also what badges the full
 * moon calendar and the /moon/<year>/ pages — one rule, one number, one site. */

const FULLS = phasesBetween(FROM, TO).filter((p) => p.kind === 2)
  .map((p) => ({ t: p.t, km: moonDistance(p.t) }));
if (FULLS.length < 12) throw new Error("too few full moons computed — moon.mjs is broken");

const utc = (ms, o) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(new Date(ms));
const uDate = (ms) => utc(ms, { year: "numeric", month: "long", day: "numeric" });
const uTime = (ms) => utc(ms, { hour: "2-digit", minute: "2-digit", hour12: false });
/* ONE FIGURE, NOT TWO. This page used to print every distance twice — km, then
   the same thing in miles underneath — because it could not know which its
   reader wanted. It can now: the span carries the number and the menu carries
   the choice (units.mjs), so the second copy and the "In miles" row that went
   with it are gone. */
const km = (n) => kmSig(Math.round(n), 6);

const SUPER = FULLS.filter((f) => f.km <= SUPERMOON_KM);
const closest = FULLS.reduce((a, b) => (b.km < a.km ? b : a));
const farthest = FULLS.reduce((a, b) => (b.km > a.km ? b : a));

/* monthly blue moon: the SECOND full moon inside one UTC calendar month */
const byMonth = new Map();
for (const f of FULLS) {
  const k = new Date(f.t).toISOString().slice(0, 7);
  if (!byMonth.has(k)) byMonth.set(k, []);
  byMonth.get(k).push(f);
}
const BLUE = [...byMonth.entries()].filter(([, v]) => v.length > 1)
  .map(([k, v]) => ({ month: k, first: v[0], blue: v[v.length - 1] }));

function doc({ url, slug, title, desc, h1, sub, body, faq }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="article">
<link rel="stylesheet" href="/assets/css/style.css">
<script type="application/ld+json">${breadcrumbLD(SITE, [{ name: "Time and Space Science", url: "/" }, { name: "Moon", url: "/moon/" }, { name: h1, url }])}</script>
${faqLd(faq)}
${GA_SNIPPET}
</head>
<body>
<div class="wrap">
  ${brand({ crumb: { slug: "moon", url: "/moon/" }, sub: { slug, url } })}
  <h1>${esc(h1)}</h1>
  <p class="sub">${sub}</p>
${body}
  <p class="footer"><a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p>
</div>
</body>
</html>
`;
}

/* ========================================================== supermoons ==== */
const nextSuper = SUPER.find((f) => f.t > NOW);
const superFaq = [
  ["What counts as a supermoon?",
    `A full moon that is close to Earth. There is no official rule for how close. This page counts any full moon closer than ${km(SUPERMOON_KM)}. Other websites may use a different distance, so their lists can be different.`],
  ["How much bigger does it actually look?",
    `Not as much as you might think. The closest full moon is about 14% wider than the farthest one, and can be up to about 30% brighter. You can see the difference in photos side by side. Just looking up at the sky, most people can't tell.`],
  ["Why does the distance change at all?",
    "The Moon's path around Earth is slightly oval. Each month it has a closest point, called perigee, and a farthest point, called apogee. A supermoon is a full moon that happens near perigee."],
  ["Is the moon bigger when it's near the horizon?",
    "No. It looks huge, but your brain is playing a trick on you. Try it: hold a small coin at arm's length and compare it with the Moon when it is low, then again when it is high. It stays the same size."],
  ["Does a supermoon affect the tides?",
    "Yes, a little. When the Moon is closer it pulls harder, so high tides are higher and low tides are lower than usual. Storms and wind usually make a bigger difference. You can check the predicted heights on the tide pages."],
];

mkdirSync(join(root, "moon", "supermoons"), { recursive: true });
writeFileSync(join(root, "moon", "supermoons", "index.html"), doc({
  url: "/moon/supermoons/", slug: "supermoons",
  title: "Supermoons — Dates, Distances & What You Actually See",
  desc: `See the dates of every supermoon from ${Y - 1} to ${Y + 3}, how close each one comes, and how much bigger it really looks.`,
  h1: "Supermoons",
  sub: `Find full moons that occur near the Moon’s closest approach to Earth. Compare their dates and distances, and see the distance threshold this list uses for a supermoon.`,
  body: `${nextSuper ? `
  <div class="card mn-hero">
    <div class="mn-hero-top"><div class="mn-hero-art">${moonGlyph(moonIllum(nextSuper.t).fraction, moonIllum(nextSuper.t).waxing, 68)}</div></div>
    <div class="mn-hero-facts">
      <p class="mn-phase">Next supermoon</p>
      <p class="mn-illum"><b>${esc(uDate(nextSuper.t))}</b> · ${uTime(nextSuper.t)} UTC</p>
      <dl class="mn-stats">
        <div><dt>Distance</dt><dd>${km(nextSuper.km)}</dd></div>
        <div><dt>Closer than average by</dt><dd>${km(384400 - nextSuper.km)}</dd></div>
      </dl>
    </div>
  </div>` : ""}

  <div class="card">
    <h2>The list</h2>
    <div class="wc-facts">
${SUPER.map((f) => `      <div class="wc-frow"><span><b>${esc(uDate(f.t))}</b><br><span class="hint">${uTime(f.t)} UTC${f.km === closest.km ? " · closest full moon in this range" : ""}</span></span><b>${km(f.km)}</b></div>`).join("\n")}
    </div>
    <p class="hint">Each distance is measured from the center of Earth to the center of the Moon.</p>
  </div>

  <div class="card tool-about">
    <h2>How close is close enough?</h2>
    <p>Astronomers did not invent the word “supermoon”. An astrologer first used it in 1979, and it caught on. So there is no official list.</p>
    <p>This page counts full moons closer than <strong>${km(SUPERMOON_KM)}</strong>, a limit used by the eclipse expert Fred Espenak. ${SUPER.length} of the ${FULLS.length} full moons in these years make the list.</p>
  </div>

  <div class="card tool-about">
    <h2>What is a micromoon?</h2>
    <p>A micromoon is the opposite: a full moon near its farthest point. The farthest one in these years is on <strong>${esc(uDate(farthest.t))}</strong>, at ${km(farthest.km)}. That is about ${km(farthest.km - closest.km)} farther away than the closest one, on ${esc(uDate(closest.t))}.</p>
    <p><strong>Try it:</strong> take a photo of the Moon on both nights with the same camera and zoom. Then compare them.</p>
  </div>

  <div class="card">
    ${superFaq.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join("\n    ")}
  </div>

  <div class="card tool-about">
    <h2>More moon</h2>
    <p><a href="/moon/">Moon phase today</a> · <a href="/moon/calendar/">Moon calendar</a> · <a href="/moon/full-moon-calendar/">Full moon calendar</a> · <a href="/moon/blue-moons/">Blue moons</a> · <a href="/moon/eclipses/">Lunar eclipses</a></p>
    <p class="hint">Want the details? See <a href="/methodology/moon-phase/">how the Moon’s phase and distance are worked out</a>.</p>
  </div>`,
  faq: superFaq,
}));

/* =========================================================== blue moons === */
const nextBlue = BLUE.find((b) => b.blue.t > NOW);
const blueFaq = [
  ["What is a blue moon?",
    "Usually, it is the second full moon in one calendar month. An older rule counts by season. Most seasons have three full moons. If a season has four, the third one is the blue moon. This page lists the first kind."],
  ["Is the moon actually blue?",
    "No, it looks the same as any other full moon. Very rarely, smoke or volcanic ash can make the Moon look bluish. That happened after the volcano Krakatoa erupted in 1883."],
  ["How often does one happen?",
    `About every two and a half years. Full moons are about 29.5 days apart, and most months are a little longer than that. So sometimes two fit into one month. In this ${Y + 4 - (Y - 1)}-year range there ${BLUE.length === 1 ? "is 1" : `are ${BLUE.length}`}.`],
  ["Why does the date depend on my time zone?",
    "A full moon happens at one moment, but the date depends on where you are. It may be the 1st in London while it is still the 31st in New York. So the same full moon can be in different months. The dates here use UTC, the world's standard time."],
  ["Where did the phrase come from?",
    "People said \"once in a blue moon\" long before anyone used these rules. It meant something that almost never happens. The two-in-a-month meaning began with a mistake in a magazine in 1946, and it stuck."],
];

mkdirSync(join(root, "moon", "blue-moons"), { recursive: true });
writeFileSync(join(root, "moon", "blue-moons", "index.html"), doc({
  url: "/moon/blue-moons/", slug: "blue-moons",
  title: "Blue Moons — Every Date, and What the Name Really Means",
  desc: `See the dates of every blue moon from ${Y - 1} to ${Y + 3}, find out what the name really means, and learn why the date can depend on where you live.`,
  h1: "Blue moons",
  sub: `Find dates when two full moons fall in the same calendar month. The second is called a monthly blue moon; its color does not change.`,
  body: `${nextBlue ? `
  <div class="card mn-hero">
    <div class="mn-hero-top"><div class="mn-hero-art">${moonGlyph(moonIllum(nextBlue.blue.t).fraction, moonIllum(nextBlue.blue.t).waxing, 68)}</div></div>
    <div class="mn-hero-facts">
      <p class="mn-phase">Next blue moon</p>
      <p class="mn-illum"><b>${esc(uDate(nextBlue.blue.t))}</b> · ${uTime(nextBlue.blue.t)} UTC</p>
      <p>The second full moon of that month — the first is on ${esc(uDate(nextBlue.first.t))}.</p>
    </div>
  </div>` : ""}

  <div class="card">
    <h2>Every blue moon, ${Y - 1}–${Y + 3}</h2>
    <div class="wc-facts">
${BLUE.map((b) => `      <div class="wc-frow"><span><b>${esc(uDate(b.blue.t))}</b><br><span class="hint">first full moon that month: ${esc(uDate(b.first.t))}</span></span><b>${uTime(b.blue.t)} UTC</b></div>`).join("\n")}
    </div>
    <p class="hint">Dates use UTC, the world’s standard time. The date where you live may be a day different.</p>
  </div>

  <div class="card tool-about">
    <h2>Two meanings, and one mistake</h2>
    <p><strong>By month.</strong> The second full moon in one calendar month. Most people mean this one, and the list above uses it.</p>
    <p><strong>By season.</strong> The third full moon in a season that has four. This older rule comes from the Maine Farmers’ Almanac.</p>
    <p>Why are there two? In 1946, a writer for <em>Sky &amp; Telescope</em> magazine misread the older rule. The mistake was simpler to remember, so it spread.</p>
  </div>

  <div class="card tool-about">
    <h2>Can a blue moon happen in one place and not another?</h2>
    <p>Yes! Nothing special happens in the sky. A blue moon depends on the calendar, and the date changes at different times around the world.</p>
    <p>Imagine a full moon just after midnight on the 1st in London. In Los Angeles it is still the 31st. So London might have two full moons in a month when Los Angeles has only one.</p>
  </div>

  <div class="card">
    ${blueFaq.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join("\n    ")}
  </div>

  <div class="card tool-about">
    <h2>More moon</h2>
    <p><a href="/moon/">Moon phase today</a> · <a href="/moon/calendar/">Moon calendar</a> · <a href="/moon/full-moon-calendar/">Full moon calendar</a> · <a href="/moon/supermoons/">Supermoons</a> · <a href="/moon/eclipses/">Lunar eclipses</a></p>
  </div>`,
  faq: blueFaq,
}));

console.log(`built /moon/supermoons/ (${SUPER.length} of ${FULLS.length} full moons) + /moon/blue-moons/ (${BLUE.length})`);
