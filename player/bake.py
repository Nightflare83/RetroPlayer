"""Macro textures for Retro Player. Shipped at 2x design size; fine grain is added
at run time at the screen's own pixel size, so these can stay moderate."""
import sys, os, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake_base as B
import os
HERE = os.path.dirname(os.path.abspath(__file__))

B.OUT = os.path.join(HERE, "tex")
B.S = 2
rng = np.random.default_rng(23)


def enamel(w, h, base=(233, 225, 207), name="enamel"):
    """Baked enamel paint over steel: glossy, with a soft orange-peel ripple."""
    S = B.S
    W, H = w * S, h * S
    n = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 1.6 * S)
    gx = cv2.Sobel(n, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(n, cv2.CV_32F, 0, 1, ksize=3)
    light = -(gx + gy)
    light /= light.std() + 1e-6
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    shade = 1.0 - 0.05 * (yy / H) - 0.03 * (xx / W)
    lum = shade + light * 0.0045
    img = np.stack([lum * c for c in base], -1)
    B.save(name + ".webp", B.dither(img))


if __name__ == "__main__":
    B.brushed(720, 250, name="alu")
    B.brushed(720, 250, base=(222, 205, 172), name="champ")
    B.brushed(720, 250, base=(60, 62, 66), dark=True, name="anod")
    B.plastic(720, 250, base=(50, 51, 53), name="plastic_dark")
    B.walnut(720, 280, name="walnut", vertical=False, seed=19)
    enamel(720, 250)
    B.spun(120, name="spun")
    B.spun(120, name="spun_brass", brass=True)
    B.spun(120, name="spun_dark", base=(92, 95, 100))
    for f in ("champ", "plastic_dark", "walnut", "enamel", "spun_brass"):      # no player uses these any more; they are drawn all the same, so that
        os.remove(os.path.join(B.OUT, f + ".webp"))                            # the chance in the others falls as it did
    for f in sorted(os.listdir(B.OUT)):
        print(f, os.path.getsize(os.path.join(B.OUT, f)))
