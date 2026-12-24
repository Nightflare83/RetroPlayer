"""Where things are on each deck, in the engine's units: shared by the models (scene.py) and by pack.py.
cas: how far this deck's cassette lies from Vectonic's (the cassette's own pictures are rendered once, in Vectonic's place).
keys: the strips of the front that are also kept with every key pressed. door: the closed door. dark: windows whose light is
drawn by the player and not kept. two: painted, not anodised; what the paint scatters is kept apart from what it mirrors."""
OZ_KEYS=[('eject',34),('rew',42),('stop',42),('play',58),('pause',42),('ff',42),('heart',32)]
DT_KEYS=[('power',16,28),('eject',49,28),('rew',90,33),('ff',128,33),('stop',166,33),('play',204,45),('pause',254,33),('heart',292,30)]
# the Technix's transport and its cassette are made at 1.2 units to a millimetre; in the deck they stand BAY[0] times as large
# at BAY[1], BAY[2] (as in engine.js): 1.4 to a millimetre
BAY=(1.17,-4.38,-6.38); bay=lambda x,y:(BAY[1]+x*BAY[0],BAY[2]+y*BAY[0]); bayR=lambda x,y,w,h:(*bay(x,y),w*BAY[0],h*BAY[0]); DT_WIN=(14,14,206,140)
L={
'black84':dict(cas=(0,0),keys=[(230,150,318,44),(16,210,72,26),(230,207,318,28),(394,8,150,24)],door=(15,39,210,156),dark=[(236.5,42.5,305,91)],bulbs=[(72,49.5),(168,49.5)]),
'silver':dict(cas=(11,0),keys=[(18,192,322,48),(254,146,200,32),(394,8,150,24),(479,86,18,32)],door=(18,38,226,156),dark=[(256.5,108.5,197,17)],bulbs=[(82,50),(180,50)],knob=(462,126,76,76),knobN=(5.,4),cap=(410.5,209.5,19,17)),
'bauhaus':dict(cas=(198,-15),keys=[(218,197,200,42),(380,8,150,24),(180,18,16,16)],door=(218,34,200,138),dark=[],bulbs=[],two=1,knob=(459,56,72,72),knobN=(7.5,5),cap=(483,159.3,24,17)),
'dat':dict(cas=(0,0),keys=[(12,179,314,31),(12,219,252,21),(268,218,150,25)],door=None,dark=[(256,2,302,176)],bulbs=[],win=bayR(*DT_WIN),gears=bayR(173,81,28,41),motor=bayR(30,99,26,26)),
}
# the DAT cassette in the Technix: millimetres, 1.2 units each, its corner at x, y
DAT=dict(K=1.2,W=73,H=54,x=117-73*.6,y=20,hubs=[(21.2,25.2),(51.8,25.2)],win=(12.4,19.2,48.2,13.6),lab=(4.6,2.4,63.8,14.8),lid=44.2,zF=-5.,DK=.56)
DAT_RECT=(DAT['x']-3,DAT['y']-3,73*1.2+6,54*1.2+6)
DAT_POST=[[(93,80),(80,97),(90.3,119.7)],[(141,80),(158,94),(143.7,119.7)]]; DAT_CAP=(159.5,102); DAT_DRUM=(117,118,18)
# ---- the three other sizes (forms.py). Small (S) and large (L): eight machines of their own, said once in engine.js
# (FORMDEF); the strip (Z) is one layout for all four, what differs is each player's own way of making keys and windows
import json,re,os
_e=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','engine.js')).read()
FORMDEF=json.loads(re.search(r'/\*FORMDEF\*/(.*?)/\*END\*/',_e,re.S).group(1))
def form(md,f):
    vf=md in('black84','dat'); lo=md=='bauhaus'; F=FORMDEF.get(md+f); R={'S':16,'L':16,'Z':9}[f] if lo else 2.4
    g=dict(W=410,H=44,R=R,btn=[],wells=[],keys_=[],pads=[],vol=[],knobs=[],wins=[],met=[],beds=[],edge=None,dial=None,seek=None,logo=None,lamps=[],card=None,grille=None,strip=None,bare=None,led=vf,two=1 if lo else None,cas=(0,0),door=None,bulbs=[],rec=None)
    if f=='Z':
        x=264
        for n,w in (('playpause',32),('ff',22)): g['keys_'].append((n,x,16 if vf else 15 if md=='silver' else 13,w,18)); x+=w+(3 if md=='silver' else 5)
        zx=FORMDEF['zx'][md]; g['wins']=[(zx,10,252-zx,24)]; g['lamps']=[('playpause',280,7.6)] if md=='silver' else [('playpause',280,6.5)] if lo else []; g['wells']=[(333,13,64,18,3)]; g['btn']=[(336+20*i,15,18,0) for i in range(3)]
        x0,y0,x1=g['keys_'][0][1],g['keys_'][0][2],g['keys_'][-1][1]+22
        g['beds']=[(x0-3,y0-3,x1-x0+6,24,2.5)] if md=='silver' else [(x0-4,y0-9.5,x1-x0+8,31,3)] if md=='black84' else []
    else:
        for k in ('W','H','logo','edge','seek','grille','strip','bare','knobs','rec','arm','card'): g[k]=F.get(k)
        # the six small buttons in one well, NOW and RADIO in another (FORM_BTN and formWell in engine.js): x, y, width, has a lamp
        x,y=F['tools']; g['wells'].append((x-3,y-2,129,18,3)); g['btn']+=[(x+d,y,w,l) for d,w,l in ((0,20,1),(21,20,1),(42,20,1),(64,18,0),(86,18,0),(105,18,0))]
        if F.get('tune'): x,y=F['tune']; g['wells'].append((x-3,y-2,108,18,3)); g['btn']+=[(x,y,56,1),(x+58,y,44,1)]; 
        g['lamps']=[tuple(l) for l in F.get('lamps',[])]; g['led']=vf and not F.get('noled'); g['met']=F.get('met',[]); g['wins']=[tuple(w) for w in F.get('wins',[])]; inw=lambda r:any(r[0]>=w[0] and r[1]>=w[1] and r[0]+r[2]<=w[0]+w[2] and r[1]+r[3]<=w[1]+w[3]+3 for w in g['wins'])
        if F.get('dial') and not inw(F['dial']): g['dial']=tuple(F['dial'])
        g['keys_']=[tuple(k) for k in F['keys']]; g['vol']=[tuple(k) for k in F.get('vol',[])]; g['pads']=[tuple(k[:5]) for k in F.get('pads',[])]; g['beds']=[tuple(b) for b in F['beds']]
        if F.get('seek'): g['cap']=(F['seek'][0]+6-7-2.5,F['seek'][1]-3-2.5,19,17)
        if F.get('arm'): x,y,l=F['arm']; g['armR']=(x-22,y-18,44,l+34)
        if F.get('win'):
            # the cassette's window: cs is where the cassette lies in it, x, y and units to a millimetre
            x,y,w,h=F['win']; k=F['cas']; cw,ch=(73,54) if md=='dat' else (100.4,63.8); g['cs']=(x+(w-cw*k)/2,y+(h-ch*k)/2,k); g['win']=(x,y,w,h)
            if md!='dat': g['door']=(x-2,y-2,w+4,h+4); g['bulbs']=[(x+w*.27,y+9),(x+w*.73,y+9)]
    # what is kept with the keys pressed too: the keys with their lamps, the volume keys, the small buttons
    s=[]; groups=[k for k in (g['keys_'],g['pads'],g['vol']) if k]
    for ks in groups:
        x0=min(k[1] for k in ks); x1=max(k[1]+k[3] for k in ks); y0=min(k[2] for k in ks); y1=max(k[2]+k[4] for k in ks); up=11 if g['led'] and ks is not g['vol'] else 5
        if ks is g['keys_'] and g['lamps']: up=max(up,y0-min(l[2] for l in g['lamps'])+5)
        s.append((x0-6,y0-up,x1-x0+12,y1-y0+up+6))
    for w in g['wells']: s.append((w[0]-2,w[1]-2,w[2]+4,w[3]+4))
    g['keys']=[(round(a),round(b),round(c),round(d)) for a,b,c,d in s]
    kp=lambda d:round(d/2+6); g['knobR']=[(x-kp(d),y-kp(d),2*kp(d),2*kp(d)) for x,y,d in g['knobs']] if md!='dat' else []; g['knobN']=(7.5,5) if lo else (5.,4)
    g['dark']=[(x+.5,y+.5,w-1,h-1) for x,y,w,h in [*g['wins'],*([g['dial']] if g['dial'] else [])]] if not lo and not g['bare'] else []
    return g
for _m in ('black84','silver','bauhaus','dat'):
    for _f in 'SLZ': L[_m+_f]=form(_m,_f)
# the settings drawer's pieces (forms.py, form U): an empty well, a key in its well, the same key pressed. studio.js stretches
# them round the words (nine slices), over the plain panel (P.exr)
UI=dict(W=220,H=44,cas=(0,0),door=None,bulbs=[],well=[(10,10,60,24),(80,10,60,24),(150,10,60,24)],key=[(81.5,11.5,57,21),(151.5,11.5,57,21)])
for _m in ('black84','silver','bauhaus','dat'): L[_m+'U']=dict(UI,two=1 if _m=='bauhaus' else None,ui=1); L[_m+'P']=dict(W=664,H=170,cas=(0,0),door=None,bulbs=[],two=1 if _m=='bauhaus' else None,ui=1)
