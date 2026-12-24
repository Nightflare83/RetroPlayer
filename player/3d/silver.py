"""Ozaki RS-780: a silver deck of the late 1970s (run by scene.py). A thick aluminium panel with cut edges, two needle
meters in polished frames, piano keys that stand out of their bed, interlocking push buttons, a knurled knob."""
TH=3.2; bezM=anod('bez',1.,.15,.3); keyO=anod('okey',1.,.30,.72); latM=anod('lat',1.,.30,.72)
skM=anod('skirt',1.,.30,.0); capM=anod('capm',1.,.26,.6)
door=(20,40,222,152,5); met=[(256,42,94,58,3),(360,42,94,58,3)]; cnt=(470.5,44,71.5,22,2.5); info=(256,108,198,18,4); lat=[(257,149,90,26,2.5),(361,149,90,26,2.5)]
kbed=(20,203,316,34,2.5); wells=[(399,12,92,18,3),(498,12,44,18,3)]; lamps_=[(476.5,94),(476.5,110)]; hl=(317,197.5); kn=(500,164)
G=.30; edgeB=.9
# the panel in two pieces, so that a real groove runs under the maker's name
plate('top',rr(0,0,W,31.4-G,2.4,8),[rr(*w) for w in wells],-TH,0,face,.45,4)
sl=(360.6,215.1,90.8,4.8,2.3)
plate('mid',rr(0,31.4+G,W,H-31.4-G,2.4,8),[rr(*w) for w in [grow(door,.9),*met,cnt,info,*lat,kbed,sl]]+[circ(x,y,4.0,48) for x,y in lamps_]+[circ(*hl,2.35,32)],-TH,0,face,.45,4)
box('chassis',1.5,1.5,W-3,H-3,-60,-TH-26,wellM,.5,1.5); box('rib',2,29.5,W-4,4,-TH-2,-TH-.3,wellM,.1,.2)
ring('ch',.0,.0,W,H,2.4,-1.0,-.55,.03,edge) if False else None
def rim(w,t=.75,d=.65): ring('ch',w[0]+.1,w[1]+.1,w[2]-.2,w[3]-.2,w[4]-.1,t,-d,.05,edge)
for w in (*wells,cnt,info,*lat,kbed): rim(w)
rim(grow(door,.9),.8,.7); rim(sl,.4,.4)
def well(w,d,m=None): recess('well',*w,-d,-.6,m or wellM)
[well(w,9) for w in wells]; [well(w,12) for w in lat]; well(kbed,14); well(sl,5)
well(cnt,9); box('drumbed',473.5,46,65.5,18,-8,-3,wellM,.5,1)
for i,(x,y) in enumerate(((9,9),(W-9,9),(9,H-9),(W-9,H-9))): pscrew(x,y,(.35,1.1,1.9,.6)[i],mat=spun('scrm%d'%i,x,y,0,.46,.72,.30))      # satin, turned: a polished head would only mirror the lamp
# the meters: a card behind glass, two small lamps under it, a polished frame round it
for x,y,w,h,r in met:
    recess('mbox',x,y,w,h,r,-9,-.5,satin('mwall',(.10,.09,.075),.6,.3)); pane('card',x,y,w,h,-6.5,cardM); pane('mglass',x-.3,y-.3,w+.6,h+.6,-1.3,M('mg',Base_Color=(1,1,1),Roughness=.02,Transmission_Weight=1.,IOR=1.0) if JOB in('irr',) else filt)
    plate('bez',rr(x-2.9,y-2.9,w+5.8,h+5.8,r+2.9),[rr(x+.2,y+.2,w-.4,h-.4,r)],-1.6,1.9,bezM,.85,5)
    if JOB in('A','B','irr','knob'):
        for f in (.26,.74): bulb(x+w*f,y+h-2.6,-3.4,(x+w*(.5+(f-.5)*.7),y+h*.30,-6.5),7,1.2,.42,'vfd')
recess('vfdbox',*info,-11,-.5,wellM); plate('vfdglass',rr(256.4,108.4,197.2,17.2,3.6),[],-3.4,-1.4,filt,.5,5)
if JOB in('A','B'): glow(262,112,180,10,.55)
# the two lamps by the counter
lensM=lens('lensm',(.05,.028,.014),9.)
for x,y in lamps_:
    lathe('lring',x,y,[(4.7,-.05),(4.5,.7),(4.1,.9),(3.7,.6),(3.4,-1.0)],edge,48,30,False); group(lathe('lampl',x,y,[(3.4,-1.0),(3.2,.2),(2.7,1.1),(1.9,1.8),(1.0,2.15),(.3,2.25)],lensM,40,80),'led')
dot(*hl,lensM,seat=wellM)      # liked: a small lamp above the heart
# interlocking push buttons: one bank for shuffle, one for repeat
t=-2.6 if DOWN else 0
for lx in (260,364):
    for j in range(3):
        cap('lat',lx+29*j+.2,152.2,25.6,19.6,1.8,-12,4.6+t,latM,1.1,.35,(.70,2.6)); group(lathe('ll',lx+29*j+13,158.9,[(1.55,4.0+t),(1.45,4.7+t),(.9,5.0+t),(.2,5.1+t)],lensM,28,80),'led')
x=kbed[0]+3
for n,w in __import__('layout').OZ_KEYS: cap('okey',x+.2,206.2,w-.4,27.6,1.8,-14,6.2+t*1.25,keyO,1.3,.45,(.70,4.6)); x+=w+3
btns(399,12,btnM)
# the volume knob: a knurled skirt, a turned face with a cut edge
TURN=(*kn,LAYOUT['silver']['knobN'][0]/LAYOUT['silver']['knobN'][1]); hubparts=[]
g=[]
for i in range(72):
    a=2*pi*i/72
    for da,r in ((-.030,29.75),(-.016,31.0),(.016,31.0),(.030,29.75)): g.append((kn[0]+r*cos(a+da),kn[1]+r*sin(a+da)))
hubparts.append(plate('knurl',g,[],.6,9.5,skM,.35,2)); lathe('kshoulder',*kn,[(29.6,9.35),(29.0,9.75),(26.0,10.0),(23.6,9.9)],skM,128,30)
lathe('kface',*kn,[(23.4,9.2),(23.4,12.6)],skM,128,30,False); lathe('kcut',*kn,[(23.4,12.6),(22.5,13.5)],edge,128,20,False); lathe('kf',*kn,[(22.5,13.5),(12,13.55),(1.2,13.5),(.2,13.45)],spun('kfm',*kn,1.,.24,.86),160,30)
lathe('kbase',*kn,[(32.2,-.02),(31.6,.55),(20,.6)],bezM,128,30)
recess('bay',door[0],door[1],door[2],door[3],4,-27,-1,bayM)
if DOOR:
    plate('dframe',rr(19.7,39.7,222.6,152.6,5.2),[rr(30.6,50.6,200.8,130.8,3.4),rr(113,42.6,36,4.4,2.1)],-4,2.6,doorM,1.0,5)
    ring('dtrim',31.4,51.4,199.2,129.2,2.8,1.1,-.8,1.7,edge); plate('window',rr(30.4,50.4,201.2,131.2,3.2),[],-2.6,-.3,acryl,.4,3)
    recess('gripd',113,42.6,36,4.4,2.1,.4,2.2,doorM); ring('gripr',113.1,42.7,35.8,4.2,2.05,.35,2.3,2.66,edge)
    for x in (54,196): box('hinge',x,188.4,12,2.6,1.6,3.4,doorM,.4,1.0)
if JOB=='cap':
    cap('cap',413.2,212.2,13.6,10.2,1.8,0,4.6,capM,.9,.2)
    for j in range(4): box('capg',416.4+2.2*j,214.4,.75,5.6,4.0,4.66,black0,.05,.3); 
