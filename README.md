# OQTEX website

The site at https://oqtex.net. Plain HTML, CSS and JavaScript, with no build tools and no outside libraries.

```
index.html        The whole page
404.html          Not-found page
css/style.css     All styles. Brand colours are variables at the top
js/story.js       The picture behind the page, drawn with WebGL, and the opening story
js/main.js        Menu, focus effects, quote, video player, contact form
worker/index.js   Receives the contact form and emails it
fonts/            Sora (headings) and Inter (text), both SIL Open Font License 1.1
images/           Logos (SVG) and photos (WebP)
```

## The journey

One picture sits behind the whole page (`#eye`, drawn by `js/story.js`): an eye, the retina inside it, then daylight.

- **Opening.** Each scroll, swipe or arrow key plays one step to the next `data-stop`, at a fixed pace (`SECONDS`), so a fast scroll can't skip a part. After the last step the page scrolls normally. "Skip story", the menu and the scrollbar leave at any time.
- **Night.** The sections in `.night` float over the same retina. `PATH` sets where the camera is for each section. Keep `dim` low enough for the text to be readable.
- **Dawn and day.** Light fills the screen at `#dawn`, and the sections in `.day` stay in the light.

Visitors who ask for less motion, have no WebGL or have a very slow device get the same content on plain dark and light backgrounds, with `images/eye-still.webp`.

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

## Contact form

The form posts to `/api/contact`, handled by `worker/index.js`. It sends the message with Cloudflare Email Service to `CONTACT_TO` in `wrangler.jsonc`, and replying to that email answers the visitor.

- `CONTACT_TO` must be a verified address under Email Routing > Destination addresses in the OQTEX Cloudflare account. Sending to verified addresses is free.
- Spam protection: a hidden field that only bots fill in, a same-site check, and 5 messages a minute per visitor.
- If messages stop arriving, look for "Contact email failed" in the Worker's logs. The code after it says why.
- `npx wrangler dev` does not send real email. It saves each message to a local file and prints the path.

## Deployment

The `prod` branch is the live site. Merge into `prod` to publish.

- **Cloudflare Workers** (static assets plus the contact form) builds from `prod`. `wrangler.jsonc` holds the config and runs `build.sh`, which copies the public files into `dist/`. Add any new top-level file or folder to `build.sh`, or it will not be published.
- Run it locally with `npx wrangler dev`.
