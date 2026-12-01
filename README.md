# apps

Source for apps.dannybarnett.com, hosted on Vercel. Each app is served under its own path.

| Path | App |
| --- | --- |
| `/museum-line/` | Museum Line, a board game about New York City museums |

## Layout

- `public/`: what Vercel serves (no build step). `public/index.html` is the landing page.
- `games/museum-line/`: the game's source, data and image licence records.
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
