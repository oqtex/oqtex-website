# OQTEX website

The site at https://oqtex.net. Plain HTML, CSS and JavaScript, with no build tools and no outside libraries.

```
index.html        The whole page
404.html          Not-found page
css/style.css     All styles. Brand colours are variables at the top
js/story.js       Opening story: the eye and retina, drawn with WebGL and driven by scroll
js/main.js        Menu, focus effects, vision quote, video player, contact form
fonts/            Sora (headings) and Inter (text), both SIL Open Font License 1.1
images/           Logos (SVG) and photos (WebP)
```

## Opening story

Each `.scene` in `index.html` shows between its `data-from` and `data-to` (0 to 1 is the scroll through the story). The timing of the picture is in `frame()` in `js/story.js`. Visitors who ask for less motion, or have no WebGL, get the same text as plain sections with `images/eye-still.webp`.

OQgen.app is a login page, so the site offers "Request access" beside the login link.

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
