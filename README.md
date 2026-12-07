# apps

Source for apps.dannybarnett.com, hosted on Vercel. Each app is served under its own path.

| Path | App |
| --- | --- |
| `/museum-line/` | Museum Line, a board game about New York City museums |
| `/deconstruct-reconstruct/` | Deconstruct and Reconstruct, a photograph cut into squares that swap places at random (sign-in required; marked under construction on the landing page) |

## Layout

- `public/`: what Vercel serves (no build step). `public/index.html` is the landing page.
- `games/museum-line/`: the game's source, data and image licence records.
- `public/deconstruct-reconstruct/`: Deconstruct and Reconstruct. One hand-written page, no build step: edit `index.html` directly.
- `middleware.js`: Vercel Routing Middleware. Asks for a user name and password on `/deconstruct-reconstruct/` only.
- `vercel.json`: serves `public/`, adds trailing slashes so relative paths work.

## Museum Line

Rebuild the page after changing anything in `games/museum-line/`:

    python3 games/museum-line/build_site.py

Run the rules engine tests:

    node games/museum-line/src/engine.test.js

`data/build_data.py` regenerates `nyc_museum_game_data.json` (museums, treasures, subway lines).

### Images

65 treasures have real thumbnails in `games/museum-line/images/`, each credited on its card
(see `images/credits.json`). They are public domain (The Metropolitan Museum of Art Open Access,
public domain scans on Wikimedia Commons) or Creative Commons photos from Wikimedia Commons, where
the credit line is required by the licence. The research records, with source pages and licences,
are in `games/museum-line/docs/manifest_*.json`. Treasures without a clearly licensed image show
an original icon.

## Deconstruct and Reconstruct

A single page that runs entirely in the browser; photos are never uploaded. After the shuffle, the original
photograph can be laid back over the squares in one of ten blending modes (canvas
`globalCompositeOperation`), each previewed and described in plain words on the page. It works within the
site's Content-Security-Policy as it stands: system fonts only, and photos are read as `data:`
addresses (a `blob:` address would be blocked by `img-src`).

It is listed on the landing page as under construction and sits behind HTTP Basic sign-in (`middleware.js`) until
photo uploads and storage are decided. The user name and password are the Vercel environment
variables `DECONSTRUCT_USER` and `DECONSTRUCT_PASSWORD`. If either is unset the app refuses every
request. After changing them, redeploy for the change to take effect.
