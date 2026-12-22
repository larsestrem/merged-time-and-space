#!/usr/bin/env node
/* /moon-simulator/ — one URL, selected by a stable ?state=<name> contract. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { appLd, brand, breadcrumbLD, esc, GA_SNIPPET, learningLd } from "./lib.mjs";
import { MOON_LAB_JS, MOON_LAB_PATH, MOON_LAB_STATE_NAMES, MOON_LAB_STATES, moonLabHtml } from "./moon-lab.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const SITE = JSON.parse(readFileSync(join(root, "seo/_data/site.json"), "utf8")).origin;
const title = "Interactive Moon Simulator — Test Phases, Orbits and Eclipses";
const desc = "Choose a Moon question, change one thing and watch the result: phases, tidal locking, libration, moonrise, eclipses, supermoons and blue moons.";
const stateLinks = MOON_LAB_STATE_NAMES.map((state) =>
  `<a class="chip chip-wrap" href="${MOON_LAB_PATH}?state=${state}">${esc(MOON_LAB_STATES[state].question)}</a>`).join("");

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${MOON_LAB_PATH}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<link rel="stylesheet" href="/assets/css/style.css">
<script type="application/ld+json">${breadcrumbLD(SITE, [
  { name: "Time and Space Science", url: "/" },
  { name: "Moon simulator", url: MOON_LAB_PATH },
])}</script>
${appLd({ name: title, url: SITE + MOON_LAB_PATH, description: desc })}
${learningLd({ name: "Moon experiments", url: SITE + MOON_LAB_PATH, description: desc, type: "simulation" })}
${GA_SNIPPET}
</head>
<body>
<div class="wrap">
  ${brand({ crumb: { slug: "moon-simulator", url: MOON_LAB_PATH } })}
  <h1>Test the Moon</h1>
  <p class="sub">Explore Moon phases, eclipses and the way the Moon moves. Choose an experiment, change one setting and watch what happens.</p>
  ${moonLabHtml({ state: "phases", hub: true })}
  <div class="card">
    <h2>All ten experiments</h2>
    <p>Start with the phases, then try the others in any order. Each link opens the simulator at that experiment, so you can share it with a class.</p>
    <div class="chips">${stateLinks}</div>
  </div>
  <div class="card">
    <h2>What is real and what is simplified</h2>
    <p>The Moon’s timing, tilt and distance range are real. Its size and the gaps between things are not to scale, because at true scale the Moon would be too small and far away to see here.</p>
    <p class="hint">For tonight’s real phase, rise time and distance, use <a href="/moon/">the Moon pages</a>. For the three bodies at a real place and instant, use the <a href="/sun-moon-earth-movement-simulator/">Sun, Moon and Earth movement simulator</a>.</p>
  </div>
  <p class="footer"><a href="/questions/">Questions about time, Earth and space</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p>
</div>
<script data-ac="shared" data-name="moon-lab">${MOON_LAB_JS}</script>
</body>
</html>
`;

const out = join(root, MOON_LAB_PATH.slice(1), "index.html");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log("wrote", MOON_LAB_PATH, MOON_LAB_STATE_NAMES.length, "named states");
