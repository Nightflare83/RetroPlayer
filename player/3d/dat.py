"""Technix DTR-90: one sheet of black glass with the tape transport behind it, a brushed strip with the keys below, and
the DAT cassette (run by scene.py). What lies deep is placed so that its top is seen exactly where the engine puts it."""
from layout import DAT, DAT_RECT, DAT_POST, DAT_CAP, DAT_DRUM, DT_KEYS
at=lambda x,y,z:(280+(x-280)*(1600-z)/1600,125+(y-125)*(1600-z)/1600)
KD,DF=DAT['K'],DAT['zF']; dq=lambda x,y,z=DF:at(DAT['x']+x*KD,DAT['y']+y*KD,z); dm=lambda pts,z=DF:[dq(*p,z) for p in pts]; dW,dH,lidY=DAT['W'],DAT['H'],DAT['lid']; wx,wy,ww,wh=LAY['win']
zP=-24
def curve(p,n=24): return [((1-t)**2*p[0][0]+2*t*(1-t)*p[1][0]+t*t*p[2][0],(1-t)**2*p[0][1]+2*t*(1-t)*p[1][1]+t*t*p[2][1]) for t in [i/n for i in range(n+1)]]
def slot(pts,w):
    L_,R_=[],[]; n=len(pts)
    for i,(x,y) in enumerate(pts):
        a,b=pts[max(0,i-1)],pts[min(n-1,i+1)]; dx,dy=b[0]-a[0],b[1]-a[1]; l=sqrt(dx*dx+dy*dy) or 1; L_.append((x-dy/l*w,y+dx/l*w)); R_.append((x+dy/l*w,y-dx/l*w))
    arc=lambda c,p,s:[(c[0]+(p[0]-c[0])*cos(s*pi*i/10)-(p[1]-c[1])*sin(s*pi*i/10),c[1]+(p[0]-c[0])*sin(s*pi*i/10)+(p[1]-c[1])*cos(s*pi*i/10)) for i in range(1,10)]
    return L_+arc(pts[-1],L_[-1],-1)+R_[::-1]+arc(pts[0],R_[0],-1)
def post(x,y,z0=zP):
    X,Y=at(x,y,-7); lathe('cap',X,Y,[(3.0,z0+1),(3.0,-9),(3.75,-8.7),(3.8,-8.2),(3.8,-7.6),(3.45,-7.1),(2.2,-6.9),(1.9,-6.6),(.9,-6.35),(.2,-6.3)],chrome,64,30)
def pinch(x,y):
    X,Y=at(x,y,-7); lathe('cap',X,Y,[(6,-19),(6,-8.2),(5.6,-7.6),(2.9,-7.4)],rubber,64,30,False); lathe('cap',X,Y,[(2.9,-7.7),(2.7,-6.9),(1.9,-6.7),(.9,-6.2),(.2,-6.15)],steel,48,30)
if BODY:
    keyT=anod('tkey',1.,.31,.80); glassM=M('gsheet',Base_Color=(.0032,.0034,.0038),Roughness=.03,IOR=1.5)
    hole=[] if JOB=='G' else [rr(wx,wy,ww,wh,5,10)]
    plate('gsheet',rr(0,0,W,168,2.4,8),hole,-3,0,glassM,.35 if JOB=='G' else .22,4)
    leds=[(x+w/2,176.8) for n,x,w in DT_KEYS if n in('power','play','pause','heart')]; fl=[(18.6+64*i,229) for i in range(4)]; fk=[(25+64*i,222,50,14) for i in range(4)]; wells=[(283,220,92,18,3),(379,220,44,18,3)]; jk=(462,194); kn=(514,194)
    plate('top',rr(0,170.2,W,H-170.2,2.4,8),[rr(x-.55,181.45,w+1.1,22.5,2.8) for n,x,w in DT_KEYS]+[rr(x-.5,y-.5,w+1,h+1,2.4) for x,y,w,h in fk]+[rr(*w) for w in wells]+[circ(x,y,2.35,32) for x,y in leds+fl]+[circ(*jk,6.9,64)],-3.2,-.2,face,.5,4)
    box('chassis',1.5,1.5,W-3,H-3,-64,-34,wellM,.5,1.5); box('rib',2,166,W-4,6,-6,-3.4,wellM,.1,.2)
    for w in wells: ring('ch',w[0]+.1,w[1]+.1,w[2]-.2,w[3]-.2,2.9,.5,-.65,-.16,edge); recess('well',*w,-9,-.8,wellM)
    for n,x,w in DT_KEYS: recess('well',x-.55,181.45,w+1.1,22.5,2.8,-9,-.8,wellM); cap('tkey',x,182,w,21.4,2.3,-9,(1.5 if DOWN else 3.9),keyT,1.0,.4)
    for x,y,w,h in fk: recess('well',x-.5,y-.5,w+1,h+1,2.4,-9,-.8,wellM); cap('tkey',x,y,w,h,2.1,-9,(.9 if DOWN else 2.7),keyT,.85,.25)
    lensM=lens('lensm',(.022,.022,.024),9.)
    for x,y in leds+fl: recess('lw',x-2.3,y-2.3,4.6,4.6,2.299,-3,-.6,wellM); group(lathe('lampl',x,y,[(2.05,-2.2),(1.95,-.3),(1.55,.35),(.9,.75),(.2,.9)],lensM,32,80),'led')
    btns(283,220,btnM)
    # the headphone socket, turned from brass and gilt; the output knob, smooth and black
    gold=spun('gold',*jk,0,.20,.5,.7); gold.b.inputs[0].default_value=(.80,.56,.22,1)
    lathe('jack',*jk,[(6.8,-1.5),(6.8,1.2),(6.4,1.7),(5.3,1.8),(4.5,1.2),(3.7,.9),(3.15,.4),(3.1,-9)],gold,96,30,False); lathe('jackh',*jk,[(3.3,-8.8),(.1,-8.9)],black0,32)
    kb=satin('kblack',(.013,.0135,.0145),.30,.5); lathe('kb',*kn,[(21.4,-.3),(20.9,.35),(20,.5)],edge,128,30,False)
    lathe('knob',*kn,[(20,.4),(20,9.6),(19.6,10.6),(18.6,11.2),(16.2,11.4),(15.5,11.2)],kb,160,25,False); lathe('knobt',*kn,[(15.5,11.2),(15.3,14.4),(14.6,15.3),(13.2,15.7),(6,15.5),(.2,15.4)],kb,160,25)
    lathe('knobr',*kn,[(16.6,11.42),(16.3,11.75),(15.9,11.8),(15.6,11.5)],edge,128,40,False)
    # ---- the transport: a dark plate with the slots the guide posts run in, the tray, the head drum, the capstan
    pm=M('tplate',Base_Color=(.050,.052,.057),Metallic=.9,Roughness=.42,Anisotropic=.6); tt=pm.n('ShaderNodeCombineXYZ'); tt.inputs[1].default_value=1; pm.l(tt.outputs[0],pm.inp('Tangent'))
    recess('tw',wx-1.5,wy-1.5,ww+3,wh+3,6,zP-4,-2.6,wellM)
    pl_=[at(*p,zP) for p in rr(wx-1,wy-1,ww+2,wh+2,5)]; sls=[slot([at(*p,zP) for p in curve(q_)],2.7) for q_ in DAT_POST]
    plate('mid',pl_,sls,zP-2,zP,pm,.35,3)
    box('tray',*at(69,17,zP),96,66,zP,zP+3,wellM,.8,3); box('tray2',*at(74,21,zP+3),86,52,zP+3,zP+4.2,satin('tr2',(.010,.0105,.0115),.45,.4),.4,2)
    # the rails the cassette slides down between: blackened steel, a lip on the inside, two screws each
    blued=M('blued',Base_Color=(.115,.12,.13),Metallic=.95,Roughness=.34)
    for x,s_ in ((66.5,1),(162.1,-1)):
        box('guide',*at(x,24,-15),5.4,44,zP,-15,blued,.7,1.2); box('lip',*at(x+(3.9 if s_>0 else 0),24.6,-13.4),1.5,42.8,-15.2,-13.4,blued,.4,.5)
        for y in (29,63): X,Y=at(x+(2.0 if s_>0 else 3.4),y,-15); lathe('gs',X,Y,[(1.35,-15.1),(1.3,-14.5),(.95,-14.25),(.5,-14.25),(.45,-14.7),(.1,-14.7)],steel,24,30)
    for i,(x,y) in enumerate(((22,22),(212,22),(22,146),(212,146))):
        X,Y=at(x,y,zP); lathe('screw',X,Y,[(2.9,zP+.02),(2.9,zP+.7),(2.5,zP+1.1),(.3,zP+1.3)],steel,40); a=(.5,1.3,2.1,.17)[i]; mesh('slot',[P(X+cos(a)*i_*2.2-sin(a)*j_*.38,Y+sin(a)*i_*2.2+cos(a)*j_*.38,zP+1.35) for i_,j_ in ((-1,-1),(1,-1),(1,1),(-1,1))],[(0,1,2,3)],black0)
    dx,dy,dr=DAT_DRUM; X,Y=at(dx,dy,-5); drumM=spun('drumm',X,Y,0,.17,.85,.50); low=spun('low',X,Y,0,.24,.8,.26)
    lathe('dbase',X,Y,[(24,zP),(24,zP+1.6),(23.2,zP+2.4),(20.6,zP+2.5)],pm,128,30,False); lathe('dlow',X,Y,[(20.4,zP),(20.4,-15.6),(19.8,-15),(17.5,-15)],low,128,30,False)
    lathe('drum',X,Y,[(dr,-14.4),(dr,-6.0),(dr-.9,-5.1),(dr-1.6,-5.0),(6.8,-5.0),(6.5,-5.5),(6.0,-5.5),(5.7,-5.0),(5.5,-3.9),(4.9,-3.4),(2.7,-3.4),(2.4,-3.8),(2.3,-6)],drumM,160,22,False); lathe('dh',X,Y,[(2.4,-5.8),(.1,-5.8)],black0,32)
    for a in (.5,2.6,4.7): lathe('ds',X+10.6*cos(a),Y+10.6*sin(a),[(1.35,-5.0),(1.3,-4.55),(1.0,-4.3),(.5,-4.3),(.45,-4.7),(.1,-4.7)],steel,24,30)
    X,Y=at(*DAT_CAP,-7); lathe('capb',X,Y,[(5.2,zP),(5.2,-19),(4.6,-18.4),(2.6,-18.3)],steel,64,30,False); lathe('capstan',X,Y,[(2.6,-19),(2.6,-7.2),(2.2,-6.7),(.2,-6.6)],chrome,64,30)
    # the inclined posts and the sensor that stand beside the drum, small and fixed, and the motor's cover
    for x,y in ((91,136),(143,137)): X,Y=at(x,y,-12); lathe('fix',X,Y,[(2.4,zP),(2.4,-13),(1.9,-12.4),(.2,-12.2)],steel,40,30)
    # the loading motor's gears, of pale nylon: the large one drives the posts' slides, the small one drives it
    nylon=satin('nylon',(.42,.40,.36),.42,.45)
    def gear(x,y,r,n,z,holes):
        X,Y=at(x,y,z); pts=[]
        for i in range(n):
            for a,q_ in ((-.27,r-1.15),(-.14,r),(.14,r),(.27,r-1.15)): t=2*pi*(i+a)/n; pts.append((X+q_*cos(t),Y+q_*sin(t)))
        plate('gear',pts,[circ(X+r*.56*cos(.4+2*pi*i/holes),Y+r*.56*sin(.4+2*pi*i/holes),r*.17,24) for i in range(holes)] if holes else [],zP+.3,z,nylon,.18,2)
        lathe('gb',X,Y,[(r*.30,z-.1),(r*.28,z+1.1),(r*.2,z+1.3)],nylon,40,30,False); lathe('ga',X,Y,[(r*.2,z+.6),(r*.17,z+1.9),(.1,z+2.0)],steel,32,40)
    gear(188,96,11.2,30,-19,5); gear(188,113.4,6.4,16,-17.6,0)
    X,Y=at(43,112,-17); lathe('motor',X,Y,[(15.5,zP),(15.5,-17.6),(14.6,-16.8),(5.6,-16.6),(5.2,-16.0),(4.4,-15.8),(1.7,-15.8),(1.5,-14.6),(.2,-14.5)],spun('rotor',X,Y,0,.28,.24,.40),128,30)
if JOB in('post','roller'):
    if JOB=='post': post(*DAT_POST[1][2]); R_=(DAT_POST[1][2][0]-6,DAT_POST[1][2][1]-6,12,12)
    else: pinch(160,110); R_=(152,102,16,16)
# ---- the cassette: shell, label recess, window; the lid stands open in the deck and is shut outside it
SHUT=args.get('lid')=='shut'; clearD=CLS=='DC'; hk=.672
if JOB in('dshell','dshellT'):
    body=poly if clearD else satin('plastic',(.8,.8,.8) if FLAVOUR=='white' else (0,0,0),.38,.5); wn,lb=DAT['win'],DAT['lab']; z=DF
    o_=[(dW-.0,lidY)]+[p for p in rr(0,0,dW,dH,2.4,8) if p[1]<lidY-1]; top=rr(0,0,dW,60,2.4,8)[:9]; tl=rr(0,0,dW,60,2.4,8)[-9:]
    out=[(0,lidY)]+tl+top+[(dW,lidY)]
    plate('front',dm(out),[dm(rr(*wn,2.2)),dm(rr(lb[0]-.5,lb[1]-.5,lb[2]+1,lb[3]+1,1.3))],z-2,z,body,.45,4)
    plate('back',dm(rr(lb[0]-.6,lb[1]-.6,lb[2]+1.2,lb[3]+1.2,1.3)),[],z-1.5,z-.55,body,.1); plate('winp',dm(rr(wn[0]-.3,wn[1]-.3,wn[2]+.6,wn[3]+.6,2.4)),[],z-1.7,z-.7,poly,.2)
    for x0,x1 in ((0,6.6),(dW-6.6,dW)): plate('cheek',dm(rr(x0,lidY,x1-x0,dH-lidY,1.4)),[],z-12,z-.2,body,.4,3)
    for x in (4.4,dW-4.4): X,Y=dq(x,52); lathe('gp',X,Y,[(1.5,z-10),(1.5,z+.3),(1.1,z+.7),(.2,z+.75)],steel,32,40)
    if not clearD: mesh('floor',[P(*dq(6,dH),z-11),P(*dq(dW-6,dH),z-11),P(*dq(dW-6,lidY-.4),z-11),P(*dq(6,lidY-.4),z-11)],[(0,1,2,3)],satin('mouth',(.004,.004,.0045),.8,.1))
    if SHUT:
        plate('lid',dm(rr(.3,lidY+.15,dW-.6,dH-lidY-.3,1.6)),[],z-3,z+.55,body,.7,4)
        for i in range(11): box('ribs',*dq(20+i*3.3,lidY+3),.7,4.6,z+.4,z+.95,body,.2,.3)
    else:
        plate('lid',dm(rr(.3,lidY-.2,dW-.6,3.5,.9)),[],z-3,z+3.4,body,.8,4)
        for i in range(11): box('ribs',*dq(20+i*3.3,lidY+.6),.7,2.1,z+3.2,z+3.75,body,.2,.3)
    ribbon('mark',dm([(dW/2-2.4,36.4),(dW/2,38.8),(dW/2+2.4,36.4)]),z-.1,z+.22,.5,body)
    for s_ in (0,1):
        for i in range(6): x=1.5+i*1.25; box('grip',*dq(x if s_==0 else dW-x-.5,34.2),.62,6.4*KD,z-.1,z+.28,body,.12,.25)
    if JOB=='dshell' and clearD: mesh('void',[P(*dq(-10,66),-22),P(*dq(83,66),-22),P(*dq(83,-10),-22),P(*dq(-10,-10),-22)],[(0,1,2,3)],black0)
if JOB=='dirr': mesh('label',[P(*dq(0,dH),DF),P(*dq(dW,dH),DF),P(*dq(dW,0),DF),P(*dq(0,0),DF)],[(0,1,2,3)],satin('lab',(.8,.8,.8),.6,0.))
if JOB=='dshellT': mesh('light',[P(*dq(-10,66),-22),P(*dq(83,66),-22),P(*dq(83,-10),-22),P(*dq(-10,-10),-22)],[(0,1,2,3)],emit('tl',(1,1,1),1.))
hx,hy=dq(*DAT['hubs'][0],-9.5); hubparts=[]; TURN=(hx,hy,2)
if JOB=='dpack': lathe('pack',hx,hy,[(23.4*hk,-14),(23.4*hk,-10.1),(23.2*hk,-10),(9*hk,-10)],spun('packm',hx,hy,0,.30,.94,.2),128,30,False)
if JOB=='dhub':
    pk=[]
    for j in range(3):
        a0=.95+j*2*pi/3; pts=[]
        for r,s_ in ((8.4,1),(5.4,-1)): pts+=[(hx+sin(a0+s_*da)*r*hk,hy-cos(a0+s_*da)*r*hk) for da in [-.58+1.16*i/8 for i in range(9)]]
        pk.append(pts)
    hubparts.append(plate('hub',circ(hx,hy,10.9*hk,96),pk+[circ(hx,hy,4.2*hk,48)],-13,-9.4,white,.35,3)); hubparts.append(lathe('hubf',hx,hy,[(10*hk,-10.9),(.2,-10.9)],white,64))
    hubparts.append(lathe('boss',hx,hy,[(4.0*hk,-11),(4.0*hk,-8.8),(3.6*hk,-8.4),(2*hk,-8.35),(1.8*hk,-9.2),(.9*hk,-9.2),(.7*hk,-8.7),(.1,-8.65)],white,64,30))
RD=lambda c,r:(c[0]-r,c[1]-r,2*r,2*r); hn=(DAT['x']+DAT['hubs'][0][0]*KD,DAT['y']+DAT['hubs'][0][1]*KD)
DEFD={'dshell':DAT_RECT,'dshellT':DAT_RECT,'dirr':DAT_RECT,'dpack':RD(hn,17),'dhub':RD(hn,8.5)}
if JOB in('post','roller'): DEFD[JOB]=R_
def tlamp(): bulb(117,wy+2.5,-3.2,(117,95,-20),130,2.6,2.1,'bay')      # the transport's own lamp, a short tube behind the glass's upper edge
if JOB!='G': tlamp()
