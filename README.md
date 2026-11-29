# cobalu-site

Static site for Cobalu, served by GitHub Pages straight from `main` (no build step).

```
index.html             home page: plain static HTML (content is in the markup, so it reads
                       with JavaScript off and can be indexed)
assets/home.css        home page styles (Broadsheet tokens, hover states, phone layout)
assets/hero.js         the hero: a canvas sea of serif 0s and 1s, a shoreline, a headland and
                       a lighthouse. Vanilla JS, no dependencies. Pixel ratio capped at 2,
                       ~30 fps, pauses when hidden or off screen, one still frame when the
                       visitor prefers reduced motion
_ds/broadsheet-*/      the Broadsheet design system (styles.css and its readme)
renegade.html          01 Renegade
sojourner.html         02 Sojourner
api.html               03 CyberData API
network-analyst.html   04 Network Analyst
pinecone.html          Lab: PineCone
assets/styles.css      product-page styling, themed from the Broadsheet tokens
assets/favicon.svg
.nojekyll              serve files as-is (needed for the _ds folder)
```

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
