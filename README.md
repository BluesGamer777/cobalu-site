# cobalu-site

Static site for Cobalu, served by GitHub Pages straight from `main` (no build step).

```
index.html             home page (Cobalu Home v3 design): static HTML, so the content reads
                       with JavaScript off and can be indexed
renegade.html          01 Renegade
sojourner.html         02 Sojourner
api.html               03 CyberData API
network-analyst.html   04 Network Analyst
privacy.html           privacy statement
assets/hero.js         home hero: the coastline canvas (the design's own scene code, run as
                       plain JavaScript). ~30 fps, pixel ratio capped at 2, pauses off
                       screen, one still frame under reduced motion
assets/coast-scene.js  <cobalu-scene> custom element: the small canvas scenes on the cards
                       and product pages (vanilla JS)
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

## Sub-page design (v5)

`renegade`, `sojourner`, `api`, `network-analyst` and `privacy` share the home page's look: a dusk hero, the same gradient into paper sections, centred section titles, and cards on `--color-surface`.

- `assets/subpage.css` holds the layout, the sticky header and the motion. Inline styles from the design are overridden there with `!important`, so the `<style>` blocks (and their `_headers` hashes) did not change.
- `assets/boot.js` (in `<head>`) adds the `js` class before first paint. `assets/nav.js` runs the mobile menu, header state, back-to-top and scroll reveals. Without JS everything is visible and the nav wraps.
- Motion respects `prefers-reduced-motion`. The scenes in `assets/coast-scene.js` still pause when offscreen.
- The generator for these pages is not in the repo; edit the HTML and `subpage.css` directly.
