/* sky-events.mjs — what is about to happen in the sky, for the one-line banner
 * at the top of the main pages and the "Coming up in the sky" list on /news/.
 *
 * ALMOST ALL OF IT IS CALCULATED, from the same modules the site's own pages
 * use, so the banner cannot name a date the page behind it disagrees with:
 *   full moons, supermoons      moon.mjs
 *   lunar eclipses              eclipse.mjs
 *   extra-high tides            a full or new moon inside SUPERMOON_KM
 *   planets                     planets.mjs (opposition, greatest elongation)
 *   meteor showers              the solar longitude of each peak (IMO), solved
 *                               against the sun's position in daynight.mjs
 *   solstices, equinoxes, the August 2027 eclipse   events.json
 * What cannot be computed (comets, eclipse tracks) is seo/_data/sky-events.json,
 * which the /sky-updates agent maintains with a source for every line.
 *
 * THE TIDE LINE IS ASTRONOMY, NOT A FLOOD FORECAST. It says the predicted highs
 * run higher; wind, rain and pressure are not in it, and the copy says so.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { phasesBetween, fullMoons, moonDistance, moonIllum, SUPERMOON_KM } from "./moon.mjs";
import { eclipsesBetween } from "./eclipse.mjs";
import { planetPos, planetName, PLANET } from "./planets.mjs";
import { eclipticLon } from "./daynight.mjs";
import { esc } from "./lib.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const json = (f) => JSON.parse(readFileSync(join(root, "seo/_data", f), "utf8"));
const H = 3600e3, D = 24 * H;

/* ---- meteor showers ----------------------------------------------------- */
/* Peak solar longitudes (J2000) and hourly rates from the IMO Meteor Shower
   Calendar. Only showers a casual watcher can see: 18 an hour or better, plus
   the Leonids and the Ursids. The rate is what an ideal, dark, overhead sky
   gives, which is why the copy says "at best". */
const SHOWERS = [
  ["Quadrantid", 283.15, 80, 1], ["Lyrid", 32.32, 18, 4], ["Eta Aquariid", 45.5, 50, 5],
  ["Southern Delta Aquariid", 128, 25, 7], ["Perseid", 140.0, 100, 8, "/astronomy-countdowns/perseids/"],
  ["Orionid", 208, 20, 10], ["Leonid", 235.27, 15, 11],
  ["Geminid", 262.2, 150, 12, "/astronomy-countdowns/geminids/"], ["Ursid", 270.7, 10, 12],
];
const wrap180 = (d) => ((d % 360) + 540) % 360 - 180;
/* dnEcl is the longitude OF DATE; the IMO's are J2000. Precession is 0.01397
   degrees a year, which by now moves a peak by about nine hours. */
const lonJ2000 = (ms) => eclipticLon(ms) - ((ms - Date.UTC(2000, 0, 1, 12)) / (365.25 * D)) * 0.01397;
function showerPeak(year, month, lon) {
  let t = Date.UTC(year, month - 1, 15);
  for (let i = 0; i < 12; i++) t += wrap180(lon - lonJ2000(t)) / 0.9856 * D;
  return t;
}

/* ---- planets ------------------------------------------------------------- */
/** Signed angle from the sun as seen from Earth, degrees; + is east (evening). */
function elongation(idx, ms) {
  const e = planetPos(PLANET.EARTH, ms), p = planetPos(idx, ms);
  const v = [p.x - e.x, p.y - e.y, p.z - e.z], s = [-e.x, -e.y, -e.z];
  const dot = v[0] * s[0] + v[1] * s[1] + v[2] * s[2];
  const sep = Math.acos(dot / Math.hypot(...v) / Math.hypot(...s)) * 180 / Math.PI;
  const dl = wrap180((Math.atan2(v[1], v[0]) - Math.atan2(s[1], s[0])) * 180 / Math.PI);
  return { sep, dl };
}
const PLANET_URL = {
  Mercury: "/mercury-simulator/", Venus: "/venus-simulator/", Mars: "/mars-and-moons-simulator/",
  Jupiter: "/jupiter-and-moons-simulator/", Saturn: "/saturn-and-moons-simulator/", Uranus: "/uranus-and-moons-simulator/",
};
function planetEvents(from, to) {
  const out = [], step = 6 * H;
  for (const idx of [PLANET.MARS, PLANET.JUPITER, PLANET.SATURN, PLANET.URANUS]) {
    for (let t = from; t < to; t += step) {
      const a = elongation(idx, t - step).dl, b = elongation(idx, t).dl;
      if (Math.abs(a) > 90 && Math.abs(b) > 90 && a * b < 0) {
        const n = planetName(idx);
        out.push({ id: `${n.toLowerCase()}-opposition`, kind: "planet", start: t - 12 * H, peak: t, end: t + 2 * D, url: PLANET_URL[n], approx: 1,
          title: `${n} at its brightest`,
          text: `${n} is opposite the Sun, so it is up all night and close to its nearest for the year.` +
            (n === "Uranus" ? " You will need binoculars." : "") });
      }
    }
  }
  for (const idx of [PLANET.MERCURY, PLANET.VENUS]) {
    for (let t = from; t < to; t += step) {
      const a = elongation(idx, t - step).sep, b = elongation(idx, t), c = elongation(idx, t + step).sep;
      if (b.sep > a && b.sep >= c && b.sep > 15) {
        const n = planetName(idx), eve = b.dl > 0;
        out.push({ id: `${n.toLowerCase()}-elongation`, kind: "planet", start: t - 12 * H, peak: t, end: t + 2 * D, url: PLANET_URL[n], approx: 1,
          title: `${n} farthest from the Sun in the ${eve ? "evening" : "morning"} sky`,
          text: `Look ${n === "Mercury" ? "low " : ""}in the ${eve ? "west after the Sun has fully set" : "east before sunrise, and stop before the Sun comes up"}. ${n} is ${Math.round(b.sep)}° from the Sun, its widest gap this time round.` });
      }
    }
  }
  return out;
}

/* ---- the moon, eclipses and tides ---------------------------------------- */
const ECL = { total: "Total lunar eclipse", partial: "Partial lunar eclipse", penumbral: "Penumbral lunar eclipse" };
function moonEvents(from, to) {
  const out = [], eclipses = eclipsesBetween(from, to);
  for (let y = new Date(from).getUTCFullYear(); y <= new Date(to).getUTCFullYear(); y++) {
    const year = fullMoons(y), nearest = year.reduce((a, b) => (b.dist < a.dist ? b : a));
    for (const f of year) {
      if (f.t < from || f.t >= to) continue;
      const sup = f.supermoon;
      out.push({ id: `full-moon-${iso(f.t)}`, kind: "moon", start: f.t - 12 * H, peak: f.t, end: f.t + 12 * H,
        url: sup ? "/moon/supermoons/" : "/moon/full-moon-calendar/",
        title: `Full ${f.name}${f === nearest ? `, the closest of ${y}` : sup ? ", a supermoon" : ""}`,
        text: sup ? `The Moon is ${Math.round(f.dist).toLocaleString("en-US")} km away, close enough to be called a supermoon.`
          : "It rises around sunset and stays up all night." });
    }
  }
  for (const e of eclipses) {
    out.push({ id: `lunar-eclipse-${iso(e.maxMs)}`, kind: "eclipse", start: e.penumbralBeginMs, peak: e.maxMs, end: e.penumbralEndMs, url: "/moon/eclipses/",
      title: ECL[e.kind] || "Lunar eclipse",
      text: "Safe to watch with bare eyes, from anywhere the Moon is up." + (e.kind === "penumbral" ? " A penumbral eclipse is only a faint shading." : "") });
  }
  for (const p of phasesBetween(from - 4 * D, to)) {
    if (p.kind % 2 || moonDistance(p.t) > SUPERMOON_KM) continue;
    out.push({ id: `high-tide-${iso(p.t)}`, kind: "tide", start: p.t - D, peak: p.t + D, end: p.t + 4 * D, url: "/tides/", span: 1,
      title: "Extra-high tides",
      text: `A ${p.kind ? "full" : "new"} Moon near its closest point pulls the high tides higher and the low tides lower. This is astronomy only; storms and wind can add more.` });
  }
  return out;
}
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

/* ---- everything ---------------------------------------------------------- */
let memo;
/** Sorted events still ending after `from`, up to `days` ahead. */
export function skyEvents(from = Date.now(), days = 120) {
  if (memo && memo.from === from && memo.days === days) return memo.list;
  const to = from + days * D, back = from - 5 * D, out = [];
  for (let y = new Date(back).getUTCFullYear(); y <= new Date(to).getUTCFullYear(); y++) {
    for (const [name, lon, rate, month, url] of SHOWERS) {
      const t = showerPeak(y, month, lon), lit = moonIllum(t).fraction;
      out.push({ id: `${name.toLowerCase().replace(/ /g, "-")}s-${y}`, kind: "meteor", start: t - 12 * H, peak: t, end: t + 18 * H, approx: 1,
        url: url || "/news/#sky", title: `${name} meteor shower peaks`,
        text: `Up to ${rate} meteors an hour at best, under a dark sky. ` +
          (lit > 0.6 ? "A bright Moon will hide the faint ones this time." : lit < 0.3 ? "The Moon is thin, so the sky will be dark." : "Some moonlight, but not too much.") });
    }
  }
  out.push(...moonEvents(back, to), ...planetEvents(back, to));
  const ev = json("events.json");
  for (const e of (Array.isArray(ev) ? ev : ev.events)) {
    for (const s of e.instants || []) {
      const t = Date.parse(s);
      out.push({ id: `${e.category || "season"}-${iso(t)}`, kind: "season", start: t - 12 * H, peak: t, end: t + 12 * H, url: "/earth-tilt-sun-seasons/",
        title: { 2: "March equinox", 5: "June solstice", 8: "September equinox", 11: "December solstice" }[new Date(t).getUTCMonth()],
        text: new Date(t).getUTCMonth() % 6 === 2 ? "Day and night are nearly the same length all over the world." : "The longest day in one half of the world and the shortest in the other." });
    }
  }
  out.push({ id: "solar-eclipse-2027-08-02", kind: "eclipse", start: Date.UTC(2027, 7, 2, 7, 30), peak: Date.UTC(2027, 7, 2, 10, 7), end: Date.UTC(2027, 7, 2, 12, 45),
    url: "/astronomy-countdowns/solar-eclipse/", title: "Total solar eclipse",
    text: "Total along a track over southern Spain, North Africa and the Middle East. Never look at the Sun without proper eclipse glasses." });
  for (const e of json("sky-events.json").events) {
    for (const k of ["id", "kind", "title", "text", "start", "peak", "end", "url", "source", "checked"])
      if (!e[k]) throw new Error(`sky-events.json: "${e.id || "?"}" has no ${k}`);
    const [s, p, n] = [e.start, e.peak, e.end].map(Date.parse);
    if (!(s <= p && p <= n)) throw new Error(`sky-events.json: "${e.id}" needs start <= peak <= end`);
    if (!e.url.startsWith("/")) throw new Error(`sky-events.json: "${e.id}" url must be a page on this site`);
    out.push({ ...e, start: s, peak: p, end: n });
  }
  const list = out.filter((e) => e.end > from && e.start < to).sort((a, b) => (a.span ? a.start : a.peak) - (b.span ? b.start : b.peak));
  memo = { from, days, list };
  return list;
}

/* ---- the banner ----------------------------------------------------------
 * ONE SOURCE, TWO RUNTIMES: SKY_WHEN decides which events lead and how the day
 * is worded, here at build time and again in the browser. A page baked at 4 a.m.
 * and read at midnight therefore still says "Today" about the right day, in the
 * reader's own time zone, and drops an event the moment it is over. */
const SKY_WHEN = `
function skDay(ms,tz){var o={year:"numeric",month:"numeric",day:"numeric"};if(tz)o.timeZone=tz;
  var p=new Intl.DateTimeFormat("en-US",o).format(new Date(ms)).split("/");return Date.UTC(+p[2],p[0]-1,+p[1])/864e5;}
function skDate(ms,tz){var o={month:"short",day:"numeric"};if(tz)o.timeZone=tz;return new Intl.DateTimeFormat("en-US",o).format(new Date(ms));}
function skWhen(e,now,tz){
  if(e.x){if(now>=e.s)return "Now to "+skDate(e.e,tz);return skDate(e.s,tz)+" to "+skDate(e.e,tz);}
  var n=skDay(e.p,tz)-skDay(now,tz);
  return (n<0?"Just past":n===0?"Today":n===1?"Tomorrow":"In "+n+" days")+", "+(e.a?"around ":"")+skDate(e.p,tz);}
function skPick(L,now){return L.filter(function(e){return e.e>now;}).slice(0,2);}
`;
const W = new Function(`${SKY_WHEN}return {skWhen:skWhen,skPick:skPick};`)();
const TZ = "America/New_York";
const slim = (e) => ({ t: e.title, u: e.url, s: Math.round(e.start), p: Math.round(e.peak), e: Math.round(e.end), ...(e.span ? { x: 1 } : {}), ...(e.approx ? { a: 1 } : {}) });
const item = (e, now) => `<a class="skybar-i" href="${esc(e.u)}"><b>${esc(W.skWhen(e, now, TZ))}</b> <span>${esc(e.t)}</span></a>`;

export const SKYBAR_RE = /<!--sky-->[\s\S]*?<!--\/sky-->\s*/g;
/** The line above the logo. Eight events ride along so a page left undeployed
 *  for weeks still has something true to say. */
export function skyBanner(now = Date.now()) {
  const list = skyEvents(now).slice(0, 8).map(slim);
  if (!list.length) return "";
  return `<!--sky--><nav class="skybar" id="skybar" aria-label="Coming up in the sky"><span class="skybar-k">In the sky</span>` +
    `<span class="skybar-l">${W.skPick(list, now).map((e) => item(e, now)).join("")}</span><a class="skybar-all" href="/news/#sky">All dates</a></nav>` +
    `<script>(function(){var B=document.getElementById("skybar"),L=${JSON.stringify(list).replace(/</g, "\\u003c")};if(!B)return;${SKY_WHEN.replace(/\n\s*/g, "")}` +
    `function go(){var n=Date.now(),P=skPick(L,n),H=B.querySelector(".skybar-l");if(!P.length){B.hidden=true;return;}H.textContent="";` +
    `P.forEach(function(e){var a=document.createElement("a"),b=document.createElement("b"),s=document.createElement("span");a.className="skybar-i";a.href=e.u;b.textContent=skWhen(e,n);s.textContent=e.t;a.appendChild(b);a.appendChild(document.createTextNode(" "));a.appendChild(s);H.appendChild(a);});}` +
    `try{go();setInterval(go,6e5);}catch(x){}})();</script><!--/sky-->\n`;
}

/** The full list, for /news/#sky. Dates are baked in US Eastern and rewritten
 *  in the reader's zone; an event that has ended removes itself. */
export function skyList(now = Date.now(), n = 12) {
  const fmt = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: TZ });
  return `<ul class="sky-list" id="sky-list">
${skyEvents(now).slice(0, n).map((e) => `      <li data-e="${Math.round(e.end)}"><time datetime="${new Date(e.peak).toISOString().slice(0, 16)}Z" data-s="${Math.round(e.span ? e.start : e.peak)}"${e.span ? ` data-n="${Math.round(e.end)}"` : ""}>${esc(fmt.format(e.span ? e.start : e.peak))}${e.span ? ` to ${esc(fmt.format(e.end))}` : ""}</time><span>${e.url.startsWith("/news/") ? `<b>${esc(e.title)}</b>` : `<a href="${esc(e.url)}"><b>${esc(e.title)}</b></a>`} ${esc(e.text)}</span></li>`).join("\n")}
    </ul>
    <script>(function(){try{var F=new Intl.DateTimeFormat("en-US",{weekday:"short",month:"short",day:"numeric"}),n=Date.now();
      [].forEach.call(document.querySelectorAll("#sky-list li"),function(li){if(+li.getAttribute("data-e")<n){li.parentNode.removeChild(li);return;}
        var t=li.querySelector("time"),z=t.getAttribute("data-n");t.textContent=F.format(+t.getAttribute("data-s"))+(z?" to "+F.format(+z):"");});}catch(x){}})();</script>`;
}
