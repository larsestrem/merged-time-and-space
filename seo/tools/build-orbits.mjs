#!/usr/bin/env node
/* A page for each comet, and one for the dwarf planet candidate 2026 ED138.
 * Words and sources: seo/_data/orbit-stories.json. The tool: orbit-lab.mjs. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { brand, breadcrumbLD, esc, faqLd, GA_SNIPPET, learningLd } from "./lib.mjs";
import { kmPerS, kmSig, temps } from "./units.mjs";
import { ORBIT_LAB_JS, orbitDate, orbitLab } from "./orbit-lab.mjs";
import { COMET_STORIES, COMETS_PATH, NEW_WORLD, nextPass, ORBIT_STORIES } from "./orbit-stories.mjs";
import { CRUMB_ROOT, SOLAR_HUB } from "./solar-pages.mjs";
import { PL_DIA } from "./planets.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SITE = JSON.parse(readFileSync(join(root, "seo/_data/site.json"), "utf8")).origin;
const NOW = Date.now();
const paras = (s) => s.split("\n\n").map((x) => `    <p>${temps(esc(x))}</p>`).join("\n");
const card = (h, body, cls = "") => `  <div class="card${cls}">\n    <h2>${esc(h)}</h2>\n${body}\n  </div>\n`;
const list = (a, tag = "ul") => `    <${tag}>\n${a.map((x) => `      <li>${temps(esc(x))}</li>`).join("\n")}\n    </${tag}>`;

/* only what the browser needs */
const forBrowser = (o) => ({
  short: o.short, passes: o.passes, last: o.last, open: o.open, round: o.round, pluto: o.pluto, tail: o.notail ? 0 : 1,
  span: o.span.map((d) => Date.parse(d)), step: o.step, dotText: o.dot, near: o.near, nearDays: o.nearDays, nearStep: 10,
  yaw: o.yaw, tilt: o.tilt,
});
const year = (ms) => new Date(ms).getUTCFullYear();

/* a return inside a lifetime or so is worth working out for yourself */
function ageCard(o) {
  const ys = o.passes.map((p) => year(p[0]));
  if (o.path === NEW_WORLD.path || ys.length < 2) return "";
  const next = nextPass(o, NOW);
  return card(`How old will you be when it comes back?`,
    `    <p>It is next closest to the Sun on <strong>${orbitDate(next)}</strong>. Type the year you were born. It stays on your screen and is not saved or sent.</p>
    <label>Year you were born <input type="number" id="ob-born" inputmode="numeric" min="1900" max="${year(NOW)}" data-passes='${JSON.stringify(ys.map((y) => [y]))}' disabled></label>
    <ul id="ob-ages" aria-live="polite"></ul>`, " ob-age");
}

/* sizes: the four measured worlds, and the range this one could be. 612 and 968 km
   are the discovery paper's likely sizes (it would be 1,530 km if very dark). */
const ED_SMALL = 612, ED_LARGE = 968;
function sizeCard() {
  const rows = [["Our Moon", PL_DIA.Moon, "#d8dee9"], ["Pluto", PL_DIA.Pluto, "#c9b7a8"], ["Charon", 1212, "#a9a39c"], ["2026 ED138", ED_LARGE, "#e2a08a"], ["Ceres", 940, "#94a3b8"]];
  const k = 0.062; let x = 14, out = "";
  for (const [n, d, c] of rows) {
    const r = d * k / 2, w = Math.max(r * 2, n === "2026 ED138" ? 168 : 90), cx = x + w / 2, cy = 236 - r;
    out += n === "2026 ED138"
      ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}" fill-opacity=".35" stroke="${c}" stroke-width="2" stroke-dasharray="4 4"/><circle cx="${cx}" cy="${236 - ED_SMALL * k / 2}" r="${ED_SMALL * k / 2}" fill="${c}"/>`
      : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/>`;
    out += `<text x="${cx}" y="266" text-anchor="middle" fill="currentColor">${n}</text>`;
    x += w + 16;
  }
  return card("How big is it?", `    <p>Nobody has measured it yet. The team that found it thinks it is most likely between ${kmSig(ED_SMALL, 3)} and ${kmSig(ED_LARGE, 3)} wide. If its surface is very dark, it could be as wide as ${kmSig(1530, 3)}.</p>
    <svg class="ob-sizes" viewBox="0 0 ${Math.ceil(x)} 278" role="img" aria-label="Five worlds side by side at the same scale: our Moon, Pluto, Pluto's moon Charon, 2026 ED138 and Ceres. 2026 ED138 is drawn at its smallest and largest likely sizes.">${out}</svg>
    <p class="hint">All drawn to the same scale. For 2026 ED138, the solid circle is the smaller likely size and the dashed circle is the larger one. Charon is Pluto’s biggest moon. Ceres is the dwarf planet in the asteroid belt.</p>`);
}

const chips = (items) => `    <div class="chips">${items.map(([u, t]) => `<a class="chip chip-wrap" href="${u}">${esc(t)}</a>`).join("")}</div>`;
function onward(o) {
  const own = o.link ? [o.link] : [];
  if (!o.comet) return card("Explore related topics", chips([["/pluto-and-moons-simulator/", "Pluto and its moons"], ["/planets/", "The planets in order"], [SOLAR_HUB, "The whole solar system"],
    [`${COMETS_PATH}halley/`, "Halley’s Comet"], ["/concepts/how-does-an-orbit-work/", "How does an orbit work?"], ["/news/", "More science news"]]));
  return card("Follow another comet", chips([...own, ...COMET_STORIES.filter((c) => c !== o).map((c) => [c.path, c.name]), [COMETS_PATH, "All the comets together"], ["/concepts/how-does-an-orbit-work/", "How does an orbit work?"]]));
}
const tailCard = () => card("Why does the tail point away from the Sun?", `    <p>A comet is a ball of ice and dust. Near the Sun it warms up, and gas and dust stream off. Sunlight and the solar wind, a flow of tiny particles from the Sun, push them away. So on the way back out, a comet travels tail first.</p>
    <p>In the picture, the blue line is the gas tail and the pale one is the dust tail. The real tails grow and fade. Far from the Sun, there is no tail at all.</p>`);

function page(o) {
  const b = forBrowser(o);
  const jumps = o.jumps.map(([label, to]) => typeof to === "number" && o.near ? { label, pass: to } : { label, ms: typeof to === "number" ? o.passes[to][0] : Date.parse(to) });
  const trail = [...CRUMB_ROOT, ...(o.comet ? [{ name: "Comets", url: COMETS_PATH }] : []), { name: o.name, url: o.path }];
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
<link rel="canonical" href="${SITE}${o.path}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:type" content="website">
<link rel="stylesheet" href="/assets/css/style.css">
<script type="application/ld+json">${breadcrumbLD(SITE, trail)}</script>
${learningLd({ name: o.name, url: SITE + o.path, description: o.desc })}
${faqLd([...(o.unknown || []), ...o.qa])}
${GA_SNIPPET}
</head>
<body>
<div class="wrap wrap-wide">
  ${brand({ crumb: { slug: o.slug, url: o.path } })}
  <h1>${esc(o.comet ? o.name : `Meet ${o.name}`)}</h1>
  <p class="sub">${esc(o.intro)}</p>
${orbitLab(b, { now: NOW, jumps, esc, kmPerS })}${card("Try it", list(o.tryit, "ol"))}${o.comet ? "" : sizeCard()}${o.sections.map(([h, p]) => card(h, paras(p))).join("")}${ageCard(o)}${card("Quick facts", list(o.facts))}${o.unknown ? card("What we don’t know yet", o.unknown.map(([q, a]) => `    <p><strong>${esc(q)}</strong> ${esc(a)}</p>`).join("\n")) : ""}${o.comet ? tailCard() : ""}${card("Questions people ask", o.qa.map(([q, a]) => `    <p><strong>${esc(q)}</strong> ${esc(a)}</p>`).join("\n"))}${onward(o)}${card("Where this comes from", `    <ul>\n${o.sources.map((s) => `      <li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join("\n")}\n    </ul>
    <p class="hint">The path and dates use orbits from NASA’s Jet Propulsion Laboratory, checked in December 2026. Dates far ahead can shift a little as new measurements come in.</p>`)}  <p class="footer"><a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p>
</div>
<script data-ac="shared" data-name="orbit-lab">${ORBIT_LAB_JS}</script>
</body>
</html>
`;
  const out = join(root, o.path.slice(1), "index.html");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
}
ORBIT_STORIES.forEach(page);
console.log(`Generated ${ORBIT_STORIES.length} orbit pages (${COMET_STORIES.length} comets and ${NEW_WORLD.path}).`);
