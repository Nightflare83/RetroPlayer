"""Bake realistic material textures for the Retro Player concept.
All textures are made at 3x the design size so they stay sharp on Retina screens."""
import numpy as np, cv2, os, sys

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tex")
os.makedirs(OUT, exist_ok=True) if __name__ == "__main__" else None
rng = np.random.default_rng(7)
S = 3


def save(name, img):
    img = np.clip(img, 0, 255).astype(np.uint8)
    if img.ndim == 3 and img.shape[2] == 3:
        img = img[:, :, ::-1]
    elif img.ndim == 3 and img.shape[2] == 4:
        img = img[:, :, [2, 1, 0, 3]]
    cv2.imwrite(os.path.join(OUT, name), img, [cv2.IMWRITE_WEBP_QUALITY, 92] if name.endswith(".webp") else [])


def fbm(h, w, scale, octaves=5, seed=0):
    """Smooth value noise (sum of upscaled random grids)."""
    r = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        gh, gw = max(2, int(h / scale * 2 ** o) + 2), max(2, int(w / scale * 2 ** o) + 2)
        g = r.random((gh, gw), dtype=np.float32)
        out += amp * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC)
        tot += amp
        amp *= 0.5
    return out / tot


def dither(img):
    return img + rng.normal(0, 0.9, img.shape).astype(np.float32)


# ------------------------------------------------------------------ brushed aluminium
def brushed(w, h, base=(206, 210, 214), dark=False, name="alu"):
    W, H = w * S, h * S
    # anisotropic streaks: noise stretched hard along x
    n = rng.normal(0, 1, (H, W)).astype(np.float32)
    streak = cv2.GaussianBlur(n, (0, 0), sigmaX=60, sigmaY=0.35)
    streak2 = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), sigmaX=8, sigmaY=0.3)
    streak = streak / (streak.std() + 1e-6) * 0.6 + streak2 / (streak2.std() + 1e-6) * 0.4
    # broad sheen: light from the top left falls off to the bottom right; a soft vertical band
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    sheen = 1.0 - 0.10 * (yy / H) - 0.05 * (xx / W)
    band = np.exp(-((xx / W - 0.28) ** 2) / 0.05) * 0.035
    low = (fbm(H, W, 220 * S, 3, 3) - 0.5) * 0.05
    lum = sheen + band + low + streak * (0.022 if not dark else 0.03)
    img = np.stack([lum * c for c in base], -1)
    save(name + ".webp", dither(img))


# ------------------------------------------------------------------ walnut
def walnut(w, h, name="walnut", vertical=True, seed=11):
    W, H = w * S, h * S
    r = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u, v = (yy, xx) if vertical else (xx, yy)   # u along the grain, v across
    L = H if vertical else W
    # growth rings: long, nearly parallel bands that drift and occasionally arch
    drift = (fbm(H, W, 520 * S, 3, seed) - 0.5) * 46 * S
    arch = 26 * S * np.exp(-(((u / L) - 0.62) ** 2) / 0.02) * np.clip(1 - np.abs(v - 0.55 * (W if not vertical else H)) / (90 * S), 0, 1)
    across = v + drift + arch * 0.6
    # irregular ring widths: a random sequence of widths, mapped through a lookup
    lo, hi = float(across.min()) - 10, float(across.max()) + 10
    widths = r.uniform(7 * S, 30 * S, 400)
    edges = lo + np.concatenate([[0], np.cumsum(widths)])
    ringf = np.interp(across, edges, np.arange(len(edges))).astype(np.float32)
    ringf += (fbm(H, W, 60 * S, 3, seed + 2) - 0.5) * 0.18
    ring = ringf - np.floor(ringf)
    late = np.clip((ring - 0.55) / 0.45, 0, 1)
    late = late ** 1.8 * 0.6
    # some rings are darker than others (seasons differ)
    ring_tone = r.uniform(0.85, 1.12, len(edges) + 2)[np.clip(np.floor(ringf).astype(int), 0, len(edges) + 1)]
    # long colour streaks along the grain and fine fibres
    def along(sig_a, sig_c, sd):
        n = np.random.default_rng(sd).normal(0, 1, (H, W)).astype(np.float32)
        b = cv2.GaussianBlur(n, (0, 0), sigmaX=(sig_c if vertical else sig_a), sigmaY=(sig_a if vertical else sig_c))
        return b / (b.std() + 1e-6)
    streak = along(80 * S, 3 * S, seed + 3)
    fib = along(10, 0.45, seed + 4)
    pores = (r.random((H, W)) > 0.9982).astype(np.float32)
    pores = cv2.GaussianBlur(pores, (0, 0), sigmaX=(0.5 if vertical else 3.5), sigmaY=(3.5 if vertical else 0.5))
    pores = np.clip(pores * 7, 0, 1)
    early = np.array([104, 68, 42], np.float32)
    latec = np.array([66, 41, 25], np.float32)
    col = early[None, None] * (1 - late[..., None]) + latec[None, None] * late[..., None]
    col *= (ring_tone * (1 + streak * 0.07 + fib * 0.035))[..., None]
    col *= (1 - pores * 0.35)[..., None]
    # oiled finish: a soft broad highlight from the top-left light
    sheen = np.exp(-(((xx / W) - 0.3) ** 2) / 0.10 - (((yy / H) - 0.2) ** 2) / 0.35)
    col = col * (0.9 + 0.16 * sheen[..., None]) + 14 * sheen[..., None] ** 3
    save(name + ".webp", dither(col))


# ------------------------------------------------------------------ matte injection-moulded plastic
def plastic(w, h, base=(222, 217, 207), name="plastic"):
    W, H = w * S, h * S
    # fine stipple (moulding texture) lit from the top left: emboss of a blurred noise field
    n = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 1.1)
    gx = cv2.Sobel(n, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(n, cv2.CV_32F, 0, 1, ksize=3)
    light = -(gx * 0.7 + gy * 0.7)
    light /= light.std() + 1e-6
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    shade = 1.0 - 0.06 * (yy / H) - 0.03 * (xx / W) + (fbm(H, W, 260 * S, 2, 9) - 0.5) * 0.02
    lum = shade + light * 0.018
    img = np.stack([lum * c for c in base], -1)
    save(name + ".webp", dither(img))


# ------------------------------------------------------------------ spun-metal knob face (RGBA)
def spun(d, name="spun", base=(214, 218, 222), brass=False):
    D = d * S
    yy, xx = np.mgrid[0:D, 0:D].astype(np.float32)
    cx = cy = (D - 1) / 2
    dx, dy = xx - cx, yy - cy
    r = np.sqrt(dx ** 2 + dy ** 2) / (D / 2)
    a = np.arctan2(dy, dx)
    # concentric machining rings
    rn = rng.normal(0, 1, D * 2).astype(np.float32)
    rn = np.convolve(rn, np.ones(3) / 3, "same")
    rings = rn[np.clip((r * D).astype(int), 0, D * 2 - 1)]
    # anisotropic reflection: bright "bow-tie" lobes facing the light (top-left) and opposite
    lobe = 0.5 + 0.5 * np.cos(2 * (a - np.deg2rad(-135)))
    lobe = lobe ** 3
    lum = 0.80 + 0.22 * lobe - 0.08 * r + rings * 0.018
    col = np.stack([lum * c for c in base], -1)
    if brass:
        col = np.stack([lum * c for c in (222, 186, 118)], -1)
    alpha = np.clip((1 - r) * D / 2 * 1.0, 0, 1) * 255
    img = np.concatenate([col, alpha[..., None]], -1)
    save(name + ".webp", img)


def knurl(d, name="knurl"):
    """dark knurled skirt ring (RGBA)"""
    D = d * S
    yy, xx = np.mgrid[0:D, 0:D].astype(np.float32)
    c = (D - 1) / 2
    dx, dy = xx - c, yy - c
    r = np.sqrt(dx ** 2 + dy ** 2) / (D / 2)
    a = np.arctan2(dy, dx)
    teeth = 0.5 + 0.5 * np.cos(a * 90)
    light = 0.5 + 0.5 * np.cos(a - np.deg2rad(-135))
    lum = 26 + 38 * teeth * (0.4 + 0.6 * light) + 30 * light * (r > 0.97)
    col = np.stack([lum, lum * 1.01, lum * 1.03], -1)
    alpha = np.clip((1 - r) * D / 2, 0, 1) * 255
    save(name + ".webp", np.concatenate([col, alpha[..., None]], -1))


if __name__ == "__main__":
    knurl(120)
    brushed(720, 250, name="alu")
    brushed(620, 230, base=(70, 72, 76), dark=True, name="anod")
    walnut(40, 240, name="walnut_side", vertical=True)
    walnut(720, 250, name="walnut_top", vertical=False, seed=19)
    plastic(620, 230, name="plastic")
    plastic(720, 250, base=(52, 53, 55), name="plastic_dark")
    spun(120, name="spun")
    spun(120, name="spun_brass", brass=True)
    print(sorted((f, os.path.getsize(os.path.join(OUT, f))) for f in os.listdir(OUT)))
