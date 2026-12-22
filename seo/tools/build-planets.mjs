#!/usr/bin/env node
/* build-planets.mjs — /planets/, the page that sends people to the others.
 *
 * WHY THIS PAGE EXISTS. There are eleven pages about individual worlds on this
 * site and, until now, no page whose subject was "the planets". The only way
 * in was the simulator hub — a tool — and a reader who wanted to know what
 * Uranus is like had to work out that the way to find out was to open a piece
 * of software and press a zoom button. This is the other door: a picture and
 * two paragraphs for each world, in orbital order, every one of them a link
 * to its own page.
 *
 * IT IS A ROUTE, NOT A DESTINATION. Nothing here repeats what a planet page
 * says at length — no moon tables, no open questions, no launch windows. Each
 * card carries the four figures that place a world (how far out, how long its
 * year and day, how many moons), all of them DERIVED, and prose that exists
 * nowhere else on the site, so it is a page in its own right rather than a
 * table of contents that competes with its own children for the same queries.
 *
 * THE BELT IS IN ITS PLACE. Between Mars and Jupiter, in the sequence, with a
 * card the same shape as a planet's — because that is where it is and that is
 * the fact about it worth teaching. Pluto is at the end, labelled a dwarf
 * planet in the card's own kicker rather than quietly listed as a ninth
 * planet or quietly dropped: both of those are ways of not answering the
 * question people actually arrive with.
 *
 * THE PICTURES ARE THE SITE'S OWN. Each planet is globe.mjs's drawing of it —
 * real features at real coordinates, the real oblateness, and for a ringed
 * planet the ring opening solved for today — baked into the page as inline
 * SVG. No image files, nothing to fetch, and nothing that can go stale.
 *
 *   node seo/tools/build-planets.mjs   (after build-solar, before build-sitemap)
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { esc, GA_SNIPPET, brand, faqLd, breadcrumbLD, learningLd } from "./lib.mjs";
import { PLANETS_JS, SOLAR_JS, planetName, planetPeriodDays, PL_AU } from "./planets.mjs";
import { SMALL_JS, beltEdges } from "./smallbodies.mjs";
import { GLOBE_JS, globeSvg, globeRadius, ringAspect } from "./globe.mjs";
import { PLANETS_PATH, SOLAR_HUB, LAUNCH_PATH, planetPath, solarCrumbs, CRUMB_ROOT, bodyStats, lightTime } from "./solar-pages.mjs";
import { NEW_WORLD, COMETS_PATH } from "./orbit-stories.mjs";
import { hubQuestionsCard } from "./concepts.mjs";
/* every distance here is emitted metric and converted in the browser for a
   reader whose units are imperial — see units.mjs */
import { kmSig, temps } from "./units.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const SITE = JSON.parse(readFileSync(join(root, "seo/_data/site.json"), "utf8")).origin;
const FACTS = JSON.parse(readFileSync(join(root, "seo/_data/solar-facts.json"), "utf8"));
const NOW = new Date();

const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

/* THE BELT'S PICTURE IS THE SIMULATOR'S OWN, run here. Same one-source-two-
   runtimes trick build-solar uses for its baked figures: this IS solSvg, not a
   Node reimplementation of it, so the card cannot draw a belt in a different
   place from the page it links to. Only the two modules that view needs are
   instantiated — there are no moons and no transfers in it. */
const SSR = new Function(`${PLANETS_JS}\n${SMALL_JS}\n${SOLAR_JS}\nreturn { solSvg: solSvg, solFarPos: solFarPos, SOL_FAR: SOL_FAR };`)();
const beltFigure = () => SSR.solSvg(+NOW, "belt", { tilt: 52, tiltExag: 7, belt: 1 });

/* ---------------------------------------------------------------------------
 * One card.
 *
 * The kicker above each name says what KIND of thing it is and where it sits,
 * because that is the question the sequence is answering. It is computed from
 * the body's own position in the list, so inserting anything moves every
 * number after it rather than leaving a hand-typed "fifth" behind.
 * ------------------------------------------------------------------------- */
const ordinals = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

const statRows = (idx) => {
  const s = bodyStats(idx, NOW), day = Math.abs(s.dayHours);
  return [
    ["Distance from the Sun", `${num(s.axisAU, 2)} AU. Light takes ${lightTime(s.axisAU)}`],
    ["Width", `${kmSig(s.dia)} — ${num(s.diaEarth, 2)}× Earth`],
    ["Its year", s.yearYears < 2 ? `${num(s.yearDays, 0)} Earth days` : `${num(s.yearYears, 1)} Earth years`],
    ["Its day (one full turn)", `${day > 48 ? `${num(day / 24, 1)} Earth days` : `${num(day, 1)} hours`}${s.retrogradeSpin ? " — backwards" : ""}`],
    ["Moons", s.moons === 0 ? "None" : num(s.moons)],
  ];
};

/* WHAT THE RINGS ARE DOING TODAY, in a sentence, for the two planets that have
   them. The angle is the sub-Earth latitude on the ring plane, which is what
   the drawing beside it opens the rings by — so the caption cannot describe a
   picture other than the one on the page. Three bands because the same number
   means three different pictures: a line, a part-open ellipse, and a bullseye. */
const ringNote = (name, asp) => {
  const b = Math.abs(asp.B), side = asp.B < 0 ? "below" : "above";
  const what = b < 12
    ? "so we see them almost edge-on, as a thin line"
    : b > 55
      ? "so we see them almost from straight above, as a circle"
      : "so we see them partly open, as an oval";
  return `The rings are drawn the way they look from Earth today. We are ${num(b, 1)}° ${side} them, ${what}. The view changes slowly from year to year.`;
};

const planetCard = (b, place) => {
  const idx = b.idx, url = planetPath(b.slug, idx);
  const dwarf = b.slug === "pluto";
  const asp = ringAspect(planetName(idx), NOW);
  const art = globeSvg(planetName(idx), +NOW, 200, 200, globeRadius(planetName(idx), 190), 24, 0.9);
  return `  <div class="card sol-plan" id="${esc(b.slug)}">
    <div class="sol-planrow">
      <div class="sol-planart">
        ${""/* the picture is NOT an anchor: the H2 beside it and the chip
             below already link this URL, and a third tab stop per card was
             two-thirds noise for a keyboard or screen-reader user */}<svg viewBox="0 0 400 400" width="100%" role="img" aria-label="${esc(b.name)} as a globe, drawn from its real features"><title>${esc(b.name)}</title><rect width="400" height="400" rx="16" fill="#080d1a"/>${art}</svg>
      </div>
      <div class="sol-planbody">
        <p class="sol-plankind">${dwarf ? "Dwarf planet" : "Planet"} · ${dwarf ? "beyond Neptune" : `${ordinals[place]} from the Sun`}</p>
        <h2><a href="${url}">${esc(b.name)}</a></h2>
        <p class="sub">${esc(b.tagline)}</p>
${/* escaped first, THEN the temperature figures wrapped: the escape has to
     happen before any markup goes in */""
  }${b.overview.map((p) => `        <p>${temps(esc(p))}</p>`).join("\n")}
${asp ? `        <p class="hint">${ringNote(b.name, asp)}</p>` : ""}
        <div class="wc-facts sol-planfacts">
${/* the VALUE is not escaped: these strings are built here and some carry a
     units.mjs span, which escaping would print as markup */""
  }${statRows(idx).map(([k, v]) => `          <div class="wc-frow"><span>${esc(k)}</span><b>${v}</b></div>`).join("\n")}
        </div>
        <p class="sol-planmore"><a class="chip chip-alt" href="${url}">More about ${esc(b.name)} →</a></p>
      </div>
    </div>
  </div>
`;
};

/* The belt takes the same shape as a planet card — same picture box, same
   kicker, same onward link — because it sits in the same sequence and a
   different-looking card would read as an aside rather than as a place. Its
   figures are the ones a belt HAS: where it starts and stops, and what it
   weighs against the moon. */
const beltCard = (b) => {
  const [inner, outer] = beltEdges();
  const url = `${SOLAR_HUB}${b.slug}/`;
  const jYear = planetPeriodDays(4) / 365.256;
  return `  <div class="card sol-plan" id="${esc(b.slug)}">
    <div class="sol-planrow">
      <div class="sol-planart">
        <span class="sol-planbelt">${beltFigure()}</span>
      </div>
      <div class="sol-planbody">
        <p class="sol-plankind">Not a planet · between Mars and Jupiter</p>
        <h2><a href="${url}">The asteroid belt</a></h2>
        <p class="sub">${esc(b.tagline)}</p>
${/* escaped first, THEN the temperature figures wrapped: the escape has to
     happen before any markup goes in */""
  }${b.overview.map((p) => `        <p>${temps(esc(p))}</p>`).join("\n")}
        <div class="wc-facts sol-planfacts">
          <div class="wc-frow"><span>Where it runs</span><b>${inner.toFixed(2)} to ${outer.toFixed(2)} AU</b></div>
          <div class="wc-frow"><span>Sunlight reaches it in</span><b>${lightTime((inner + outer) / 2)}</b></div>
          <div class="wc-frow"><span>What shapes it</span><b>Jupiter, every ${num(jYear, 1)} years round</b></div>
          <div class="wc-frow"><span>Largest object</span><b>Ceres, ${kmSig(940, 2)} across — a dwarf planet</b></div>
          <div class="wc-frow"><span>All of it together</span><b>About 3% of the mass of the Moon</b></div>
        </div>
        <p class="sol-planmore"><a class="chip chip-alt" href="${url}">More about the belt →</a></p>
      </div>
    </div>
  </div>
`;
};

/* Last, after Pluto: a world nobody has measured yet. The kicker says candidate,
   not dwarf planet, and the picture is its path in the simulator (solSvg again)
   because no telescope has seen more than a dot. */
const newWorldCard = () => {
  const [t0, q, e] = NEW_WORLD.passes[0], t1 = NEW_WORLD.passes[1][0], years = (t1 - t0) / 31557600000;
  const now = SSR.solFarPos(SSR.SOL_FAR[0], +NOW), url = NEW_WORLD.path;
  return `  <div class="card sol-plan" id="${esc(NEW_WORLD.slug)}">
    <div class="sol-planrow">
      <div class="sol-planart">
        <span class="sol-planbelt">${SSR.solSvg(+NOW, "pluto", { tilt: 52 }).replace(/<text[^>]*>[^<]*are all inside this ring<\/text>/, "").replace(/(id="|url\(#)([op]g\d)/g, "$1nw-$2")}</span>
      </div>
      <div class="sol-planbody">
        <p class="sol-plankind">Dwarf planet candidate · beyond Neptune</p>
        <h2><a href="${url}">${esc(NEW_WORLD.name)}</a></h2>
        <p class="sub">A large, icy world announced in October 2026.</p>
        <p>It may be a dwarf planet, like Pluto. Nobody has measured it well enough to be sure, so astronomers call it a <strong>candidate</strong>. It is smaller than our Moon, and it does not have a real name yet.</p>
        <p>The dashed line in the picture is its path. Even the biggest telescopes see it only as a dot, so there is no picture of its surface.</p>
        <div class="wc-facts sol-planfacts">
          <div class="wc-frow"><span>Distance from the Sun now</span><b>${num(now.r, 1)} AU. Light takes ${lightTime(now.r)}</b></div>
          <div class="wc-frow"><span>Closest and farthest</span><b>${num(q, 0)} AU and ${num(q * (1 + e) / (1 - e), 0)} AU</b></div>
          <div class="wc-frow"><span>Its year</span><b>About ${num(years, 0)} Earth years</b></div>
          <div class="wc-frow"><span>Width</span><b>Not measured yet</b></div>
          <div class="wc-frow"><span>Moons</span><b>None found so far</b></div>
        </div>
        <p class="sol-planmore"><a class="chip chip-alt" href="${url}">More about ${esc(NEW_WORLD.name)} →</a></p>
      </div>
    </div>
  </div>
`;
};

/* ---------------------------------------------------------------------------
 * The page
 * ------------------------------------------------------------------------- */
/* THE SIMULATOR LINK RIDES AT THE TOP, above the cards. A reader who came for
   "what are the planets" is served by the cards; a reader who came to watch
   them move should not have to scroll past ten of them to find the tool. */
/* the same order the cards are in */
const JUMP = FACTS.bodies.flatMap((b) => b.slug === "mars" ? [b, { slug: "asteroid-belt" }] : [b]);
const openCard = () => `  <div class="card sol-planlead">
    <p>Start at the Sun and travel outward. The asteroid belt comes after Mars, and Pluto, a dwarf planet, comes after Neptune. Last is a new world that may be a dwarf planet too. Choose a world to jump to it.</p>
    <nav class="sol-planjump" aria-label="Jump to a world">
${JUMP.map((b) => `      <a class="chip" href="#${esc(b.slug)}">${b.slug === "asteroid-belt" ? "Asteroid belt" : esc(b.name)}</a>`).join("\n")}
      <a class="chip" href="#${esc(NEW_WORLD.slug)}">${esc(NEW_WORLD.name)}</a>
    </nav>
    <p class="sol-planjump">
      <a class="chip chip-alt" href="${SOLAR_HUB}">Open the solar system simulator →</a>
      <a class="chip" href="${SOLAR_HUB}inner-planets/">The inner planets</a>
      <a class="chip" href="${SOLAR_HUB}outer-planets/">The outer planets</a>
      <a class="chip" href="${LAUNCH_PATH}">Launch windows</a>
    </p>
  </div>
`;

const scaleCard = () => {
  const nep = bodyStats(7).axisAU, mer = bodyStats(0).axisAU;
  return `  <div class="card">
    <h2>What this page can’t show you</h2>
    <p><strong>Distance.</strong> On this page the planets look evenly spaced. In space they are not. Neptune is <strong>${num(nep / mer, 0)} times</strong> as far from the Sun as Mercury. The <a href="${SOLAR_HUB}">solar system simulator</a> shows the real spacing.</p>
    <p><strong>Size.</strong> The pictures are all the same size, but the planets are not. Jupiter is ${num(bodyStats(4).diaEarth, 1)} times as wide as Earth. Mercury is only ${num(bodyStats(0).diaEarth, 2)} times as wide.</p>
    <p><strong>AU</strong> means astronomical unit. It is the distance from Earth to the Sun, about ${kmSig(PL_AU, 3)}.</p>
    <p><strong>Day.</strong> “One full turn” is how long a planet takes to spin once. The time from one sunrise to the next can be different, because the planet is also moving around the Sun. Mercury spins once in 59 Earth days, but sunrise to sunrise takes 176.</p>
  </div>
`;
};

const elsewhereCard = () => `  <div class="card">
    <h2>Other things out there</h2>
    <p><strong>Comets.</strong> <a href="${COMETS_PATH}">Comets</a> visit from far beyond the planets and grow tails near the Sun. Follow <a href="${COMETS_PATH}halley/">Halley’s Comet</a> and see how old you will be when it returns. Want to go exploring yourself? <a href="${LAUNCH_PATH}">Launch a spacecraft</a> to Mars, Jupiter or Saturn.</p>
    <p class="hint">Closer to home: <a href="/sun-moon-earth-movement-simulator/">the sun and moon from your own town</a> · <a href="/earth-and-moon-simulator/">Earth and the Moon to scale</a> · <a href="/moon/">tonight's moon phase</a> · <a href="/sun/">sunrise and sunset by city</a> · <a href="/classroom/">the classroom guide</a></p>
  </div>
`;

const FAQ = [
  ["How many planets are there?", "Eight: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune."],
  ["Is Pluto a planet?", "Pluto is a dwarf planet. It was called the ninth planet until 2006, when astronomers agreed on a rule. A planet must orbit the Sun, be round, and have cleared other objects out of its path. Pluto shares its path with many other icy objects, so it does not pass the last test."],
  ["What is between Mars and Jupiter?", "The asteroid belt, a wide ring of rock and metal. Jupiter's gravity kept stirring it, so it never joined up to make a planet. All of it together has only about 3% of the Moon's mass."],
  ["Which planet is closest to Earth?", "Venus comes the closest. But Venus also spends a lot of time on the far side of the Sun. Mercury never goes far from the Sun, so if you average over many years, Mercury is the nearest."],
  ["Can I see planets without a telescope?", "Yes. You can see Mercury, Venus, Mars, Jupiter and Saturn with just your eyes when they are in the night sky. Uranus is very hard to spot, and Neptune needs binoculars or a telescope. Never look for a planet close to the Sun."],
];

function build() {
  /* the family's own root, not a second copy of it */
  const trail = CRUMB_ROOT;
  const bodies = FACTS.bodies;
  const belt = FACTS.extras.find((x) => x.slug === "asteroid-belt");
  /* the belt goes after Mars, which is where it is. Its place in the sequence
     is found from the orbits rather than from a hard-coded index. */
  let cards = "";
  bodies.forEach((b, i) => {
    cards += planetCard(b, i);
    if (b.slug === "mars") cards += beltCard(belt);
  });
  cards += newWorldCard();

  const title = "The Planets in Order — Pictures and Facts";
  const desc = "Meet the eight planets in order from the Sun, plus the asteroid belt and Pluto. See a picture and simple facts for each one, then explore it up close.";
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${PLANETS_PATH}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<link rel="stylesheet" href="/assets/css/style.css">
<script type="application/ld+json">${breadcrumbLD(SITE, trail)}</script>
${learningLd({ name: "The planets of the solar system", url: `${SITE}${PLANETS_PATH}`, description: desc })}
${faqLd(FAQ)}
${GA_SNIPPET}
</head>
<body>
<div class="wrap wrap-wide">
  ${brand({ crumb: { slug: "planets", url: PLANETS_PATH } })}
  <h1>The Planets</h1>
${solarCrumbs(trail)}  <p class="sub">Compare the eight planets and Pluto. Explore their sizes, surfaces, moons and orbits, then choose a world to open its simulation.</p>

${openCard()}${cards}${scaleCard()}${hubQuestionsCard(PLANETS_PATH)}${elsewhereCard()}  <div class="card tool-about">
    <h2>Questions people ask about the planets</h2>
    ${FAQ.map(([q, a]) => `<p><strong>${esc(q)}</strong> ${esc(a)}</p>`).join("\n    ")}
  </div>
  <p class="footer"><a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p>
</div>
</body>
</html>
`;
  mkdirSync(join(root, PLANETS_PATH.slice(1, -1)), { recursive: true });
  writeFileSync(join(root, PLANETS_PATH.slice(1) + "index.html"), html);
  console.log(`Generated ${PLANETS_PATH} — ${bodies.length} worlds + the belt, `
    + `${num(bodyStats(7).axisAU / bodyStats(0).axisAU, 0)}x from Mercury's orbit to Neptune's.`);
}

build();
