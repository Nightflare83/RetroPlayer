"""Measures every sound as it is heard (through the player's own case and room) and writes them all to one stereo file.
   python3 tools/sfx.py [silver|black84|bauhaus|dat] [out.wav]"""
import asyncio, os, sys, wave
import numpy as np
from playwright.async_api import async_playwright
URL = "file://" + os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "harness.html"))
MD = sys.argv[1] if len(sys.argv) > 1 else "silver"; OUT = sys.argv[2] if len(sys.argv) > 2 else f"/tmp/sfx_{MD}.wav"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); await pg.goto(URL); await pg.wait_for_timeout(800)
        ids = await pg.evaluate("__retro._internals.sfxList()"); out = []
        print(f"{MD}\n{'sound':18s} {'heard':>7s}  peak  loud   bright  side")
        for i in ids + ["wind"]:
            d = np.array(await pg.evaluate(f"__retro._internals.sfxChain('{i}','{MD}')"))
            m = d.mean(0); pk = abs(d).max(); idx = np.nonzero(abs(m) > pk * .003)[0]; n = idx[-1] + 1
            w = 2400; e = np.sqrt(np.convolve(m ** 2, np.ones(w) / w, "same").max()); f = abs(np.fft.rfft(m[:n])) ** 2; fr = np.fft.rfftfreq(n, 1 / 48000)
            print(f"{i:18s} {n / 48:5.0f} ms  {pk:.2f}  {20 * np.log10(e + 1e-9):5.1f}  {(f * fr).sum() / f.sum():5.0f}  {abs(d[0] - d[1]).max() / pk:.2f}")
            out.append(np.hstack([d[:, :n], np.zeros((2, 48000 * 35 // 100))]))
        a = np.clip(np.hstack(out) * .9, -1, 1)
        with wave.open(OUT, "w") as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(48000); w.writeframes((a.T * 32767).astype("<i2").tobytes())
        print(OUT); await b.close()
asyncio.run(main())
