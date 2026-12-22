/** Shared All / Earth / Space / Time / News / Classroom switcher.
 *  One copy so the section pages, /news/ and /classroom/ cannot drift. */
import { CLASSROOM_PAUSED } from "./site-flags.mjs";

export const SECTION_LINKS = [
  ["/", "All"],
  ["/earth/", "Earth"],
  ["/space/", "Space"],
  ["/time/", "Time"],
  ["/news/", "News"],
  ["/classroom/", "Classroom"],
].filter(([u]) => !(CLASSROOM_PAUSED && u === "/classroom/")); /* see site-flags.mjs */

export function sectionSwitcher(here) {
  return `  <nav class="home-tabs sec-switch" aria-label="Site sections">
${SECTION_LINKS.map(([u, l]) => u === here
    ? `    <span class="chip is-here" aria-current="page">${l}</span>`
    : `    <a class="chip" href="${u}">${l}</a>`).join("\n")}
  </nav>`;
}
