# Thumbnail research brief (Museum Line game)

Goal: for each treasure assigned to you, find ONE image we can lawfully embed as a small
thumbnail in a public, free, educational web game, with a clear licence. You do research only.
Do NOT download anything, do not run curl/wget against image hosts (this sandbox cannot reach
them anyway), do not touch the user's computer, do not edit game files. Your only output file is
your manifest JSON.

The treasures (exact names, museum codes) are in /home/claude/game/nyc_museum_game_data.json
(museums[].code, museums[].treasures[].name). Use the exact `name` strings.

## What counts as acceptable
Two separate rights matter: the object/artwork itself, and the photograph of it.
A. Artwork/object must be free to depict:
   - 2D artworks clearly in the public domain (artist died long ago and work made well before 1929), or
   - things that are not copyrighted artworks at all: aircraft, ships, trains, fossils, minerals,
     taxidermy, ordinary buildings and rooms (United States law allows photos of buildings).
   - NOT acceptable: any artwork by an artist who died after 1955 or is living; modern sculptures,
     installations and scale models made after 1929 (treat as copyrighted unless the holder says otherwise);
     puppets and characters. If in doubt, exclude and say why.
B. The image file must have an explicit open licence stated on its source page:
   - a museum's own open access image marked CC0 / public domain / "no known copyright" with open terms, or
   - a Wikimedia Commons file whose page states Public Domain, CC0, CC BY or CC BY-SA
     (any version). For faithful photos of public domain 2D works, Commons "PD-Art" pages qualify.
   - NOT acceptable: images with "all rights reserved", press images, Flickr without a CC licence,
     Getty/Alamy, museum pages with no stated reuse terms, anything you cannot open and read the licence on.
You must actually open (WebFetch) the source page and read the licence there. A search snippet is not enough.

## What to record
Write /home/claude/game/web/thumbs/manifest_<yourletter>.json : a JSON array of objects:
  { "code": "FRK", "treasure": "<exact name>", "status": "ok" | "excluded",
    "image_url": "<direct https URL of a JPEG/PNG, about 500 to 900 px wide; for Commons use the
                  upload.wikimedia.org/.../thumb/.../800px-<file> form taken from the file page>",
    "source_page": "<page where the licence is stated>",
    "licence": "<exact licence as stated, e.g. 'CC0', 'Public domain (PD-Art)', 'CC BY-SA 4.0'>",
    "author": "<photographer or institution, as the page credits it>",
    "credit": "<one line credit for the card, plain text, no dashes used as punctuation,
               e.g. 'Image: Wikimedia Commons, public domain' or 'Photo: Jane Doe, CC BY-SA 4.0, via Wikimedia Commons'>",
    "depicts_check": "<one sentence on how you know the image shows this exact object>",
    "notes": "<anything uncertain; for excluded items, the reason>" }
Include every treasure assigned to you, either ok or excluded. Prefer exclusion over a doubtful pick.
Final report: counts of ok and excluded, and the three items you are least sure about.
