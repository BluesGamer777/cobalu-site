# cobalu-site

Static site for Cobalu (cobalu.com), served by the Cloudflare Worker `cobalu-site` (Workers static assets) straight
from `main`, with no build step. Pushes to `main` deploy to production; other branches get a preview build
(`npx wrangler preview`, which needs `"previews": {}` in `wrangler.jsonc`).

```
index.html             home page: hero, overview, How we work, and the contact band.
                       Static HTML, so the content reads with JavaScript off and can be indexed
renegade.html          Renegade             /renegade
sojourner.html         Sojourner            /sojourner
savant.html            Savant               /savant   (replaces Network Analyst)
services/cybersecurity.html  Cybersecurity (security consulting for businesses, executives and families)   /services/cybersecurity
services/ai.html       Artificial Intelligence (local AI and AI architecture)   /services/ai
vision.html            Mission and vision, horizon-ripple visual   /vision
about.html             About Us: mission and certifications (text only)   /about
privacy.html           privacy statement, legal note and terms of use   /privacy  (/legal 301s to /privacy#legal)
consult.html           consult / early-access form     /consult  (posts to /api/consult; ?topic= preselects the topic)
404.html               branded not-found page (served with status 404 via assets.not_found_handling)
worker/index.js        Worker script for POST /api/consult only (assets.run_worker_first = /api/*): stores each request in
                       the LeadStore Durable Object (SQLite) and emails it through the EMAIL binding
assets/consult.js      consult form: topic preselect, checks, fetch submit, success and error states
assets/consult.css     consult form and 404 page rules
assets/og.png          1200x630 share image (og:image and twitter:image)
sitemap.xml, robots.txt, .well-known/security.txt, favicon.ico, apple-touch-icon.png
assets/hero.js         home hero: the "Dusk" lighthouse scene (Dec 18, 2026 design), drawn as ones and zeros on
                       #sea. ~30 fps on touch devices, ~45 fps otherwise, pixel ratio capped at 2, pauses off screen
                       or in a hidden tab, one still frame (t = 3.4) under reduced motion. Without JavaScript,
                       home.css shows a still WebP of the scene (assets/hero-still-home*.webp).
assets/instrument-hero.js  <cobalu-instrument> custom element: product page heroes (vanilla JS, ~30 fps, pauses off screen, one still frame at t = 0 under
                       reduced motion, so every scene must look complete at t = 0). Variants in use: Renegade = ring
                       (renegade_z), Sojourner = sonar scope (sojourner_a), Savant = sand (analyst_r). The
                       service pages use the canvas scenes in assets/svc-hero.js instead
assets/tone.css        page accents: one class per product or service (.tone-renegade, .tone-consulting, .tone-private-ai, ...) sets --tone,
                       --tone-ground and --tone-glow, which the hero, icons and cards read
assets/product.css     layout for the product pages, the service pages and the privacy page
assets/services.css    service page parts: product-style hero, how-it-works section
assets/home.css        home page rules
assets/site.css        shared rules: self-hosted @font-face, shared tokens (section padding steps, the hero sea colour),
                       eyebrows, instrument cards and grid, Products and Services dropdowns, cookie notice, privacy
                       page, 44px tap targets
assets/product.js      scroll reveals; under reduced motion it freezes the how-it-works diagrams 85% through
assets/menu.js         Products, Services and Company menus; the triggers are buttons that only open and close a menu.
                       Hover opens on desktop, a click or tap toggles, and only one is open at a time
assets/notice.js       cookie notice (no tracking cookies; dismissal stored in localStorage). On the home page it
                       waits below the fold until the visitor scrolls, so it never covers the hero on first load
_ds/nocturne-*/        the Nocturne design system (styles.css and its readme)
assets/favicon.svg
fonts/                 self-hosted Inter, Source Serif 4 and JetBrains Mono (latin subset, variable WOFF2; licences in
                       fonts/LICENSES.txt)
_headers               CSP and security headers, plus cache rules
_redirects             301s: /network-analyst(.html) to /savant; /services, /services/api, /api and /services/consulting
                       (with or without .html) to /services/cybersecurity; /services/sovereign-ai and /services/private-ai
                       (with or without .html) to /services/ai; /legal to /privacy#legal
wrangler.jsonc         Worker config (assets directory ".", observability, "previews": {})
.assetsignore          files the Worker does not serve (wrangler config, README, git files)
```

The pages were first exported from Claude Code as Design Components (`*.dc.html`) and are committed here as the
rendered static HTML, with hover rules as plain CSS, so nothing needs React or a build step at load.

## Links and addresses

Links and asset paths are root-relative (`/assets/site.css`, `/services/cybersecurity`) and use the clean addresses, because
pages now live at two folder depths. Workers static assets serves `/renegade` from `renegade.html` (the `.html` addresses answer with a redirect to the clean one). Because of the root paths, the
site is meant to be served from the root of a domain (cobalu.com or a preview URL), not from a sub-path.

## Home page

Under the hero: an overview (#overview, the Explore target) in a bento grid of three tiles (Visibility, Testing,
Control), each with its own inline SVG drawing; "How we work" (Understand, Insight, Improvement) as one flow card
with a small diagram per stage; "What you walk away with" as three deliverable cards; and the shared contact band in
the site tone. About us and Vision each live on their own pages (/about, /vision). The home page has no product or
service cards or links in its body; those live in the header dropdowns and the footer. Each drawing is a labelled
image for screen readers (role="img" with an aria-label, inner shapes hidden).

Header (every page): Products, Services and Company menus (Company: About Us, Vision, Contact). The menu names are
buttons, so clicking or tapping one opens its menu instead of going to a page; the pages are linked inside the menus. On phones the
wordmark and the three menus share one row (smaller type below 380px and 340px), and an open menu drops as a
full-width sheet under the header.

## Products and services

Products: Renegade, Sojourner, Savant. Services: Cybersecurity and Artificial Intelligence. There are no product or
service numbers or hero eyebrows on the site. The old /services index page and the CyberData API page were removed;
/services, /services/, /services.html, /services/api and /services/consulting 301 to /services/cybersecurity, and the old
/services/sovereign-ai and /services/private-ai addresses 301 to /services/ai (the home page no longer lists products or services). Product and service
pages have no "Next" links; each ends with its own content, the shared contact band and the footer.

Service pages say who they are for as "teams that handle sensitive data" and name no industries. They show no prices,
and every call to action goes to the consult form at /consult (product pages say "Get early access" and pass ?topic=). Compliance wording on the
service pages is the approved wording; do not add "HIPAA compliant", "SOC 2 certified", "CMMC ready", "guaranteed
secure", "air-gapped", "military-grade", insured or bonded, client names or logos, or any accreditation Cobalu does not
hold.

## Preview locally

```bash
npx wrangler dev        # serves the site like production (clean addresses, _redirects, _headers)
```

## Headers and CSP

`_headers` holds the security headers (CSP, HSTS, X-Frame-Options and so on); it is served by Cloudflare Workers
static assets. No page has an inline `<style>` block or inline script, so the CSP needs no style hashes: styles and
fonts are same-origin files (the typefaces are self-hosted in `fonts/`, so no font host is in the CSP), plus
`style=""` attributes (`style-src-attr 'unsafe-inline'`). If you add an inline `<style>` block, add its sha256 to
`style-src-elem` (hash the block's text with sha256 and base64 it).

## Product and service pages (ProductPage design, Nocturne)

Product pages follow the ProductPage design: a full-screen hero with an animated instrument
(`assets/instrument-hero.js`), the name and a one-line pitch, then a "how it works" section with an animated SVG
diagram (SMIL, no script) and three features, then the shared contact band and the footer. Service pages use the same
layout: a full-screen hero with a ones-and-zeros canvas scene (assets/svc-hero.js) behind the name and a one-line subtitle, a round
down arrow to a how-it-works section (animated SVG diagram plus three features), then the contact band and the footer. Icons are
inline SVG (Phosphor, MIT).

Each diagram exists twice in the page: a wide SVG (desktop, 900px and up) and a narrow, stacked SVG
(`.pp-dg-narrow`, under 900px, so phones never scroll sideways). CSS shows one and hides the other, so if you change a
diagram's wording, change it in both. Edit the HTML and CSS directly; there is no generator in the repo.

## Caching

`_headers` sets `Cache-Control` per path (patterns must not overlap, or Cloudflare appends the values):
`/fonts/*` one year, immutable (font files are never edited in place, so a new version needs a new file name);
`/assets/*` and `/_ds/*` one hour plus `stale-while-revalidate=86400`, because those files are not fingerprinted
and keep their names between releases. HTML keeps Cloudflare's default (revalidate every load), so a deploy shows up
immediately.

Every CSS and JS reference in the HTML carries `?v=<hash>`, a short hash of the CSS and JS files. Browsers
cache by full URL, so after a deploy the new HTML asks for a new URL and can never be paired with a stylesheet or script
cached from an earlier deploy. When you change any CSS or JS, update the `?v=` value on every page (any new value works).

## Bottom call to action

Every product page and each service page ends with the same .cta-band (assets/site.css) just above the
footer: a heading, one line and one outlined button. The section's tone class colours it (tone-renegade, ...,
tone-site). Products say "Get early access" (they are in development); services say "Request a consult".

## Consult form: where requests go

- Stored: every request is written to the LeadStore Durable Object (SQLite, one instance named "leads", table leads).
  Read them in the Cloudflare dashboard under Workers & Pages > cobalu-site > Durable Objects > LeadStore (Data Studio).
  Each Preview has its own separate storage, so preview tests never mix with production.
- Emailed: to LEAD_TO (hello@cobalu.com) from LEAD_FROM (consult@cobalu.com) through the Email Service binding EMAIL,
  with Reply-To set to the visitor. This needs cobalu.com onboarded to Email Sending (Compute > Email Service > Email
  Sending > Onboard Domain). Onboarding adds records on cf-bounce.cobalu.com and cf-bounce._domainkey.cobalu.com only and
  leaves an existing DMARC record alone, so the Microsoft 365 MX and SPF are untouched. On the Workers Free plan, also
  verify hello@cobalu.com as a destination address. Until then the send fails, the request is still stored, and the
  row's email_error column says why.
- The API answers success only if the request was stored or emailed; otherwise the page shows the email address.
- Spam: a hidden honeypot field (filled requests are stored with spam = 1 and never emailed), server-side length
  limits, a same-origin check, and 5 requests per IP per hour (the IP is kept only as a one-way hash).
- Turnstile is built in but off. To turn it on: create a Managed Turnstile widget for cobalu.com and www.cobalu.com,
  store its secret with "npx wrangler secret put TURNSTILE_SECRET", add the widget to consult.html
  (div class="cf-turnstile" data-sitekey="..." data-action="consult", plus the api.js script), add
  https://challenges.cloudflare.com to script-src and frame-src in _headers, update the privacy page, then set
  TURNSTILE_ENABLED to "true" in wrangler.jsonc.

## Service hero scenes and diagrams

assets/svc-hero.js draws one scene per service page on a canvas (data-concept on .svc-hero-art): consulting = "Scope scan" (Cybersecurity: a scan passes only inside a scope frame
and brackets findings), sovereign = "Contained flow" (Artificial Intelligence: bits swirl around a glowing core inside an office outline). 30 fps
cap, pixel ratio capped at 2, paused off screen and in hidden tabs; one still frame under reduced motion. Without
JavaScript, svc-hero.css shows a still PNG of the same scene (assets/hero-still-*.png).

Every product and service page has its own how-it-works diagram, and none share a visual or motion: Renegade = week
strip and severity bars, Sojourner = radar sweep, Savant = network map, Cybersecurity = reviews for a
business, an executive and a family, each signed off with a plan, Artificial Intelligence = a question typed into a
local AI assistant with answers lighting up the passages in your own files.
