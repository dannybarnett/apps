"""Render the link preview picture: games/museum-line/share/share.jpg (1200 by 630).
Needs the local test server running (node games/museum-line/server/dev_server.js) and Playwright."""
import asyncio, pathlib
from playwright.async_api import async_playwright
H = pathlib.Path(__file__).resolve().parent
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        p = await b.new_page(viewport={"width": 1500, "height": 1000})
        await p.goto("http://localhost:8765/museum-line/"); await p.click("#start-btn"); await p.wait_for_timeout(1200)
        await p.locator("#map").screenshot(path=str(H / "map.png"))
        c = await b.new_page(viewport={"width": 1200, "height": 630})
        await c.goto((H / "card.html").as_uri()); await c.wait_for_timeout(300)
        await c.screenshot(path=str(H / "share.jpg"), type="jpeg", quality=88)
        await b.close()
asyncio.run(main())
