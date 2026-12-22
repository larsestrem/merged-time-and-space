/* orbit-stories.mjs — the list behind the comet pages and the 2026 ED138 page,
 * with their URLs. No side effects, so the comet hub, /planets/, the sitemap and
 * check-solar-data read the same list as build-orbits. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const COMETS_PATH = "/solar-system-simulator/comets/";
export const ORBIT_STORIES = JSON.parse(readFileSync(join(root, "seo/_data/orbit-stories.json"), "utf8")).objects
  .map((o) => ({ ...o, path: o.path || `${COMETS_PATH}${o.slug}/`, comet: !o.path }));
export const COMET_STORIES = ORBIT_STORIES.filter((o) => o.comet);
export const NEW_WORLD = ORBIT_STORIES.find((o) => o.slug === "2026-ed138");
/** the next real return after `now`, or null for one not due in this table */
export const nextPass = (o, now) => o.passes.find((p) => p[0] > +now)?.[0] ?? null;
