#!/usr/bin/env node
/* build-news.mjs — /news/ and /news/page/<n>/: science stories, newest first,
 * fifteen to a page, each a headline, a summary in our words, a picture and a
 * link to the source. Page one also carries "Coming up in the sky", which is
 * where the banner on the main pages points.
 *
 *   node seo/tools/build-news.mjs   (run before build-sitemap and build-inline)
 */
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { esc, GA_SNIPPET, brand, breadcrumbLD } from "./lib.mjs";
import { loadNews, newsPageUrl, NEWS_PER_PAGE, NEWS_IMG_DIR } from "./news.mjs";
import { skyList } from "./sky-events.mjs";
import { sectionSwitcher } from "./section-nav.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SITE = JSON.parse(readFileSync(join(root, "seo/_data/site.json"), "utf8")).origin;
const news = loadNews();
const pages = Math.max(1, Math.ceil(news.length / NEWS_PER_PAGE));
/* an article's date is a calendar day, not an instant: format it in UTC */
const day = (d) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

const story = (e, i) => `    <li class="news-item" id="${e.id}">
      <div class="news-text">
        <p class="news-src">${esc(e.source)} · <time datetime="${e.date}">${day(e.date)}</time></p>
        <h2 class="news-h"><a href="${esc(e.url)}" rel="noopener">${esc(e.head)}</a></h2>
        <p class="news-sum">${esc(e.summary)}</p>
        <p class="news-word"><b>New word:</b> <dfn>${esc(e.word.term)}</dfn> means ${esc(e.word.means)}.</p>
        <p class="news-learn"><a href="${esc(e.learn.href)}">${esc(e.learn.label)} →</a></p>
        <p class="news-meta"><span class="news-topic">${esc(e.topic)}</span> <span class="news-orig">Original headline: “${esc(e.title)}”</span> · <span class="news-credit">Image: ${esc(e.image.credit)}</span></p>
      </div>
      <a class="news-pic" href="${esc(e.url)}" rel="noopener" tabindex="-1" aria-hidden="true"><img src="/${NEWS_IMG_DIR}/${e.id}.webp" alt="${esc(e.image.alt)}" width="640" height="360" ${i < 2 ? `fetchpriority="${i ? "auto" : "high"}"` : `loading="lazy" decoding="async"`}></a>
    </li>`;

function pager(n) {
  if (pages === 1) return "";
  /* first, last, and the pages either side of here; gaps become an ellipsis */
  const show = [...new Set([1, n - 1, n, n + 1, pages])].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  let prev = 0;
  const nums = show.map((p) => {
    const gap = p - prev > 1 ? `<span class="news-gap">…</span>` : ""; prev = p;
    return gap + (p === n ? `<span class="chip is-here" aria-current="page">${p}</span>` : `<a class="chip" href="${newsPageUrl(p)}" aria-label="Page ${p}">${p}</a>`);
  }).join("\n    ");
  return `  <nav class="news-pager" aria-label="News pages">
    ${n > 1 ? `<a class="chip" rel="prev" href="${newsPageUrl(n - 1)}">Newer</a>` : ""}
    ${nums}
    ${n < pages ? `<a class="chip" rel="next" href="${newsPageUrl(n + 1)}">Older</a>` : ""}
  </nav>`;
}

/* a shrinking list must not leave a stale last page behind */
rmSync(join(root, "news"), { recursive: true, force: true });
for (let n = 1; n <= pages; n++) {
  const url = newsPageUrl(n), first = (n - 1) * NEWS_PER_PAGE;
  const title = n === 1 ? "Space and Earth Science News" : `Space and Earth Science News, Page ${n}`;
  const desc = n === 1
    ? "New discoveries about planets, moons, stars, comets, tides and spaceflight, added daily, with a short summary and a link to each source."
    : `Page ${n} of ${pages}: earlier science stories about planets, moons, stars, comets, tides and spaceflight, each with a link to its source.`;
  const items = news.slice(first, first + NEWS_PER_PAGE);
  const og = items[0] ? `${SITE}/${NEWS_IMG_DIR}/${items[0].id}.webp` : "";
  const dir = join(root, url.slice(1));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | Time and Space Science</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${url}">
${og ? `<meta property="og:image" content="${og}">\n` : ""}<link rel="stylesheet" href="/assets/css/style.css">
<script type="application/ld+json">${breadcrumbLD(SITE, [{ name: "Time and Space Science", url: "/" }, { name: "News", url: "/news/" }]).replace(/</g, "\\u003c")}</script>
${GA_SNIPPET}
</head>
<body>
<div class="wrap">
  ${brand({ crumb: { slug: "news", url: "/news/" } })}
${sectionSwitcher(n === 1 ? "/news/" : "")}
  <h1 class="news-title">${n === 1 ? "Space and Earth science news" : `Science news, page ${n}`}</h1>
  <p class="sub">Newest first. Each story has one new word and a page here that helps explain it. Headlines open the original story.${n === 1 ? ` <a href="#sky">Coming up in the sky</a>` : ""}</p>
  <ol class="news-list" start="${first + 1}">
${items.map(story).join("\n")}
  </ol>
${pager(n)}
${n === 1 ? `  <section class="card" id="sky">
    <h2>Coming up in the sky</h2>
    <p class="hint">Dates are in your time zone. Tide dates are predictions from the Moon and Sun, and leave out weather. For coastal flooding, check your local forecast.</p>
    ${skyList()}
    <p class="hint"><a href="/astronomy-countdowns/">Countdowns</a> · <a href="/rocket-launch-simulator/#launches">Upcoming space launches</a> · <a href="/moon/full-moon-calendar/">Full moon calendar</a> · <a href="/tides/">Tide times</a></p>
  </section>
` : ""}  <p class="hint">Summaries are written by this site with the help of AI, from the linked source. If one is wrong, the source is right. Pictures belong to the people credited beside them and are cropped to fit.</p>
  <p class="footer"><a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p>
</div>
</body>
</html>
`);
  console.log(`wrote ${url.slice(1)}index.html (${items.length})`);
}
