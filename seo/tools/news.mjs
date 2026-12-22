/* news.mjs — the news list, loaded and checked in one place. No side effects,
 * so build-news, build-inline, build-sitemap, check-dates and add-news all read
 * the same rules.
 *
 * WHAT AN ENTRY IS: somebody else's story, introduced. The headline links to
 * the source; the headline shown is OURS, in plain words, with the source's own
 * headline kept beside it; the summary is OUR words, two or three plain sentences written
 * from the article itself; the picture is a copy we are allowed to publish,
 * with its credit. Never paste a source's paragraph, never invent a story,
 * never use a photo whose licence is not known. */
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const NEWS_FILE = join(root, "seo/_data/news.json");
export const NEWS_PER_PAGE = 15;
export const NEWS_IMG_DIR = "assets/img/news";
export const NEWS_TOPICS = ["Planets", "Moons", "The Moon", "The Sun", "Stars", "Galaxies", "Comets and asteroids", "Tides and oceans",
  "Earth", "Meteors", "Spaceflight", "Time", "AI in science", "Adaptive optics"];

/** Throws, naming the entry, if one is not fit to publish. */
export function checkEntry(e, { image = true } = {}) {
  const bad = (m) => { throw new Error(`news.json: "${e.id || e.title || "?"}" ${m}`); };
  if (!/^[a-z0-9-]{4,80}$/.test(e.id || "")) bad("needs an id of lower-case letters, digits and hyphens");
  if (!/^\d{4}-\d\d-\d\d$/.test(e.date || "") || Number.isNaN(Date.parse(e.date))) bad("needs a date, YYYY-MM-DD");
  if (Date.parse(e.date) > Date.now() + 864e5) bad(`is dated in the future (${e.date})`);
  for (const k of ["title", "summary", "url", "source"]) if (!String(e[k] || "").trim()) bad(`has no ${k}`);
  /* THE LADDER. Readers are about 10 to 13, so a story may reach a little past
     them, never leave them behind: a plain headline, one new word explained, and
     a page on this site that teaches the idea underneath. */
  if (!e.head || e.head.length > 90) bad("needs head: a plain headline in our words, 90 characters at most");
  if (!e.word?.term || !e.word?.means || e.word.means.length > 110) bad("needs word: { term, means }, one new word explained in 110 characters at most");
  if (!e.learn?.label || !/^\/[a-z0-9/?=#-]+$/.test(e.learn?.href || "")) bad("needs learn: { href, label }, a page on this site that explains the idea");
  if (!existsSync(join(root, e.learn.href.replace(/[?#].*$/, ""), "index.html"))) bad(`learn link ${e.learn.href} is not a page on this site`);
  if (e.title.length > 140) bad("title is over 140 characters");
  if (e.summary.length < 80 || e.summary.length > 420) bad(`summary is ${e.summary.length} characters; keep it between 80 and 420`);
  if (!/^https:\/\//.test(e.url)) bad("url must be https");
  if (!NEWS_TOPICS.includes(e.topic)) bad(`topic must be one of: ${NEWS_TOPICS.join(", ")}`);
  const i = e.image || {};
  if (!i.alt || !i.credit) bad("image needs alt text and a credit");
  if (/©|copyright|getty|shutterstock|\bAP\b/i.test(i.credit)) bad(`image credit "${i.credit}" is not free to reuse`);
  if (image && !existsSync(join(root, NEWS_IMG_DIR, `${e.id}.webp`))) bad(`has no picture at ${NEWS_IMG_DIR}/${e.id}.webp`);
  return e;
}

/** Newest first; within a day, the order they were added (latest first). */
export function loadNews() {
  const items = JSON.parse(readFileSync(NEWS_FILE, "utf8")).items;
  const ids = new Set(), urls = new Set();
  for (const e of items) {
    checkEntry(e);
    if (ids.has(e.id)) throw new Error(`news.json: id "${e.id}" appears twice`);
    if (urls.has(e.url)) throw new Error(`news.json: ${e.url} appears twice`);
    ids.add(e.id); urls.add(e.url);
  }
  return items.map((e, i) => [e, i]).sort((a, b) => b[0].date.localeCompare(a[0].date) || a[1] - b[1]).map(([e]) => e);
}
export const newsPageUrl = (n) => (n === 1 ? "/news/" : `/news/page/${n}/`);
/** Every news URL, page 1 first. */
export const newsUrls = () => Array.from({ length: Math.max(1, Math.ceil(loadNews().length / NEWS_PER_PAGE)) }, (_, i) => newsPageUrl(i + 1));
