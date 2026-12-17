"""Draws the 1024 px app icon: a brushed-aluminium deck face with a cassette window and amber light."""
import cairocffi as cairo, math, numpy as np, cv2, os
S = 1024
surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); c = cairo.Context(surf)
def rrect(x, y, w, h, r):
    c.new_sub_path(); c.arc(x+w-r, y+r, r, -math.pi/2, 0); c.arc(x+w-r, y+h-r, r, 0, math.pi/2)
    c.arc(x+r, y+h-r, r, math.pi/2, math.pi); c.arc(x+r, y+r, r, math.pi, 1.5*math.pi); c.close_path()
# body (Apple icon grid: 824 px square, 185 px radius, centred)
M = 100; W = S - 2*M
c.save(); rrect(M, M+8, W, W, 185); c.set_source_rgba(0, 0, 0, .35); c.fill(); c.restore()
rrect(M, M, W, W, 185); c.save(); c.clip()
g = cairo.LinearGradient(0, M, 0, M+W); g.add_color_stop_rgb(0, .86, .87, .88); g.add_color_stop_rgb(1, .62, .64, .66); c.set_source(g); c.paint()
rng = np.random.default_rng(3)
for i in range(900):   # brushing
    y = M + rng.random()*W; a = rng.random()*.06
    c.set_source_rgba(1, 1, 1, a) if rng.random() < .5 else c.set_source_rgba(0, 0, 0, a*.8)
    c.set_line_width(rng.random()*1.6+.4); c.move_to(M, y); c.line_to(M+W, y); c.stroke()
sh = cairo.LinearGradient(M, 0, M+W, 0)
for o, a in [(0, 0), (.22, .22), (.4, 0), (.75, .14), (1, 0)]: sh.add_color_stop_rgba(o, 1, 1, 1, a)
c.set_source(sh); c.paint()
c.restore()
# cassette window
x0, y0, w0, h0 = 205, 250, 614, 380
rrect(x0, y0, w0, h0, 34); c.set_source_rgb(.07, .07, .08); c.fill()
rrect(x0+40, y0+40, w0-80, h0-80, 18); c.set_source_rgb(.93, .91, .86); c.fill()
c.rectangle(x0+40, y0+96, w0-80, 26); c.set_source_rgb(.95, .55, .16); c.fill()
rrect(x0+120, y0+150, w0-240, 140, 60); c.set_source_rgb(.2, .14, .1); c.fill()
for cx in (x0+210, x0+w0-210):
    c.arc(cx, y0+220, 52, 0, 2*math.pi); c.set_source_rgb(.95, .94, .9); c.fill()
    c.arc(cx, y0+220, 24, 0, 2*math.pi); c.set_source_rgb(.08, .08, .08); c.fill()
    for k in range(6):
        a = k*math.pi/3; c.move_to(cx, y0+220); c.arc(cx, y0+220, 26, a-.18, a+.18); c.close_path(); c.set_source_rgb(.95, .94, .9); c.fill()
# glass glare
c.save(); rrect(x0, y0, w0, h0, 34); c.clip()
c.move_to(x0, y0); c.line_to(x0+w0*.55, y0); c.line_to(x0+w0*.25, y0+h0); c.line_to(x0, y0+h0); c.close_path()
c.set_source_rgba(1, 1, 1, .08); c.fill(); c.restore()
# keys and amber lamp
for i in range(4):
    rrect(205 + i*162, 690, 140, 80, 10); c.set_source_rgb(.78, .79, .8); c.fill()
    c.rectangle(205 + i*162, 750, 140, 20); c.set_source_rgba(0, 0, 0, .18); c.fill()
glow = cairo.RadialGradient(790, 196, 0, 790, 196, 60); glow.add_color_stop_rgba(0, 1, .66, .26, .7); glow.add_color_stop_rgba(1, 1, .66, .26, 0)
c.set_source(glow); c.paint()
c.arc(790, 196, 17, 0, 2*math.pi); c.set_source_rgb(1, .7, .3); c.fill()
c.arc(785, 191, 6, 0, 2*math.pi); c.set_source_rgba(1, 1, 1, .9); c.fill()
surf.write_to_png('icon.png')
print(os.path.getsize('icon.png'))
