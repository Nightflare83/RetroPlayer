import asyncio, json, wave, struct
from playwright.async_api import async_playwright
URL = "file://" + __import__("os").path.abspath(__import__("os").path.join(__import__("os").path.dirname(__file__), "..", "harness.html"))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto(URL); await pg.wait_for_timeout(800)
        ids = await pg.evaluate("__retro._internals.sfxList()")
        allw=[]
        for i in ids:
            d = await pg.evaluate(f"__retro._internals.sfxRender('{i}')")
            pk = max(abs(x) for x in d); print(f"{i:18s} {len(d)/48000*1000:6.0f} ms  peak {pk:.2f}")
            allw += d + [0.0]*int(48000*.35)
        with wave.open('sfx_all.wav','w') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000)
            w.writeframes(b''.join(struct.pack('<h', int(max(-1,min(1,x*.9))*32767)) for x in allw))
        await b.close()
asyncio.run(main())
