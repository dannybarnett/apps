"""Build the Museum Line game into public/museum-line/.

Run from anywhere:  python3 games/museum-line/build_site.py
Inputs (this folder): data/nyc_museum_game_data.json, src/*, images/*.jpg, images/credits.json
Output: public/museum-line/index.html and public/museum-line/img/*.jpg
The page uses relative image paths, so it expects to be served with a trailing slash
(vercel.json sets trailingSlash: true).
"""
import json, pathlib, shutil

G = pathlib.Path(__file__).resolve().parent
OUT = G.parent.parent / "public" / "museum-line"

data = json.loads((G / "data" / "nyc_museum_game_data.json").read_text())
# Researched description and museum web page for each treasure (see data/treasure_details.json).
details = json.loads((G / "data" / "treasure_details.json").read_text())
known = {m["code"] + "|" + t["name"] for m in data["museums"] for t in m["treasures"]}
for key, d in details.items():
    if key.startswith("_"):
        continue
    assert key in known, "treasure_details.json names a treasure that is not in the game: " + key
    assert "url" not in d or d["url"].startswith("https://"), "treasure_details.json needs https addresses: " + key
for m in data["museums"]:
    for t in m["treasures"]:
        d = details.get(m["code"] + "|" + t["name"])
        if d:
            if d.get("note"):
                t["note"] = d["note"]
            if d.get("url"):
                t["url"] = d["url"]
credits = json.loads((G / "images" / "credits.json").read_text())

for m in data["museums"]:
    m["name"] = m["name"].replace(" (Museum of Modern Art, Public School 1)", "").replace(" (MoMA)", "")

hit = 0
for m in data["museums"]:
    for t in m["treasures"]:
        c = credits.get(m["code"] + "|" + t["name"])
        if c:
            t["image"] = "img/" + c["file"]
            t["credit"] = c["credit"]
            hit += 1
assert hit == len(credits), (hit, len(credits))

if OUT.exists():
    shutil.rmtree(OUT)
(OUT / "img").mkdir(parents=True)
for c in credits.values():
    shutil.copy2(G / "images" / c["file"], OUT / "img" / c["file"])

shutil.copy2(G / "share" / "share.jpg", OUT / "share.jpg")   # link preview picture
read = lambda n: (G / "src" / n).read_text()
safe = lambda js: js.replace("</script", "<\\/script")
scripts = "".join(f"<script>\n{safe(read(n))}\n</script>\n" for n in ["engine.js", "sfx.js", "art.js", "map.js", "ui.js"])

html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Museum Line</title>
<link rel="icon" href="data:,">
<meta name="description" content="A board game for 2 to 6 players: ride the New York City subway from Grand Central and collect treasures from 21 museums.">
<link rel="canonical" href="https://apps.dannybarnett.com/museum-line/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Museum Line">
<meta property="og:title" content="Museum Line: ride the subway, collect the treasures">
<meta property="og:description" content="A board game for 2 to 6 players across 21 New York City museums. Play on one screen or each on your own device.">
<meta property="og:url" content="https://apps.dannybarnett.com/museum-line/">
<meta property="og:image" content="https://apps.dannybarnett.com/museum-line/share.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Museum Line: a subway map board game of New York City museums">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://apps.dannybarnett.com/museum-line/share.jpg">
<style>
{read("styles.css")}
</style>
</head>
<body>
{read("shell.html")}
<script>window.GAME_DATA = {safe(json.dumps(data, ensure_ascii=False))};</script>
{scripts}</body>
</html>
"""
(OUT / "index.html").write_text(html)
print("public/museum-line/index.html", len(html), "bytes;", len(credits), "images")
