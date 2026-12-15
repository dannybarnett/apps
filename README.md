# apps

Source for apps.dannybarnett.com, hosted on Vercel. Each app is served under its own path.

| Path | App |
| --- | --- |
| `/museum-line/` | Museum Line, a board game about New York City museums |
| `/deconstruct-reconstruct/` | Deconstruct and Reconstruct, a photograph cut into squares that swap places at random, then blended back or rebuilt as a second picture |

## Layout

- `public/`: what Vercel serves (no build step). `public/index.html` is the landing page.
- `games/museum-line/`: the game's source, data and image licence records.
- `public/deconstruct-reconstruct/`: Deconstruct and Reconstruct. One hand-written page, no build step: edit `index.html` directly.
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

A single page that runs entirely in the browser; photos are never uploaded. It is organised as
three steps:

1. Deconstruction: the photograph is cut into squares and each square swaps with a random partner.
2. Reconstruction: a choice of techniques (more can be added beside these).
   - Blend: the original is blended with the shuffled squares (canvas
     `globalCompositeOperation`). Ten blends, each previewed and described in plain words; an
     asterisk marks the ones whose result depends on which picture lies on top.
   - Match: a second, different picture is rebuilt out of the first photograph's squares. Every
     square of both pictures gets a descriptor of eight numbers (average colour in OKLab, contrast,
     and how each quarter's lightness differs from the whole), and each place in the grid receives
     the square whose descriptor is closest to the second picture there. "Once each" uses every
     square exactly once (darkest to lightest pairing, then pair trades that are kept when they
     reduce the total distance); "Can repeat" gives every place its nearest square. Sliders set
     how much colour and inner detail count.
3. Final artwork: the whole process plays as one film (original, squares, swaps, then the blend or
   the squares swapping into the second picture). It can be saved as a video, recorded from the
   canvas with `MediaRecorder` (MP4 where the browser supports it, otherwise WebM), or as a PNG of
   the final frame.

It works within the site's Content-Security-Policy as it stands: system fonts only, and photos are
read as `data:` addresses (a `blob:` address would be blocked by `img-src`).

It is open to everyone, with no sign-in: nothing a visitor loads ever leaves their browser.
