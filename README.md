# cobalu-site

Static site for Cobalu. Plain HTML and CSS: no build step, no JavaScript.

```
index.html             home (cobalt hero + product bento)
renegade.html          01 Renegade
sojourner.html         02 Sojourner
api.html               03 CyberData API
network-analyst.html   04 Network Analyst
pinecone.html          Lab: PineCone
assets/styles.css      all styling (colors and fonts are variables at the top)
assets/img/            hero art (webp, 768 and 1280 wide)
assets/favicon.svg
.nojekyll              tells GitHub Pages to serve the files as-is
```

## Preview locally

```bash
python3 -m http.server 8000    # then open http://localhost:8000
```

## Publish on GitHub Pages

```bash
git init -b main
git add . && git commit -m "Cobalu site"
gh repo create cobalu-site --public --source=. --push
```

Then in the repository: Settings → Pages → Source: "Deploy from a branch" → `main` / root.

## Use cobalu.com

1. Settings → Pages → Custom domain: `cobalu.com` (this adds a `CNAME` file).
2. At your DNS provider, point the apex at GitHub Pages (four `A` records:
   185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153) and add a
   `CNAME` record for `www` to `<username>.github.io`.
3. Tick "Enforce HTTPS" once the certificate is issued.

Changing DNS takes the WordPress site offline, so do it last.
