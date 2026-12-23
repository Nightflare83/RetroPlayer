"""Where things are on each deck, in the engine's units: shared by the models (scene.py) and by pack.py.
cas: how far this deck's cassette lies from Vectonic's (the cassette's own pictures are rendered once, in Vectonic's place).
keys: the strips of the front that are also kept with every key pressed. door: the closed door. dark: windows whose light is
drawn by the player and not kept. two: painted, not anodised; what the paint scatters is kept apart from what it mirrors."""
OZ_KEYS=[('eject',34),('rew',42),('stop',42),('play',58),('pause',42),('ff',42),('heart',32)]
DT_KEYS=[('power',16,30),('eject',51,30),('rew',95,38),('ff',138,38),('stop',181,38),('play',224,52),('pause',281,38),('heart',324,34)]
L={
'black84':dict(cas=(0,0),keys=[(228,150,316,44),(16,210,72,26),(230,210,314,26),(380,8,150,24)],door=(15,39,210,156),dark=[(236.5,42.5,305,91)],bulbs=[(72,49.5),(168,49.5)]),
'silver':dict(cas=(11,0),keys=[(18,200,322,40),(254,146,200,32),(380,8,150,24),(472,86,18,32)],door=(18,38,226,156),dark=[(256.5,108.5,197,17)],bulbs=[(82,50),(180,50)],knob=(462,126,76,76),knobN=(5.,4),cap=(410.5,209.5,19,17)),
'bauhaus':dict(cas=(198,-15),keys=[(218,202,200,34),(380,8,150,24),(180,18,16,16)],door=(218,34,200,138),dark=[],bulbs=[],two=1,knob=(450,56,72,72),knobN=(7.5,5),cap=(474,145.5,24,17)),
'dat':dict(cas=(0,0),keys=[(12,171,350,38),(12,218,262,20),(280,217,150,24)],door=None,dark=[(222,2,336,165)],bulbs=[],win=(14,14,206,140),gears=(173,81,28,41),motor=(30,99,26,26)),
}
# the DAT cassette in the Technix: millimetres, 1.2 units each, its corner at x, y
DAT=dict(K=1.2,W=73,H=54,x=117-73*.6,y=20,hubs=[(21.2,25.2),(51.8,25.2)],win=(12.4,19.2,48.2,13.6),lab=(4.6,2.4,63.8,14.8),lid=44.2,zF=-5.,DK=.56)
DAT_RECT=(DAT['x']-3,DAT['y']-3,73*1.2+6,54*1.2+6)
DAT_POST=[[(93,80),(80,97),(90.3,119.7)],[(141,80),(158,94),(143.7,119.7)]]; DAT_CAP=(159.5,102); DAT_DRUM=(117,118,18)
# ---- the three smaller sizes (forms.py): S pocket, L tuner, Z strip. One layout for all four players, as the engine has
# it (pocketOf, tunerOf, stripOf); what differs is each player's own way of making keys, windows and knobs
# the pocket (S) and the tuner (L): eight designs, said once in engine.js (FORMDEF); the strip (Z) is one layout for all four
import json,re,os
_e=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','engine.js')).read()
FORMDEF=json.loads(re.search(r'/\*FORMDEF\*/(.*?)/\*END\*/',_e,re.S).group(1))
def form(md,f):
    vf=md in('black84','dat'); lo=md=='bauhaus'; F=FORMDEF.get(md+f); R={'S':16,'L':16,'Z':9}[f] if lo else 2.4
    g=dict(W=410,H=44,R=R,btn=[],wells=[],keys_=[],pads=[],vol=[],knobs=[],lamps=[],disp=[],met=[],beds=[],edge=None,dial=None,seek=None,logo=None,glass=None,grille=None,strip=None,led=vf,two=1 if lo else None,cas=(0,0),door=None,bulbs=[])
    def tools(x,y): g['wells']+=[(x-3,y-2,92,18,3),(x+96,y-2,44,18,3)]; g['btn']+=[(x+22*i,y,20,1) for i in range(3)]+[(x+68,y,18,0),(x+99,y,18,0),(x+119,y,18,0)]
    if f=='Z':
        x=264
        for n,w in (('playpause',32),('ff',22)): g['keys_'].append((n,x,16 if vf else 13,w,18)); x+=w+(3 if md=='silver' else 5)
        g['disp']=[(9,10,243,24)]; g['wells']=[(333,13,64,18,3)]; g['btn']=[(336+20*i,15,18,0) for i in range(3)]
        x0,y0,x1=g['keys_'][0][1],g['keys_'][0][2],g['keys_'][-1][1]+22
        g['beds']=[(x0-3,y0-3,x1-x0+6,24,2.5)] if md=='silver' else [(x0-4,y0-9.5,x1-x0+8,31,3)] if md=='black84' else []
    else:
        g['W'],g['H']=F['W'],F['H']; tools(*F['tools'])
        for k in ('dial','np','edge','seek','glass','grille','strip'): g[k]=F.get(k)
        g['bare']=F.get('bare'); g['led']=vf and not F.get('noled'); g['met']=F.get('met',[]); g['disp']=[F['disp']] if F.get('disp') else []; g['logo']=F['logo']
        g['keys_']=[tuple(k) for k in F['keys']]; g['vol']=[tuple(k) for k in F.get('vol',[])]; g['pads']=[tuple(k[:5]) for k in F.get('pads',[])]; g['beds']=[tuple(b) for b in F['beds']]; g['knobs']=F['knobs']
        if F.get('seek'): g['cap']=(F['seek'][0]+6-7-2.5,F['seek'][1]-3-2.5,19,17)
        if F.get('src'): x,y=F['src']; a,b=(4,10) if lo else (1,9.5); g['lamps']=[(x+a,y+b+14*i) for i in range(4)]
        if F.get('play'): x,y=F['play']; g['lamps'].append((x+4,y+6) if lo else (x+7,y+6))
        if F.get('tune'):
            x,y=F['tune']
            if F.get('nowOnly'): g['wells'].append((x+41,y-2,106,18,3))
            else: g['wells'].append((x-3,y-2,150,18,3)); g['btn']+=[(x,y,18,0),(x+20,y,18,0)]
            g['btn']+=[(x+44,y,46,1),(x+94,y,50,1)]
    # what is kept with the keys pressed too: the keys with their lamps, the volume keys, the small buttons, the lamps
    s=[]; groups=[k for k in (g['keys_'],g['pads'],g['vol']) if k]
    for ks in groups:
        x0=min(k[1] for k in ks); x1=max(k[1]+k[3] for k in ks); y0=min(k[2] for k in ks); y1=max(k[2]+k[4] for k in ks); up=11 if g['led'] and ks is not g['vol'] else 5
        s.append((x0-6,y0-up,x1-x0+12,y1-y0+up+6))
    for w in g['wells']: s.append((w[0]-2,w[1]-2,w[2]+4,w[3]+4))
    if g['lamps']: xs=[l[0] for l in g['lamps']]; ys=[l[1] for l in g['lamps']]; s.append((min(xs)-9,min(ys)-9,max(xs)-min(xs)+18,max(ys)-min(ys)+18))
    g['keys']=[(round(a),round(b),round(c),round(d)) for a,b,c,d in s]
    kp=lambda d:round(d/2+6); g['knobR']=[(x-kp(d),y-kp(d),2*kp(d),2*kp(d)) for x,y,d in g['knobs']] if md!='dat' else []; g['knobN']=(7.5,5) if lo else (5.,4)
    dk=[g['glass']] if g['glass'] else [*g['disp'],*[g[k] for k in ('dial','np') if g.get(k)]]
    g['dark']=[(x+.5,y+.5,w-1,h-1) for x,y,w,h in dk] if not lo else []
    if md=='dat' and f!='Z': g['dark']=[(x+.5,y+.5,w-1,h-1) for x,y,w,h in dk[:2]]
    return g
for _m in ('black84','silver','bauhaus','dat'):
    for _f in 'SLZ': L[_m+_f]=form(_m,_f)
# the settings drawer's pieces (forms.py, form U): an empty well, a key in its well, the same key pressed. studio.js stretches
# them round the words (nine slices), over the plain panel (P.exr)
UI=dict(W=220,H=44,cas=(0,0),door=None,bulbs=[],well=[(10,10,60,24),(80,10,60,24),(150,10,60,24)],key=[(81.5,11.5,57,21),(151.5,11.5,57,21)])
for _m in ('black84','silver','bauhaus','dat'): L[_m+'U']=dict(UI,two=1 if _m=='bauhaus' else None,ui=1); L[_m+'P']=dict(W=664,H=170,cas=(0,0),door=None,bulbs=[],two=1 if _m=='bauhaus' else None,ui=1)
