"""Lohr tc 600: a pressed steel case in thick enamel, as Braun made them around 1960 (run by scene.py). Everything
painted is rendered twice, white and black (paint=w|k): the difference is what the paint scatters, which takes the
colourway's colour; what the black one shows is what it mirrors, which has none."""
enam=satin('enamel',PAINT,.34,.46,Coat_Weight=.7,Coat_Roughness=.13); pl=satin('plast',PAINT,.40,.42); ply=satin('playk',PAINT,.36,.46)
greyM=satin('grey',(.17,.168,.16),.42,.4); darkP=satin('darkp',(.020,.0205,.0195),.40,.45); capP=satin('capp',PAINT,.38,.44)
win=(220,36,196,134,5.6); lvl=(223,177.5,118,17,2.2); tm=(354,178.5,58,15,2.5); disc=(495,92); hl=(401.5,203.4); wells=[(385,12,92,18,3),(484,12,44,18,3)]
keys_=[(222+33.4*i,209,25,25,2.0) for i in range(6)]; slots=[(462,164,66,8,4),(462,210,66,8,4)]; lampP=(188,26); gc=(118,142)
R0=16; T=.9; E0=4.0
# the case: a flat sheet, every edge rolled as pressed steel is
holes_g=[]
for k in range(12):
    r=6.4*k; n=1 if k==0 else 6*k
    for i in range(n): a=2*pi*i/n; holes_g.append((gc[0]+r*cos(a),gc[1]+r*sin(a)))
boxes=[(win,1.2),*[(w,.8) for w in wells],(grow(lvl,1.6),.5),(grow(tm,2.0),.5),*[(k,.8) for k in keys_],*[(s_,.7) for s_ in slots]]
hr=1.62; ht=.42
sheet('top',rr(E0,E0,W-2*E0,H-2*E0,R0-E0,36),[rr(*grow(b,t),10) for b,t in boxes]+[circ(x,y,hr+ht,20) for x,y in holes_g]+[circ(*lampP,3.4+.5,40),circ(*hl,2.75,32),rr(disc[0]-34.1,disc[1]-34.1,68.2,68.2,34.099,36)],enam)
lips('lipb',[(0,0,W,H,R0)],E0/1.25,20,enam,outer=True,n=12)
for b,t in boxes: lips('lipb',[b],t,3.0,enam,n=7)
lips('lipb',[(x-hr,y-hr,2*hr,2*hr,hr-.001) for x,y in holes_g],ht,1.5,enam,n=4)
lips('lipb',[(hl[0]-2.35,hl[1]-2.35,4.7,4.7,2.349)],.4,2,enam,n=5)
lips('lipb',[(lampP[0]-3.4,lampP[1]-3.4,6.8,6.8,3.399),(disc[0]-33.2,disc[1]-33.2,66.4,66.4,33.199)],.7,3,enam,n=7)
# the loudspeaker's cloth, close behind the holes, as in the pocket radio: seen straight on, it is what shows that they go in
# (light falls through each hole onto one side of it)
lathe('cone',*gc,[(76,-3.6),(74,-4.3),(.1,-4.3)],satin('cone',(.052,.051,.047),.9,.2),96,60)
box('chassis',4,4,W-8,H-8,-60,-34,wellM,.5,8)
def well(w,d,m=None,t=0): recess('well',*grow(w,t),-d,-1.2,m or wellM)
[well(w,3.4,enam) for w in wells]; [well(k,9) for k in keys_]; [well(s_,4.2,greyM) for s_ in slots]
btns(385,12,pl)
dz=-2.0 if DOWN else 0
for i,k in enumerate(keys_): cap('pkey' if i==1 else 'key',k[0]+.45,k[1]+.45,k[2]-.9,k[3]-.9,1.6,-8,1.9+dz,ply if i==1 else pl,1.0,.75)
# the level meter's scale and the liquid crystal, each a card under a window
recess('mbox',*lvl,-5,-.6,greyM); plate('lcdf',rr(*grow(lvl,1.7)),[rr(*lvl)],-3,.35,darkP,.5,4); pane('card',lvl[0],lvl[1],lvl[2],lvl[3],-3.6,cardM); pane('mglass',lvl[0]-.3,lvl[1]-.3,lvl[2]+.6,lvl[3]+.6,-.9,filt)
plate('lcdf',rr(*grow(tm,2.1)),[rr(*tm)],-3,.35,darkP,.5,4); pane('card',*tm[:4],-2.0,cardM); pane('mglass',tm[0]-.3,tm[1]-.3,tm[2]+.6,tm[3]+.6,-.75,filt)
# the small green lamp
lensM=lens('lensm',(.010,.045,.024),9.); group(lathe('lampl',*lampP,[(3.1,-1.2),(2.9,.2),(2.3,.9),(1.4,1.35),(.3,1.5)],lensM,40,80),'led'); dot(*hl,lens('lenso',(.07,.028,.014),9.),r=1.8,seat=darkP); recess('lw',lampP[0]-3.4,lampP[1]-3.4,6.8,6.8,3.399,-2.5,-.6,darkP)
# the volume disc, sunk into its seat, with ribs round its edge for the finger
TURN=(*disc,LAYOUT['bauhaus']['knobN'][0]/LAYOUT['bauhaus']['knobN'][1]); hubparts=[]
recess('seat',disc[0]-33.2,disc[1]-33.2,66.4,66.4,33.199,-5,-1.5,greyM)
lathe('disc',*disc,[(30,-4),(30,3.6),(29.7,4.5),(29.0,5.0),(24.0,5.05),(17.6,5.05),(17.0,4.9),(16.4,4.35),(15.6,4.0),(8,3.75),(.2,3.65)],capP,160,50)
for i in range(48):
    a=2*pi*(i+.5)/48; ca,sa=cos(a),sin(a); pt=lambda r,t_:(disc[0]+ca*r-sa*t_,disc[1]+sa*r+ca*t_); hubparts.append(plate('rib',[pt(24.6,-.42),pt(29.3,-.5),pt(29.3,.5),pt(24.6,.42)],[],4.4,5.75,capP,.3,2))
# the bay and its lid: an enamelled frame round a clear pane, lifted by its grip
recess('bay',*win[:4],4,-27,-1.2,satin('bayl',(.030,.0305,.031),.55,.2))
if DOOR:
    fr=(220.65,36.65,194.7,132.7,5.2); hole=(230,46,176,114,3.0)
    sheet('lid',rr(*grow(fr,-1.6),10),[rr(*grow(hole,.8),10),rr(300,39.2,36,3.8,1.89,10)],enam,2.6)
    o=lips('lid',[fr],1.6/1.25,6,enam,outer=True,n=8); o.location.z+=2.6*U; o=lips('lid',[hole],.64,4,enam,n=7); o.location.z+=2.6*U
    plate('window',rr(229.6,45.6,176.8,114.8,3),[],-2.2,1.0,glass('clearp',.02,1.49,(.975,.985,.985)),.35,3)
    recess('gripd',300,39.2,36,3.8,1.89,-.4,2.45,enam)
    for x in (246,378): box('hinge',x,164.6,12,2.4,1.8,3.5,enam,.4,1.0)
if JOB=='cap': cap('cap',486,162.0,17.6,11.6,3.0,-2,4.2,capP,1.2,.5)
