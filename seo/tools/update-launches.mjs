#!/usr/bin/env node
/* update-launches.mjs — writes seo/_data/launches.json: upcoming science and
 * crewed launches, from Launch Library 2 (The Space Devs), no key needed.
 *
 *   node seo/tools/update-launches.mjs [--dry-run]
 *
 * NOT part of the build: the build reads the committed file, so a deploy never
 * depends on someone else's server. The weekly sky-updates run calls this.
 *
 * Launch dates move all the time, so `precision` travels with every date and
 * the page prints no more than it allows: "March 2027" stays "March 2027". A
 * launch known only to the year is left out. Nothing is written unless the
 * whole answer arrived and looks sane.
 */
import { readFileSync, writeFileSync } from "node:fs";

const OUT = new URL("../_data/launches.json", import.meta.url);
const TYPES = new Set(["Planetary Science", "Astrophysics", "Heliophysics", "Lunar Exploration", "Robotic Exploration", "Human Exploration"]);
const PRECISION = { Second: "time", Minute: "time", Hour: "time", Day: "day", Month: "month" };
const quarter = /^Quarter \d$/;
const MONTHS_AHEAD = 24;

let url = "https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=100&mode=normal";
const all = [];
let total = 0;
while (url) {
  const r = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw new Error(`Launch Library answered ${r.status}; launches.json left as it was`);
  const d = await r.json();
  total = d.count;
  all.push(...d.results);
  url = d.next;
}
if (all.length < 50 || all.length < total * 0.9) throw new Error(`only ${all.length} of ${total} launches arrived; launches.json left as it was`);

const now = Date.now(), end = now + MONTHS_AHEAD * 30.44 * 864e5;
const launches = all
  .map((l) => ({
    name: l.mission?.name || l.name.split(" | ").pop(),
    rocket: l.rocket?.configuration?.full_name || l.name.split(" | ")[0],
    type: l.mission?.type,
    from: l.pad?.location?.name,
    net: l.net,
    precision: PRECISION[l.net_precision?.name] || (quarter.test(l.net_precision?.name) ? "quarter" : null),
    confirmed: l.status?.abbrev === "Go",
  }))
  .filter((l) => TYPES.has(l.type) && l.precision && Date.parse(l.net) > now && Date.parse(l.net) < end)
  .sort((a, b) => Date.parse(a.net) - Date.parse(b.net));
if (!launches.length) throw new Error("no science launches matched; launches.json left as it was");

const old = (() => { try { return JSON.parse(readFileSync(OUT, "utf8")).launches; } catch { return []; } })();
const was = new Map(old.map((l) => [l.name, l]));
for (const l of launches) {
  const o = was.get(l.name);
  if (!o) console.log(`NEW\t${l.name}\t${l.net} (${l.precision})`);
  else if (o.net !== l.net || o.precision !== l.precision) console.log(`MOVED\t${l.name}\t${o.net} (${o.precision}) -> ${l.net} (${l.precision})`);
  was.delete(l.name);
}
for (const o of was.values()) console.log(`GONE\t${o.name}\twas ${o.net} (launched, or no longer dated to the quarter)`);
if (process.argv.includes("--dry-run")) process.exit(0);
writeFileSync(OUT, JSON.stringify({ source: "Launch Library 2, The Space Devs", sourceUrl: "https://thespacedevs.com/llapi", checked: new Date().toISOString().slice(0, 10), launches }, null, 2) + "\n");
console.log(`Wrote ${launches.length} launches.`);
