# cobalu-site

Static site for Cobalu, served by GitHub Pages straight from `main` (no build step).

```
index.html             home page (Cobalu Home v3 design): static HTML, so the content reads
                       with JavaScript off and can be indexed
renegade.html          01 Renegade
sojourner.html         02 Sojourner
api.html               03 CyberData API
savant.html            04 Savant (replaces Network Analyst)
network-analyst.html   redirect to savant.html
privacy.html           privacy statement
assets/hero.js         home hero: the coastline canvas (the design's own scene code, run as
                       plain JavaScript). ~30 fps, pixel ratio capped at 2, pauses off
                       screen, one still frame under reduced motion
assets/coast-scene.js  <cobalu-scene> custom element (kept from earlier designs; the current pages
                       use instrument-hero.js for product art)
assets/instrument-hero.js  <cobalu-instrument> custom element: product heroes and the home product
                       cards (vanilla JS, pauses off screen, one still frame under reduced motion).
                       Heroes: Renegade = cracker, Sojourner = sonar scope, CyberData API = echo
                       sounder, Savant = aurora
assets/product.css     layout for the four product pages (no inline <style> block, so no CSP hash)
assets/product.js      scroll reveals on the product pages
assets/menu.js         Products dropdown (home and product pages)
assets/site.css        shared rules: smooth scroll, phone fixes, cookie notice, privacy page
assets/notice.js       cookie notice (no tracking cookies; dismissal stored in localStorage)
_ds/broadsheet-*/      the Broadsheet design system (styles.css and its readme)
assets/favicon.svg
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

## Cloudflare Pages headers

`_headers` holds the security headers (CSP, HSTS, X-Frame-Options and so on) for Cloudflare
Pages; GitHub Pages ignores it. The CSP allows each page's one inline `<style>` block by
hash. After editing any inline `<style>` block, recompute and update the hashes:

```bash
python3 - <<'PY'
import re,hashlib,base64,glob
for f in sorted(glob.glob('*.html')):
    for m in re.finditer(r'<style[^>]*>(.*?)</style>',open(f).read(),re.S):
        print(f,'sha256-'+base64.b64encode(hashlib.sha256(m.group(1).encode()).digest()).decode())
PY
```

## Product pages (ProductPage design, Dec 2026)

`renegade`, `sojourner`, `api` and `savant` follow the ProductPage design: a full-screen
hero with a per-product animated instrument (`assets/instrument-hero.js`) and the product name, then
overview, "What it does", one product-specific section (tiers, discovery views, score, analyst's
brief), "How it works", a demo call to action and a "next product" card. Each page sets its accent
colours (`--c`, `--cl`, `--cd`, `--ct`) on `<body>`. Icons are inline SVG (Phosphor duotone, MIT), so
the CSP needs nothing beyond Google Fonts (Geist for the product name).

`privacy.html` still uses the sticky-header layout in `assets/subpage.css`, `assets/nav.js` and `assets/boot.js`.
Edit the HTML and CSS directly; there is no generator in the repo.
