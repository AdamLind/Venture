// scripts/build-website.mjs
// The app's website (launch checklist, #91): a home page, the privacy policy,
// the terms of use, a support page, and the page an invite link lands on when
// the app isn't installed. Built into ../website/dist, which GitHub Pages
// serves (.github/workflows/website.yml builds and deploys it on push).
//
// The privacy policy and terms come straight from the app's own text
// (src/lib/privacy.ts, src/lib/terms.ts), so the website and the app never
// say different things. Change the text there, not here.
//
//   node scripts/build-website.mjs            build into website/dist
//   SITE_BASE=/Venture/ node scripts/...      served under a path (github.io)
//
// Written ahead, filled in later:
// - APP_NAME: a placeholder until the app's name is settled ("Venture" can't
//   be used publicly). The app's text says "Venture": swapped for this here
// - The App Store link, once the app is listed
// - apple-app-site-association (invite links open the app): needs the Apple
//   Team ID (with the developer account) and the bundle ID (#92). Until both
//   are set it isn't written. It only works at the root of a domain, so it
//   needs the custom domain too (not adamlind.github.io/Venture)

import {mkdirSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const APP_DIR = resolve(HERE, "..");
const OUT = resolve(APP_DIR, "..", "website", "dist");

// ─── Settings ───────────────────────────────────────────────────────────────────
/** The app's public name: a placeholder until it's settled */
const APP_NAME = "Date Ideas";
/** The app's App Store page, once it's listed */
const APP_STORE_URL = null;
/** Apple Team ID (developer account › Membership), for invite links */
const APPLE_TEAM_ID = null;
/** Where the site is served: "/" on its own domain, "/Venture/" on github.io */
const BASE = normalizeBase(process.env.SITE_BASE ?? "/");

function normalizeBase(base) {
  const trimmed = base.trim() || "/";
  return (trimmed.startsWith("/") ? "" : "/") + trimmed.replace(/\/?$/, "/");
}

// ─── The app's own text and settings ─────────────────────────────────────────────
const load = (file) => import(pathToFileURL(join(APP_DIR, file)).href);
const privacy = await load("src/lib/privacy.ts");
const terms = await load("src/lib/terms.ts");
const appJson = JSON.parse(readFileSync(join(APP_DIR, "app.json"), "utf8")).expo;
const SCHEME = appJson.scheme;
const BUNDLE_ID = appJson.ios?.bundleIdentifier ?? null;
const SUPPORT_EMAIL = terms.SUPPORT_EMAIL;
const YEAR = new Date().getFullYear();

const escape = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
/** The app's text, with the placeholder name, escaped */
const named = (text) => escape(String(text).replace(/\bVenture\b/g, APP_NAME));

// ─── The page ──────────────────────────────────────────────────────────────────────
const STYLE = `
  :root { color-scheme: dark; --bg:#000; --panel:#18181b; --line:#27272a; --text:#f4f4f5; --dim:#a1a1aa; --accent:#FF9D0A; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text); font:17px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, system-ui, sans-serif; }
  a { color:var(--accent); }
  a:hover { color:#ffb84d; }
  header, main, footer { max-width:720px; margin:0 auto; padding:0 24px; }
  header { display:flex; flex-wrap:wrap; gap:12px 24px; align-items:center; justify-content:space-between; padding-top:28px; padding-bottom:28px; }
  header .name { color:var(--text); font-weight:800; font-size:20px; text-decoration:none; }
  nav { display:flex; gap:20px; flex-wrap:wrap; }
  nav a { color:var(--dim); text-decoration:none; font-weight:600; font-size:15px; }
  nav a:hover, nav a[aria-current="page"] { color:var(--text); }
  h1 { font-size:36px; line-height:1.15; margin:8px 0 12px; }
  h2 { font-size:20px; margin:36px 0 8px; }
  p { margin:0 0 14px; white-space:pre-line; }
  .lede { color:var(--dim); font-size:19px; }
  .meta { color:var(--dim); font-size:15px; }
  .note { background:rgba(245,158,11,.1); border:1px solid rgba(245,158,11,.35); color:#fde68a; border-radius:14px; padding:12px 16px; margin:20px 0; font-size:15px; }
  .card { background:var(--panel); border:1px solid var(--line); border-radius:20px; padding:20px 22px; margin:20px 0; }
  .button { display:inline-block; background:#fff; color:#000; font-weight:800; text-decoration:none; border-radius:999px; padding:14px 26px; margin:6px 10px 6px 0; }
  .button:hover { color:#000; opacity:.9; }
  .button.quiet { background:var(--panel); color:var(--text); border:1px solid var(--line); }
  footer { color:var(--dim); font-size:14px; padding-top:48px; padding-bottom:40px; }
`;

const PAGES = [
  {file: "index.html", label: "Home"},
  {file: "privacy.html", label: "Privacy"},
  {file: "terms.html", label: "Terms"},
  {file: "support.html", label: "Support"},
];

function page({file, title, description, body}) {
  const nav = PAGES.filter((p) => p.file !== "index.html")
    .map((p) => `<a href="${BASE}${p.file}"${p.file === file ? ' aria-current="page"' : ""}>${p.label}</a>`)
    .join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title ? `${title} · ${APP_NAME}` : APP_NAME)}</title>
<meta name="description" content="${escape(description)}">
<style>${STYLE}</style>
</head>
<body>
<header>
  <a class="name" href="${BASE}">${escape(APP_NAME)}</a>
  <nav aria-label="Site">${nav}</nav>
</header>
<main>
${body}
</main>
<footer>© ${YEAR} ${escape(APP_NAME)}</footer>
</body>
</html>
`;
}

const draftNote = (what) =>
  `<p class="note">Draft ${what} for testing. The final version will be reviewed by a lawyer before release.</p>`;

const sections = (list, numbered) =>
  list
    .map(
      (section, i) =>
        `<h2>${numbered ? `${i + 1}. ` : ""}${named(section.title)}</h2>\n<p>${named(section.body)}</p>`,
    )
    .join("\n");

const contact = SUPPORT_EMAIL
  ? `<a href="mailto:${escape(SUPPORT_EMAIL)}">${escape(SUPPORT_EMAIL)}</a>`
  : "our support email (coming soon)";

// ─── The pages ─────────────────────────────────────────────────────────────────────
const files = {};

files["index.html"] = page({
  file: "index.html",
  title: null,
  description: `${APP_NAME} helps couples and small groups find date ideas and plan dates together.`,
  body: `<h1>Plan dates worth remembering.</h1>
<p class="lede">${escape(APP_NAME)} helps couples and small groups find date ideas nearby or at home, plan a date around the time you have, and keep the memories from it.</p>
${APP_STORE_URL ? `<p><a class="button" href="${escape(APP_STORE_URL)}">Get it on the App Store</a></p>` : `<p class="meta">Coming soon to the App Store.</p>`}
<div class="card">
  <p><strong>Ideas from real people.</strong> Places to go, hidden gems, and nights in, shared by people who've been there.</p>
  <p><strong>A plan that fits.</strong> Pick a time and a budget, and build a date one stop at a time.</p>
  <p style="margin:0"><strong>Private by default.</strong> No ads that follow you, and your information is never sold. <a href="${BASE}privacy.html">How we handle your data</a>.</p>
</div>`,
});

files["privacy.html"] = page({
  file: "privacy.html",
  title: "Privacy policy",
  description: `How ${APP_NAME} handles your information.`,
  body: `<h1>Privacy policy</h1>
<p class="meta">Updated ${escape(privacy.PRIVACY_UPDATED)}</p>
${privacy.PRIVACY_IS_DRAFT ? draftNote("privacy policy") : ""}
${sections(privacy.PRIVACY_SECTIONS, false)}`,
});

files["terms.html"] = page({
  file: "terms.html",
  title: "Terms of use",
  description: `The terms for using ${APP_NAME}.`,
  body: `<h1>Terms of use</h1>
${terms.TERMS_IS_DRAFT ? draftNote("terms") : ""}
${sections(terms.TERMS_SECTIONS, true)}`,
});

files["support.html"] = page({
  file: "support.html",
  title: "Support",
  description: `Help with ${APP_NAME}.`,
  body: `<h1>Support</h1>
<p class="lede">Questions, problems, or something that doesn't look right? Email ${contact}, and we'll get back to you.</p>
<h2>Reporting an idea or a person</h2>
<p>On any idea, tap ••• and choose Report. You can also block the person who shared it from there. To report someone on a date with you, tap them in the date's list of people and choose Report. Reports go to our moderators.</p>
<h2>Deleting your account</h2>
<p>In the app, go to Settings, then Danger zone, then Delete account. It deletes your account and what's tied to it, as the <a href="${BASE}privacy.html">privacy policy</a> describes. If you can't get into the app, email ${contact} from the address you signed up with.</p>
<h2>Your privacy</h2>
<p>The <a href="${BASE}privacy.html">privacy policy</a> says what we collect and why, and the <a href="${BASE}terms.html">terms of use</a> cover the rules for using ${escape(APP_NAME)}.</p>`,
});

// An invite link (/connect/<code>) when the app isn't installed: on a phone
// with the app, the link opens the app instead (once invite links use this
// domain). Anything else: not found
files["404.html"] = page({
  file: "404.html",
  title: "Not found",
  description: `${APP_NAME}`,
  body: `<div id="invite" hidden>
  <h1>You're invited to connect</h1>
  <p class="lede">Someone wants to plan dates with you on ${escape(APP_NAME)}.</p>
  ${APP_STORE_URL ? `<a class="button" href="${escape(APP_STORE_URL)}">Get the app</a>` : `<p class="meta">The app is coming soon to the App Store.</p>`}
  <a class="button quiet" id="open-app" href="#">Open in the app</a>
  <p class="meta">Already have it? Open this link on your phone, or tap Open in the app.</p>
</div>
<div id="missing">
  <h1>Page not found</h1>
  <p class="lede">That page doesn't exist. <a href="${BASE}">Go to the home page</a>.</p>
</div>
<script>
  // (the code only goes into the app link, never into the page's HTML)
  var match = location.pathname.match(/\\/connect\\/([A-Za-z0-9_-]{1,64})\\/?$/);
  if (match) {
    document.getElementById("open-app").href = ${JSON.stringify(`${SCHEME}://connect/`)} + encodeURIComponent(match[1]);
    document.getElementById("invite").hidden = false;
    document.getElementById("missing").hidden = true;
    document.title = "You're invited · " + ${JSON.stringify(APP_NAME)};
  }
</script>`,
});

// GitHub Pages: serve .well-known as it is (no Jekyll)
files[".nojekyll"] = "";

// Invite links that open the app (universal links): needs the Team ID and
// the bundle ID, and only works at a domain's root
const missing = [!APPLE_TEAM_ID && "APPLE_TEAM_ID (here)", !BUNDLE_ID && "ios.bundleIdentifier (app.json, #92)"].filter(Boolean);
if (!missing.length) {
  files[".well-known/apple-app-site-association"] = JSON.stringify(
    {
      applinks: {
        details: [
          {
            appIDs: [`${APPLE_TEAM_ID}.${BUNDLE_ID}`],
            components: [{"/": "/connect/*", comment: "Invites to connect"}],
          },
        ],
      },
    },
    null,
    2,
  );
}

// ─── Write ─────────────────────────────────────────────────────────────────────────
rmSync(OUT, {recursive: true, force: true});
for (const [name, content] of Object.entries(files)) {
  const path = join(OUT, name);
  mkdirSync(dirname(path), {recursive: true});
  writeFileSync(path, content);
}
console.log(`Built ${Object.keys(files).length} files into ${OUT} (base ${BASE}).`);
if (missing.length) console.log(`Invite links that open the app: waiting for ${missing.join(" and ")}.`);
if (!SUPPORT_EMAIL) console.log("Support email: not set yet (SUPPORT_EMAIL in src/lib/terms.ts).");
