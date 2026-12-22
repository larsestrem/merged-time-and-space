/* send-report.cjs — used by .github/workflows/maintenance.yml.
 *
 * Reads date-report.txt + link-report.txt and emails the owner ONLY what a
 * person can act on, via the same private Apps Script webhook the report
 * form uses (REPORT_WEBHOOK env var -> Google Sheet + Gmail).
 *
 * THE OLD VERSION DUMPED EVERY FINDING LINE, and check-links used to emit a
 * finding for every URL it merely could not verify — fifty state election
 * sites that block robots, every single day. The owner's verdict: "a wasted
 * email." The rules now:
 *
 *   - DATE findings (a countdown pointing at a passed or unconfirmed date)
 *     and DEAD links (404/410/no-such-domain, with the page each is used on)
 *     are the email. Each line is an edit somebody can actually make.
 *   - Links that are merely unverifiable (bot walls, rate limits, timeouts)
 *     are ONE count line, taken from check-links' own NOTE summary.
 *   - If there is nothing actionable, NO EMAIL IS SENT — a quiet day earns
 *     a quiet inbox, and the workflow log still has the full detail.
 *   - If the webhook refuses the message, the findings go to ONE GitHub issue
 *     (opened, or updated in place while it is open). From August to December
 *     2026 the webhook answered 422 and every finding was lost. The run fails
 *     only when both routes fail. */
const fs = require("fs");

const read = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return ""; } };
const dateReport = read("date-report.txt");
const linkReport = read("link-report.txt");

const lines = (text) => (text.match(/^FINDING\t.*$/gm) || []).map((l) => l.replace(/^FINDING\t/, "").replace(/\t/g, " — "));
const dates = lines(dateReport);
const deadLinks = lines(linkReport);
const note = (linkReport.match(/^NOTE\t(.*)$/m) || [])[1] || "";

const test = process.env.TEST_DELIVERY === "true";
const actionable = dates.length + deadLinks.length;
if (!actionable && !test) {
  console.log(`Nothing actionable (${note || "all links healthy"}); no email sent.`);
  process.exit(0);
}

const cap = (arr, n) => arr.slice(0, n).map((l) => `  • ${l}`).join("\n") + (arr.length > n ? `\n  …and ${arr.length - n} more` : "");
const sections = [];
if (dates.length) sections.push(`DATES TO FIX (${dates.length}) — each is an edit in seo/_data/events.json:\n${cap(dates, 25)}`);
if (deadLinks.length) sections.push(`DEAD LINKS TO REMOVE OR REPLACE (${deadLinks.length}) — the page each is used on is named:\n${cap(deadLinks, 25)}`);
if (note) sections.push(`FYI: ${note}`);
const details = sections.join("\n\n");

const reason = test
  ? "Maintenance report: delivery test, nothing to fix"
  : `Maintenance report: ${actionable} thing(s) to fix` +
    (dates.length ? `: ${dates.length} date(s)` : "") +
    (deadLinks.length ? `, ${deadLinks.length} dead link(s)` : "");

async function viaWebhook() {
  const hook = process.env.WEBHOOK;
  if (!hook) { console.log("REPORT_WEBHOOK is not set"); return false; }
  /* a shape check only: the address itself is a secret and is never printed */
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(hook))
    console.log("REPORT_WEBHOOK does not look like an Apps Script /exec address (https://script.google.com/macros/s/.../exec)");
  try {
    const r = await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: "https://timeandspace.science/", reason, details: details || "Test message.",
        email: "", ip: "github-actions", at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(30000),
    });
    const body = await r.text();
    /* the script answers 200 even when it fails inside, with {"ok":false} */
    const ok = r.ok && /"ok"\s*:\s*true/.test(body);
    console.log("webhook status", r.status, ok ? "delivered" : "NOT delivered");
    return ok;
  } catch (e) { console.log("webhook error", e.cause?.code || e.name); return false; }
}

const TITLE = "Site maintenance findings";
async function viaIssue() {
  const api = async (path, method = "GET", body) => {
    const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
      method, body: body && JSON.stringify(body),
      headers: { Authorization: `Bearer ${process.env.GH_TOKEN}`, Accept: "application/vnd.github+json" },
    });
    if (!r.ok) throw new Error(`GitHub ${method} ${path} answered ${r.status}`);
    return r.json();
  };
  const text = `${details}\n\nThe report webhook did not accept this message, so it was posted here. Checked ${new Date().toISOString().slice(0, 10)}.`;
  const open = (await api("/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100")).find((x) => x.title === TITLE && !x.pull_request);
  const issue = open ? await api(`/issues/${open.number}`, "PATCH", { body: text }) : await api("/issues", "POST", { title: TITLE, body: text });
  console.log(`findings posted to issue ${issue.number}`);
}

(async () => {
  if (await viaWebhook()) return;
  if (test) { console.log("::error::Test message was not delivered"); process.exit(1); }
  await viaIssue();
  console.log("::warning::The report webhook refused the message; the findings are in a GitHub issue instead");
})().catch((e) => { console.error(e.message); process.exit(1); });
