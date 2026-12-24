"""The decks as real 3D models (Blender's Cycles, through the bpy module).
Every light of the studio is rendered as its own picture ("light groups"), so the player can mix them again later:
that is what the 3D mode's settings do. Coordinates are the engine's own units (560 x 250, 1.2 to a millimetre).

    python scene.py model=black84|silver|bauhaus|dat [form=S|L|Z] job=... out=file.exr [scale=4] [spp=96]

base.py: materials and shapes. black84.py, silver.py, bauhaus.py, dat.py: the decks. forms.py: the pocket, the tuner and
the strip of all four. cassette.py: the compact cassettes
(shared by three of them). light.py: the lamps, the camera, the render. Jobs of a deck: A keys up, door taken away;
B keys pressed, door closed on an empty bay; mask, irr (the light that falls on a print), knob, cap, and the Technix's
own. Jobs of the cassettes: shell, shellT, inside, pack, hub, heads, pinch, irrcas. See render.sh and pack.py."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,HERE)
from layout import L as LAYOUT
args=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a); MODEL=args.get('model','black84'); FORM=args.get('form',''); LAY=LAYOUT[MODEL+FORM]
def run(n): exec(compile(open(HERE+n).read(),n,'exec'),globals())
run('base.py')
if FORM: run('forms.py')
elif BODY or MODEL=='dat': run(MODEL+'.py')
if MODEL!='dat' and not FORM: run('cassette.py')
run('light.py')
