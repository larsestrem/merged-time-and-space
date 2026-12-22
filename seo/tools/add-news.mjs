#!/usr/bin/env node
/* add-news.mjs — the two halves of the daily news job that should not be done
 * by hand. Not part of the build: it needs a network, and `sharp`
 * (npm i --no-save sharp) for the picture. Its output is committed.
 *
 *   node seo/tools/add-news.mjs --list [days]     recent stories from the feeds,
 *                                                 minus the ones already used
 *   node seo/tools/add-news.mjs stories.json      check, fetch pictures, add
 *
 * stories.json is one entry or an array: the news.json shape, with image.src
 * (where to fetch the picture) which is used once and not kept.
 *
 * PICTURES COME ONLY FROM HOSTS WHOSE TERMS ALLOW REUSE: NASA and NOAA (US
 * government work), ESO and NOIRLab (CC BY 4.0, credit required). A NASA page
 * can still carry somebody else's copyrighted photo, so the CREDIT on the page
 * has to be read every time; checkEntry refuses the obvious ones. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { NEWS_FILE, NEWS_IMG_DIR, checkEntry } from "./news.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const FEEDS = [
  ["NASA", "https://www.nasa.gov/feed/"], ["NASA", "https://www.nasa.gov/feed/?paged=2"],
  ["NASA Science", "https://science.nasa.gov/feed/"], ["NASA Science", "https://science.nasa.gov/feed/?paged=2"],
  ["ESO", "https://www.eso.org/public/news/feed/"],
  ["NOIRLab", "https://noirlab.edu/public/news/feed/"],
  ["ESA (link only, own picture terms)", "https://www.esa.int/rssfeed/Our_Activities/Space_Science"],
  ["NOAA Ocean Service", "https://oceanservice.noaa.gov/rss/nosnews.xml"],
];
const IMAGE_HOSTS = ["www.nasa.gov", "science.nasa.gov", "assets.science.nasa.gov", "images-assets.nasa.gov", "svs.gsfc.nasa.gov",
  "cdn.eso.org", "www.eso.org", "storage.noirlab.edu", "noirlab.edu", "oceanservice.noaa.gov", "www.noaa.gov"];
const get = async (u) => {
  const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0 (compatible; news-reader)" }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${r.status} from ${u}`);
  return r;
};
const store = JSON.parse(readFileSync(NEWS_FILE, "utf8"));
const clean = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/<[^>]+>/g, " ")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
/* https, no www-less twin, no query: the same story from two feeds is one story */
const canon = (u) => u.trim().replace(/^http:/, "https:").replace(/[?#].*$/, "");

const arg = process.argv[2];
if (arg === "--list") {
  const days = Number(process.argv[3] || 4), since = Date.now() - days * 864e5;
  const used = new Set(store.items.map((e) => canon(e.url))), seen = new Set(), failed = [];
  const got = await Promise.all(FEEDS.map(([name, u]) => get(u).then((r) => r.text()).then((t) => [name, t], (e) => { failed.push(`${name}: ${e.message}`); return [name, ""]; })));
  for (const [name, xml] of got) for (const [x] of xml.matchAll(/<item[ >][\s\S]*?<\/item>/g)) {
    const tag = (k) => clean((x.match(new RegExp(`<${k}>([\\s\\S]*?)</${k}>`)) || [])[1] || "");
    const url = canon(tag("link")), at = Date.parse(tag("pubDate").replace(/^\w+, /, "").replace(/ -0400$| -0500$/, " GMT"));
    if (!url || !(at > since) || used.has(url) || seen.has(url)) continue;
    seen.add(url);
    console.log(`${new Date(at).toISOString().slice(0, 10)}  [${name}] ${tag("title")}\n    ${url}\n    ${tag("description").slice(0, 200)}`);
  }
  if (failed.length) console.log(`\nfeeds that did not answer:\n  ${failed.join("\n  ")}`);
  process.exit(failed.length === FEEDS.length ? 1 : 0);
}
if (!arg) { console.error("usage: add-news.mjs --list [days] | stories.json"); process.exit(2); }

const { default: sharp } = await import("sharp").catch(() => { console.error("needs sharp: npm i --no-save sharp"); process.exit(2); });
const input = JSON.parse(readFileSync(arg, "utf8")), stories = Array.isArray(input) ? input : [input];
mkdirSync(join(root, NEWS_IMG_DIR), { recursive: true });
let failures = 0;
const ready = await Promise.all(stories.map(async (s) => {
  try {
    const { src, ...image } = s.image || {};
    const e = { id: s.id, date: s.date, title: s.title, head: s.head, summary: s.summary, word: s.word, learn: s.learn, url: s.url, source: s.source, topic: s.topic, image };
    checkEntry(e, { image: false });
    if (store.items.some((x) => x.id === e.id || canon(x.url) === canon(e.url))) throw new Error(`"${e.id}" is already in the list`);
    const host = new URL(src).hostname;
    if (new URL(src).protocol !== "https:" || !IMAGE_HOSTS.includes(host)) throw new Error(`"${e.id}" picture host ${host} is not on the reuse list`);
    const buf = Buffer.from(await (await get(src)).arrayBuffer());
    const { width, height } = await sharp(buf).metadata();
    if (width < 480 || height < 270) throw new Error(`"${e.id}" picture is only ${width}x${height}`);
    await sharp(buf).flatten({ background: "#000" }).resize(640, 360, { fit: "cover", position: s.image.crop || "centre" }).webp({ quality: 72 }).toFile(join(root, NEWS_IMG_DIR, `${e.id}.webp`));
    return e;
  } catch (err) { failures++; console.error(`! ${err.message}`); return null; }
}));
const added = ready.filter(Boolean);
store.items.unshift(...added);
writeFileSync(NEWS_FILE, JSON.stringify(store, null, 2) + "\n");
console.log(`added ${added.length}, refused ${failures}; ${store.items.length} stories in all`);
process.exit(failures ? 1 : 0);
