"""Technix DTR-90: one sheet of black glass with the tape transport behind it, a brushed strip with the keys below, and
the DAT cassette (run by scene.py). What lies deep is placed so that its top is seen exactly where the engine puts it."""
from layout import DAT, DAT_RECT, DAT_POST, DAT_CAP, DAT_DRUM, DT_KEYS, DT_WIN, BAY, bayR
at=lambda x,y,z:(280+(x-280)*(1600-z)/1600,125+(y-125)*(1600-z)/1600)
KD,DF=DAT['K'],DAT['zF']; dq=lambda x,y,z=DF:at(DAT['x']+x*KD,DAT['y']+y*KD,z); dm=lambda pts,z=DF:[dq(*p,z) for p in pts]; dW,dH,lidY=DAT['W'],DAT['H'],DAT['lid']; wx,wy,ww,wh=DT_WIN
zP=-24
def to_bay(old):
    # everything built since old (the transport, in its own units) moves to its place in the deck, BAY[0] times as large. Depth
    # stays as it is; the small shear keeps every part exactly where the camera has to see it (at, above)
    s,bx,by=BAY; f=lambda b,c:(b+s*c-c)
    A=lambda v:Vector((280*U+s*(v[0]-280*U)+f(bx,280)*U*(1600*U-v[2])/(1600*U),(H-125)*U+s*(v[1]-(H-125)*U)-f(by,125)*U*(1600*U-v[2])/(1600*U),v[2]))
    o_=A((0,0,0)); T=Matrix([[A(e)[i]-o_[i] for e in ((1,0,0),(0,1,0),(0,0,1))]+[o_[i]] for i in range(3)]+[[0,0,0,1]]); vl.update(); done=set()
    for o in [o for o in bpy.data.objects if o not in old and o.type in('MESH','CURVE')]:
        m=o.matrix_world.copy(); z=(m@(sum((Vector(c) for c in o.bound_box),Vector())/8)).z
        for mt_ in o.data.materials:      # turned metal knows where its axis stands
            if mt_ is None or mt_.name in done or not mt_.use_nodes: continue
            for n in mt_.node_tree.nodes:
                if n.type=='VECT_MATH' and n.operation=='SUBTRACT': c=A((*n.inputs[1].default_value[:2],z)); n.inputs[1].default_value=(c[0],c[1],0); done.add(mt_.name)
        o.data.transform(T@m); o.matrix_world=Matrix.Identity(4)
        if o.type=='CURVE': o.data.bevel_depth*=s
    return A
def curve(p,n=24): return [((1-t)**2*p[0][0]+2*t*(1-t)*p[1][0]+t*t*p[2][0],(1-t)**2*p[0][1]+2*t*(1-t)*p[1][1]+t*t*p[2][1]) for t in [i/n for i in range(n+1)]]
def slot(pts,w):
    L_,R_=[],[]; n=len(pts)
    for i,(x,y) in enumerate(pts):
        a,b=pts[max(0,i-1)],pts[min(n-1,i+1)]; dx,dy=b[0]-a[0],b[1]-a[1]; l=sqrt(dx*dx+dy*dy) or 1; L_.append((x-dy/l*w,y+dx/l*w)); R_.append((x+dy/l*w,y-dx/l*w))
    arc=lambda c,p,s:[(c[0]+(p[0]-c[0])*cos(s*pi*i/10)-(p[1]-c[1])*sin(s*pi*i/10),c[1]+(p[0]-c[0])*sin(s*pi*i/10)+(p[1]-c[1])*cos(s*pi*i/10)) for i in range(1,10)]
    return L_+arc(pts[-1],L_[-1],-1)+R_[::-1]+arc(pts[0],R_[0],-1)
def post(x,y,z0=zP):
    X,Y=at(x,y,-7); lathe('cap',X,Y,[(3.0,z0+1),(3.0,-9),(3.75,-8.7),(3.8,-8.2),(3.8,-7.6),(3.45,-7.1),(2.2,-6.9),(1.9,-6.6),(.9,-6.35),(.2,-6.3)],spun('ground',X,Y,0,.34,.85,.62),64,30)      # ground steel: satin, so its light is a soft fan, not a mirror
def pinch(x,y):
    X,Y=at(x,y,-7); lathe('cap',X,Y,[(6,-19),(6,-8.2),(5.6,-7.6),(2.9,-7.4)],rubber,64,30,False); lathe('cap',X,Y,[(2.9,-7.7),(2.7,-6.9),(1.9,-6.7),(.9,-6.2),(.2,-6.15)],steel,48,30)
if BODY:
    keyT=anod('tkey',1.,.31,.80); glassM=M('gsheet',Base_Color=(.0032,.0034,.0038),Roughness=.03,IOR=1.5)
    hole=[] if JOB=='G' else [rr(*LAY['win'],5*BAY[0],10)]
    plate('gsheet',rr(0,0,W,179,2.4,8),hole,-3,0,glassM,.35 if JOB=='G' else .22,4)
    leds=[(x+w/2,185) for n,x,w in DT_KEYS if n in('power','play','pause','heart')]; ROW=223.1; fk=[(16+62*i,ROW,58,13) for i in range(4)]; fl=[(21.6+62*i,ROW+6.3) for i in range(3)]; wells=[(271,ROW-2,92,18,3),(370,ROW-2,44,18,3)]; jk=(461,199); kn=(527.5,207); kk=.85
    plate('top',rr(0,181.2,W,H-181.2,2.4,8),[rr(x-.55,189.45,w+1.1,18.5,2.6) for n,x,w in DT_KEYS]+[rr(x-.5,y-.5,w+1,h+1,2.4) for x,y,w,h in fk]+[rr(*w) for w in wells]+[circ(x,y,2.35,32) for x,y in leds]+[circ(*jk,6.9,64)],-3.2,-.2,face,.5,4)
    box('chassis',1.5,1.5,W-3,H-3,-64,-34,wellM,.5,1.5); box('rib',2,177,W-4,6,-6,-3.4,wellM,.1,.2)
    for w in wells: ring('ch',w[0]+.1,w[1]+.1,w[2]-.2,w[3]-.2,2.9,.5,-.65,-.16,edge); recess('well',*w,-9,-.8,wellM)
    for n,x,w in DT_KEYS: recess('well',x-.55,189.45,w+1.1,18.5,2.6,-9,-.8,wellM); cap('tkey',x,190,w,17.4,2.1,-9,(1.5 if DOWN else 3.9),keyT,1.0,.4)
    for x,y,w,h in fk: recess('well',x-.5,y-.5,w+1,h+1,2.4,-9,-.8,wellM); cap('tkey',x,y,w,h,2.1,-9,(.9 if DOWN else 2.7),keyT,.85,.25)
    lensM=lens('lensm',(.022,.022,.024),9.)
    for x,y in fl:      # each function key carries its own lamp, at its left end
        z=.65 if DOWN else 2.45; cyl('lseat',x,y,2.15,z-.5,z+.12,black0,.05); dot(x,y,lensM,z+.1,1.55)
    for x,y in leds: recess('lw',x-2.3,y-2.3,4.6,4.6,2.299,-3,-.6,wellM); group(lathe('lampl',x,y,[(2.05,-2.2),(1.95,-.3),(1.55,.35),(.9,.75),(.2,.9)],lensM,32,80),'led')
    btns(271,ROW-2,btnM)
    # the headphone socket, turned from brass and gilt; the output knob, smooth and black
    gold=spun('gold',*jk,0,.20,.5,.7); gold.b.inputs[0].default_value=(.80,.56,.22,1)
    lathe('jack',*jk,[(6.8,-1.5),(6.8,1.2),(6.4,1.7),(5.3,1.8),(4.5,1.2),(3.7,.9),(3.15,.4),(3.1,-9)],gold,96,30,False); lathe('jackh',*jk,[(3.3,-8.8),(.1,-8.9)],black0,32)
    kb=satin('kblack',(.013,.0135,.0145),.30,.5); lathe('kb',*kn,[(21.4*kk,-.3),(20.9*kk,.35),(20*kk,.5)],edge,128,30,False)
    lathe('knob',*kn,[(a*kk,b*kk) for a,b in ((20,.4),(20,9.6),(19.6,10.6),(18.6,11.2),(16.2,11.4),(15.5,11.2))],kb,160,25,False); lathe('knobt',*kn,[(a*kk,b*kk) for a,b in ((15.5,11.2),(15.3,14.4),(14.6,15.3),(13.2,15.7),(6,15.5),(.2,15.4))],kb,160,25)
    lathe('knobr',*kn,[(a*kk,b*kk) for a,b in ((16.6,11.42),(16.3,11.75),(15.9,11.8),(15.6,11.5))],edge,128,40,False)
    before=set(bpy.data.objects)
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
    # turned metal as a lathe leaves it: satin, with fine rings that differ a little in shade; never a mirror
    def turned(name,x,y,rough,base,aniso=.93,rings=.5,tint=(1,1,1)):
        m=spun(name,x,y,0,rough,aniso,base); vm=next(n for n in m.t.nodes if n.type=='VECT_MATH' and n.operation=='SUBTRACT'); ln=m.n('ShaderNodeVectorMath',operation='LENGTH'); fl_=m.n('ShaderNodeVectorMath',operation='MULTIPLY'); m.l(vm.outputs[0],fl_.inputs[0]); fl_.inputs[1].default_value=(1,1,0); m.l(fl_.outputs[0],ln.inputs[0])
        nz=m.n('ShaderNodeTexNoise',noise_dimensions='1D'); m.l(ln.outputs['Value'],nz.inputs['W']); nz.inputs['Scale'].default_value=210; nz.inputs['Detail'].default_value=3
        mr=m.n('ShaderNodeMapRange'); m.l(nz.outputs[0],mr.inputs[0]); mr.inputs[1].default_value=.25; mr.inputs[2].default_value=.75; mr.inputs[3].default_value=base*(1-rings*.6); mr.inputs[4].default_value=base*(1+rings*.6)
        cc=m.n('ShaderNodeCombineColor'); [m.l(m.math('MULTIPLY',mr.outputs[0],k),cc.inputs[i]) for i,k in enumerate(tint)]; m.l(cc.outputs[0],m.inp('Base Color')); return m
    def tube(name,pts,z,r,mat):
        c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r*U; c.bevel_resolution=3; s_=c.splines.new('POLY'); s_.points.add(len(pts)-1); s_.use_cyclic_u=True
        for p,q_ in zip(s_.points,pts): p.co=(*P(*q_,z),1)
        o=bpy.data.objects.new(name,c); col.objects.link(o); c.materials.append(mt(mat)); return o
    brass=lambda n,x,y:turned(n,x,y,.27,.62,.8,.25,(1.12,.80,.40))
    # the head drum: a satin outer ring the tape runs round, a step down to the disc the heads are screwed to, a dark hub
    dx,dy,dr=DAT_DRUM; X,Y=at(dx,dy,-5); drumM=turned('drumm',X,Y,.33,.80,.9,.32); drumI=turned('drumi',X,Y,.40,.52,.9,.34); low=turned('dlowm',X,Y,.30,.22); hubM=satin('dhubm',(.020,.021,.023),.34,.5)
    lathe('dbase',X,Y,[(24,zP),(24,zP+1.6),(23.2,zP+2.4),(20.6,zP+2.5)],pm,128,30,False); lathe('dlow',X,Y,[(20.4,zP),(20.4,-15.6),(19.8,-15),(17.5,-15)],low,128,30,False)
    lathe('drum',X,Y,[(dr,-14.4),(dr,-6.0),(dr-.35,-5.35),(dr-1.0,-5.0),(12.7,-5.0),(12.35,-5.3),(12.3,-6.4)],drumM,192,22,False)
    lathe('drumi',X,Y,[(12.32,-6.3),(6.7,-6.3)],drumI,160,22,False); lathe('dhubr',X,Y,[(6.9,-6.4),(6.9,-4.9),(6.5,-4.4),(4.3,-4.3),(4.0,-4.7)],hubM,96,30,False)
    lathe('drumb',X,Y,[(4.05,-4.8),(3.9,-4.0),(3.5,-3.7),(2.0,-3.65),(1.8,-4.1),(1.8,-6)],brass('dbr',X,Y),64,30,False); lathe('dh',X,Y,[(1.9,-5.6),(.1,-5.6)],black0,32)
    # (the three screws of that disc turn with the heads: the engine draws them, datHeads)
    # the capstan stands in its bearing: a blackened housing, a bronze sleeve, the ground shaft. It stands outside the tape's
    # loop, clear of the posts' slot, so the tape never has to pass it
    X,Y=at(*DAT_CAP,-7); lathe('capb',X,Y,[(4.7,zP),(4.7,-19.4),(4.3,-18.8),(3.6,-18.7),(3.5,-19)],blued,64,30,False); lathe('capr',X,Y,[(3.55,-19),(3.4,-18.3),(2.6,-18.2)],brass('capbr',X,Y),64,30,False); lathe('capstan',X,Y,[(2.6,-19),(2.6,-7.2),(2.2,-6.7),(.2,-6.6)],spun('ground',X,Y,0,.34,.85,.62),64,30)
    # the inclined posts that stand beside the drum, small and fixed
    for x,y in ((91,136),(143,137)): X,Y=at(x,y,-12); lathe('fix',X,Y,[(2.4,zP),(2.4,-13.6),(2.1,-12.9),(1.2,-12.35),(.2,-12.15)],steel,40,40)
    # the loading gears: the large one, of dark moulded nylon, drives the posts' slides; the motor's brass pinion drives it
    nylon=satin('nylon',(.105,.108,.115),.36,.5); MOD=.58
    gearparts=[]      # they turn while the tape is threaded: job=gears renders every position over the plate behind them
    def gear(x,y,n,z,mat,ph,web):
        n0=set(bpy.data.objects); X,Y=at(x,y,z); r=MOD*n/2; ra,rf=r+MOD*.92,r-MOD*1.1; pts=[]
        for i in range(n):
            for a,q_ in ((-.30,rf),(-.235,r-.12),(-.12,ra-.06),(-.085,ra),(.085,ra),(.12,ra-.06),(.235,r-.12),(.30,rf)): t=ph+2*pi*(i+a)/n; pts.append((X+q_*cos(t),Y+q_*sin(t)))
        if web:
            # a rim, five spokes and a hub, thinner between them
            wn=[]
            for i in range(5):
                c0=ph+2*pi*(i+.5)/5; arc=lambda rr_,g,s_:[(X+rr_*cos(c0+s_*t_),Y+rr_*sin(c0+s_*t_)) for t_ in [(-1+2*j/8)*(pi/5-g/rr_) for j in range(9)]]
                wn.append(arc(rf-1.75,1.0,1)+arc(4.3,1.0,-1))
            plate('gear',pts,wn,zP+.3,z,mat,.14,3); lathe('gr',X,Y,[(rf-.35,z-.02),(rf-.45,z+.3),(rf-1.25,z+.3),(rf-1.35,z-.02)],mat,96,30,False)
            lathe('gb',X,Y,[(3.5,z-.1),(3.4,z+1.5),(3.0,z+1.9),(1.9,z+1.9)],mat,48,30,False)
        else: plate('gear',pts,[],zP+.3,z,mat,.12,3); lathe('gb',X,Y,[(2.9,z-.1),(2.8,z+1.3),(2.5,z+1.6),(1.4,z+1.6)],mat,48,30,False)
        k=1.9 if web else 1.4; lathe('ga',X,Y,[(k,z+1.2),(k,z+2.3),(k-.3,z+2.6),(.1,z+2.65)],steel,32,40)
        if web: ring_=[(X+2.55*cos(t),Y+2.55*sin(t)) for t in [2*pi*j/30 for j in range(31)]]; ribbon('clip',ring_,z+1.9,z+2.2,.5,steel)      # the ring that holds it on its shaft
        gearparts.append((X,Y,1 if web else -2,[o for o in bpy.data.objects if o not in n0]))
    gear(187,95,40,-19,nylon,pi/2,True); gear(187,95+MOD*30,20,-17.6,brass('pin',*at(187,95+MOD*30,-17.6)),-pi/2+pi/20,False)
    # a direct-drive motor: a turned rotor over a ring of coils; the wire shows round its edge and through its six holes
    mx_,my_=43,112; X,Y=at(mx_,my_,-19); board=satin('board',(.010,.016,.013),.30,.5); copper=M('copper',Base_Color=(.62,.27,.12),Metallic=.9,Roughness=.30,Coat_Weight=.5,Coat_Roughness=.12)
    lathe('mring',X,Y,[(17.2,zP),(17.2,-19.6),(16.8,-19.1),(15.9,-19.0),(15.5,-19.4),(15.5,-22.4)],turned('mringm',X,Y,.30,.20),160,30,False); lathe('board',X,Y,[(15.6,-22.3),(.2,-22.3)],board,96)
    for k in range(9):      # nine flat coils, each wound round its own core
        c0=2*pi*(k+.5)/9; hw_=pi/9-.018
        for t_ in range(6):
            d=t_*.50; ro=15.0-d; ri=8.6+d*.6; p_=[]
            for r_,s_ in ((ro,1),(ri,-1)): h_=max(.02,hw_-(d+.1)/r_); p_+=[(r_,s_*(-h_+2*h_*j/12)) for j in range(13)]
            q_=[(X+r_*cos(c0+a_),Y+r_*sin(c0+a_)) for r_,a_ in p_]
            for _ in range(3): q_=[z_ for i,p in enumerate(q_) for z_ in ((p[0]*.75+q_[(i+1)%len(q_)][0]*.25,p[1]*.75+q_[(i+1)%len(q_)][1]*.25),(p[0]*.25+q_[(i+1)%len(q_)][0]*.75,p[1]*.25+q_[(i+1)%len(q_)][1]*.75))]
            tube('coil',q_,-20.9,.235,copper)
    rotM=turned('rotm',X,Y,.36,.62,.9,.30); n0=set(bpy.data.objects); hs=[(X+7.3*cos(2*pi*k/6),Y+7.3*sin(2*pi*k/6)) for k in range(6)]
    plate('rot',circ(X,Y,11.7,160),[circ(*h_,1.75,40) for h_ in hs],-19.7,-18.5,rotM,.22,3)
    rotparts=[o for o in bpy.data.objects if o not in n0]      # job=motor turns it through the sixty degrees after which it looks the same
    lathe('rotr',X,Y,[(11.0,-18.52),(10.8,-18.15),(10.1,-18.1),(9.9,-18.52)],turned('rotrm',X,Y,.30,.70,.9,.2),160,30,False)
    lathe('mb',X,Y,[(4.7,-18.52),(4.7,-17.7),(4.4,-17.4),(3.3,-17.35),(3.1,-17.6)],blued,64,30,False); lathe('mbr',X,Y,[(3.2,-17.6),(3.1,-16.9),(2.8,-16.7),(1.7,-16.7)],brass('mbrm',X,Y),64,30,False); lathe('msh',X,Y,[(1.7,-17),(1.7,-15.9),(1.4,-15.6),(.1,-15.55)],steel,32,40)
    for a in (-pi/2,pi/6,5*pi/6):
        x_,y_=X+19*cos(a),Y+19*sin(a); cyl('mlug',x_,y_,2.9,zP,-20.6,blued,.3); lathe('mls',x_,y_,[(1.75,-20.7),(1.7,-20),(1.35,-19.7),(.7,-19.7),(.65,-20.2),(.1,-20.2)],steel,24,30)
    A_=to_bay(before); gearparts=[(*[(v/U if i==0 else H-v/U) for i,v in enumerate(A_(P(x,y,-19))[:2])],k,ps) for x,y,k,ps in gearparts]; c_=A_(P(*at(mx_,my_,-19),-19)); MOTOR=(c_[0]/U,H-c_[1]/U)
if JOB in('post','roller'):
    before=set(bpy.data.objects)
    if JOB=='post': post(*DAT_POST[1][2]); R_=(DAT_POST[1][2][0]-6,DAT_POST[1][2][1]-6,12,12)
    else: pinch(160,110); R_=(152,102,16,16)
    to_bay(before); R_=bayR(*R_)
# ---- the cassette: shell, label recess, window; the lid stands open in the deck and is shut outside it
SHUT=args.get('lid')=='shut'; clearD=CLS=='DC'; hk=.672
if JOB in('dshell','dshellT'):
    body=poly if clearD else satin('plastic',(.8,.8,.8) if FLAVOUR=='white' else (0,0,0),.38,.5); wn,lb=DAT['win'],DAT['lab']; z=DF
    o_=[(dW-.0,lidY)]+[p for p in rr(0,0,dW,dH,2.4,8) if p[1]<lidY-1]; top=rr(0,0,dW,60,2.4,8)[:9]; tl=rr(0,0,dW,60,2.4,8)[-9:]
    out=[(0,lidY)]+tl+top+[(dW,lidY)]
    plate('front',dm(out),[dm(rr(*wn,2.2)),dm(rr(lb[0]-.5,lb[1]-.5,lb[2]+1,lb[3]+1,1.3))],z-2,z,body,.45,4)
    plate('back',dm(rr(lb[0]-.6,lb[1]-.6,lb[2]+1.2,lb[3]+1.2,1.3)),[],z-1.5,z-.55,body,.1); plate('winp',dm(rr(wn[0]-.3,wn[1]-.3,wn[2]+.6,wn[3]+.6,2.4)),[],z-1.7,z-.7,poly,.2)
    # the side walls are thin at the mouth: the corner guides stand free in it, so the tape can run round them
    for x0,x1 in ((0,2.3),(dW-2.3,dW)): plate('cheek',dm(rr(x0,lidY,x1-x0,dH-lidY,1.0)),[],z-12,z-.2,body,.4,3)
    for x in (4.4,dW-4.4): X,Y=dq(x,52); lathe('gp',X,Y,[(2.3,z-9.6),(2.2,z-9.2),(1.5,z-9.0),(1.5,z-.2),(1.2,z+.2),(.5,z+.25),(.4,z-.1),(.1,z-.1)],steel,40,40)
    if not clearD: mesh('floor',[P(*dq(2,dH),z-11),P(*dq(dW-2,dH),z-11),P(*dq(dW-2,lidY-.4),z-11),P(*dq(2,lidY-.4),z-11)],[(0,1,2,3)],satin('mouth',(.004,.004,.0045),.8,.1))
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
def tlamp(): s,bx,by=BAY; bulb(bx+117*s,by+(wy+2.5)*s,-3.2,(bx+117*s,by+95*s,-20),130*s,2.6*s,2.1*s*s,'bay')      # the transport's own lamp, a short tube behind the glass's upper edge
if JOB!='G': tlamp()
MECH=('drum','drumi','drumb','dlow','ds','mring','mb','mbr','capr','gear','gb','gr','coil','mls','rot','rotr','msh','ga','clip','gs','screw','cap','capstan')      # turned and wound parts: small lamps beside the glass draw the light on them in fans (light.py)
