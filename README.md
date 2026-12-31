# OQTEX website

The site at https://oqtex.net. Plain HTML, CSS and JavaScript, with no build tools and no outside libraries.

```
index.html        The whole page
404.html          Not-found page
css/style.css     All styles. Brand colours are variables at the top
js/main.js        Menu, hero illustration, video player, contact form
fonts/            Sora (headings) and Inter (text), both SIL Open Font License 1.1
images/           Logos (SVG) and photos (WebP)
```

## Brand

| Colour | Value | Use |
|---|---|---|
| Copper | `#C77344` | Logo ring, shapes, large areas |
| Dark copper | `#9C4F27` | Copper-coloured small text |
| Maroon | `#5E1421` | Logo arcs, headings, buttons, dark sections |
| Rose | `#F6EDED` | Alternate section background |

- `oqtex-logo.svg` is the full logo, `oqtex-symbol.svg` the symbol and `oqtex-wordmark.svg` the name alone. All come from the 2026 logo files.
- The logo's maroon arcs disappear on dark backgrounds, so keep the logo on white or rose.
- The header sets the name larger beside the symbol, because in the full logo it is too small to read at that size.
- `oqtex-share.png` is the picture shown when the site is shared. `oqtex-logo.png` and `oqtex-icon.png` stay for other sites that link to them.

## Deployment

The `prod` branch is the live site. Merge into `prod` to publish.

- **Cloudflare Workers** (static assets) builds from `prod`. `wrangler.jsonc` holds the config and runs `build.sh`, which copies the public files into `dist/`. Add any new top-level file or folder to `build.sh`, or it will not be published.
- Run it locally with `npx wrangler dev`.
