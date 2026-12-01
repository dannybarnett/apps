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
