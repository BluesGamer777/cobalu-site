# cobalu-site

Static site for Cobalu, served by GitHub Pages straight from `main` (no build step).

```
index.html             home page (Cobalu Home design, Nocturne): static HTML, so the content reads
                       with JavaScript off and can be indexed
renegade.html          01 Renegade
sojourner.html         02 Sojourner
api.html               03 CyberData API
savant.html            04 Savant (replaces Network Analyst)
privacy.html           privacy statement (restyled to Nocturne to match; the design did not include it)
assets/hero.js         home hero: the coastline canvas (the design's own scene code, run as
                       plain JavaScript). ~30 fps, pixel ratio capped at 2, pauses off
                       screen, one still frame under reduced motion
assets/instrument-hero.js  <cobalu-instrument> custom element: product heroes and the home product
                       cards (vanilla JS, pauses off screen, one still frame under reduced motion).
                       Only the four variants the pages use are kept: Renegade = ring
                       (renegade_z), Sojourner = sonar scope (sojourner_a), CyberData API = brain
                       (api_k), Savant = sand (analyst_r)
assets/product.css     layout for the four product pages and the privacy page (no inline <style> block, so no CSP hash)
assets/home.css        home page rules (no inline <style> block)
assets/product.js      scroll reveals; under reduced motion it freezes the how-it-works diagrams on a populated frame
assets/menu.js         Products dropdown (home and product pages); on touch a tap toggles it
assets/site.css        shared rules: self-hosted @font-face, smooth scroll, phone fixes, cookie notice, privacy page,
                       Products dropdown, 44px tap targets
assets/notice.js       cookie notice (no tracking cookies; dismissal stored in localStorage)
_ds/nocturne-*/        the Nocturne design system (styles.css and its readme)
assets/favicon.svg
fonts/                 self-hosted Inter, Source Serif 4 and JetBrains Mono (latin subset, variable WOFF2; licences in
                       fonts/LICENSES.txt)
_headers               CSP and security headers, plus cache rules
_redirects             301 from /network-analyst (and .html) to /savant
.nojekyll              serve files as-is (needed for the _ds folder)
```

The pages were exported from Claude Code as Design Components (`*.dc.html`, which need a
React-based runtime). They are committed here as the rendered static HTML, with hover
rules as plain CSS, so nothing needs React or a build step at load.

All links are relative, so the site works at https://bluesgamer777.github.io/cobalu-site/
and at the root of cobalu.com.

## Preview locally

```bash
python3 -m http.server 8000    # then open http://localhost:8000
```

## Use cobalu.com

1. Settings → Pages → Custom domain: `cobalu.com` (this adds a `CNAME` file).
2. In the DNS zone (Amazon Route 53), point the apex at GitHub Pages (four `A` records:
   185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153) and add a
   `CNAME` record for `www` to `bluesgamer777.github.io`. Leave the MX and TXT records alone.
3. Tick "Enforce HTTPS" once the certificate is issued.

Changing DNS takes the WordPress site offline, so do it last.

## Headers and CSP

`_headers` holds the security headers (CSP, HSTS, X-Frame-Options and so on); it is served by
Cloudflare Workers static assets. No page has an inline `<style>` block or inline script, so the CSP
needs no style hashes: styles and fonts are same-origin files (the typefaces are self-hosted in
`fonts/`, so no font host is in the CSP), plus `style=""` attributes (`style-src-attr 'unsafe-inline'`). If you add an inline `<style>` block, add its sha256 to
`style-src-elem` (hash the block's text with sha256 and base64 it).

## Product pages (ProductPage design, Nocturne)

`renegade`, `sojourner`, `api` and `savant` follow the ProductPage design: a full-screen hero with a
per-product animated instrument (`assets/instrument-hero.js`), the product name and a one-line pitch,
then a "how it works" section with a per-product animated SVG diagram (SMIL, no script) and three
features, a demo call to action and a "next product" card. Icons are inline SVG (Phosphor duotone,
MIT), and the typefaces are self-hosted, so the CSP needs nothing beyond `'self'`.

Each diagram exists twice in the page: a wide SVG (desktop, 900px and up) and a narrow, stacked SVG
(`.pp-dg-narrow`, under 900px, so phones never scroll sideways). CSS shows one and hides the other, so
if you change a diagram's wording, change it in both. Edit the HTML and CSS directly; there is no
generator in the repo.

## Caching

`_headers` sets `Cache-Control` per path (patterns must not overlap, or Cloudflare appends the values):
`/fonts/*` one year, immutable (font files are never edited in place, so a new version needs a new file
name); `/assets/*` and `/_ds/*` one hour plus `stale-while-revalidate=86400`, because those files are not
fingerprinted and keep their names between releases. HTML keeps Cloudflare's default (revalidate every
load), so a deploy shows up immediately.
