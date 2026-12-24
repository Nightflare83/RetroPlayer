"""The compact cassettes and what stays in the deck behind them (run by scene.py)."""
K=1.72; CX,CY=33.656,63.132
if BODY: CX+=LAY['cas'][0]; CY+=LAY['cas'][1]
cw,ch=100.4,63.8; q=lambda x,y:(CX+x*K,CY+y*K)
zF,zB=-5.5,-20.5
hubs=[(28.8,27.6),(71.6,27.6)]; pins=[(25.6,56.4,1.7),(74.8,56.4,1.7),(36.2,56,2.2),(64.2,56,2.2)]; notch=[(15.6,5.2),(32.4,7.6),(46.2,8),(60.4,7.6),(79.6,5.2)]
def outline(r=3):
    pts=rr(0,0,cw,ch,r,8); a=pts[:18]; b=pts[18:]; n=[]
    for x,w in reversed(notch): n+=[(x+w,ch),(x+w,ch-4.6),(x,ch-4.6),(x,ch)]
    return [q(*p) for p in a+n+b]
def mm(pts): return [q(*p) for p in pts]
if JOB=='B': mesh('cover',[P(*q(.6,ch-.6),zF-8),P(*q(cw-.6,ch-.6),zF-8),P(*q(cw-.6,.6),zF-8),P(*q(.6,.6),zF-8)],[(0,1,2,3)],black0)
def drive(top=False):
    # what stays in the deck: the bay's back plate with its pressed frame, two spindles, the locating pins and the capstan
    for x,y,r in pins[:2]: cyl('pin',*q(x,y),1.1*K,-26,-7.6,steel,.7); cyl('pinr',*q(x,y),2.3*K,-27,-24.5,steel,.5)
    cyl('capstan',*q(64.2,56.6),1.0*K,-27,-7,chrome,.4); cyl('capr',*q(64.2,56.6),2.4*K,-27,-23,steel,.6)
def spindle(x,y,a0,parent=None):
    out=[cyl('sp',x,y,2.55*K,-26,-8.6,steel,.7),cyl('sp2',x,y,1.35*K,-9,-7.4,chrome,.9)]
    for j in range(3):
        a=a0+.42+j*2*pi/3; ca,sa=cos(a),sin(a); pt=lambda r,t_:(x+ca*r-sa*t_,y+sa*r+ca*t_); out.append(plate('fin',[pt(2*K,-.45*K),pt(4*K,-.4*K),pt(4*K,.4*K),pt(2*K,.45*K)],[],-20,-9.4,steel,.2))
    return out
if JOB=='A':
    drive()
    for i,(hx,hy) in enumerate(hubs): x,y=q(hx,hy); spindle(x,y,.35+i*.75); cyl('spr',x,y,5.4*K,-27,-24.5,wellM,.5)
    plate('liner',rr(CX-9.7,CY-15.1,192,138,4),[rr(CX-3.7,CY-9.1,180,126,3)],-27,-25.6,wellM,.4)
# ------------------------------------------------ the cassette's shells: seven mouldings, whose colours and prints the player adds
CLASS={'O1':dict(win=(20.5,18.2,59.4,18.8),r=2.4),'O2':dict(win=(21.6,18.6,57.2,17.6),r=2.8),'O3':dict(win=(24,20.5,52.4,14.5),r=2),'O4':dict(eyes=10.8,r=2),'C1':dict(clear=1,screws=1,r=2.4),'C2':dict(clear=1,r=3),'C3':dict(clear=1,screws=1,frame=1,r=2.6)}[CLS]
def screw(x,y,a):
    X,Y=q(x,y); recess('scw',X-1.5*K,Y-1.5*K,3*K,3*K,1.499*K,zF-1.0,zF+.02,black0 if FLAVOUR!='white' else satin('sh',(.3,.3,.3),.6)); cyl('scr',X,Y,1.12*K,zF-1.2,zF-.1,steel,.35)
    for b in (0,pi/2):
        c_,s_=cos(a+b),sin(a+b); L_,w_=.78*K,.17*K; mesh('slot',[P(X+c_*i*L_-s_*j*w_,Y+s_*i*L_+c_*j*w_,zF-.08) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))],[(0,1,2,3)],black0)
if JOB in('shell','shellT'):
    clear='clear' in CLASS; r=CLASS['r']
    body=poly if clear else satin('plastic',(.8,.8,.8) if FLAVOUR=='white' else (0,0,0),.36,.5)
    eye=[circ(*q(x,y),CLASS['eyes']*K,96) for x,y in hubs] if 'eyes' in CLASS else []
    spin=[circ(*q(x,y),5.6*K) for x,y in hubs]; ph=[circ(*q(x,y),rad*K,40) for x,y,rad in pins]
    scr=[(4.2,4.2,.2),(cw-4.2,4.2,.7),(4.2,ch-4.2,1.3),(cw-4.2,ch-4.2,.44)]+([(cw/2,55.2,1.05)] if 'frame' in CLASS else [(cw/2,53.6,1.05)]) if ('screws' in CLASS or not clear) else []
    sh=[circ(*q(x,y),1.5*K,32) for x,y,_ in scr]
    if clear:
        fr='frame' in CLASS
        if fr:
            al=M('frame',Base_Color=(.62,.63,.65),Metallic=1.,Roughness=.3,Anisotropic=.6); tt=al.n('ShaderNodeCombineXYZ'); tt.inputs[1].default_value=1; al.l(tt.outputs[0],al.inp('Tangent'))
            # the opening leaves a round lug for each of the two upper screws
            lug=[(4.2+2.7*cos(a),4.2+2.7*sin(a)) for a in [atan2(2.58,-.8)+(atan2(-1,2.51)-atan2(2.58,-.8))*i/14 for i in range(15)]]
            pan=mm(lug+[(cw-x,y) for x,y in lug[::-1]]+rr(3.4,3.2,cw-6.8,44.6,1.8)[11:33])
            plate('frame',outline(r),[pan]+ph+sh,zF-1.8,zF+.2,al,.5,4); plate('front',mm(rr(3.2,3.0,cw-6.4,45,1.8)),spin,zF-1.6,zF-.3,poly,.25)
        else:
            plate('front',outline(r),spin+ph+sh,zF-1.4,zF,poly,.35,4)
            plate('headend',mm([(21.6,49.4),(cw-21.6,49.4),(cw-14.2,ch-4.7),(14.2,ch-4.7)]),ph+(sh[4:] if scr else []),zF+.1,zF+2.4,poly,.7,4)
            # the weld or the parting line, moulded ribs and the edge that gathers the light
            ribbon('weld',mm(rr(1.9,1.9,cw-3.8,ch-8.6,2,8))+[q(cw-1.9-2,1.9)],zF-.05,zF+.18,.22,frost)
        plate('back',outline(r),spin+ph,zB,zB+1.4,poly,.35)
        oc=rr(.2,.2,cw-.4,ch,max(.6,r-.2),8); ic=rr(1.7,1.7,cw-3.4,ch,max(.5,r-1.4),8); arc=lambda p:p[27:]+p[:9]
        plate('rim',mm([(.2,ch-1.2)]+arc(oc)+[(cw-.2,ch-1.2),(cw-1.7,ch-1.2)]+arc(ic)[::-1]+[(1.7,ch-1.2)]),[],zB+1.4,zF-1.4,frost,.1)
        ed=[1.7]+[v for x,w in notch for v in (x,x+w)]+[cw-1.7]
        for a_,b_ in zip(ed[::2],ed[1::2]): box('rim',*q(a_,ch-1.2),(b_-a_)*K,1.0*K,zB+1.4,zF-1.4,frost,.1,.2)
        for a_ in ed[1:-1]: box('rim',*q(a_-.35,ch-4.5),.7*K,3.4*K,zB+1.4,zF-1.4,frost,.1,.2)
    else:
        win=eye or [mm(rr(*CLASS['win'],2.6))]
        plate('front',outline(r),win+ph+sh,zF-2.2,zF,body,.5,5)
        hx=lambda y:21.6-7.7*(y-49.4)/(ch-.1-49.4); yo=ch-4.6      # where the slanting side is at that height
        inner=[p for x,w in reversed(notch[1:-1]) for p in ((x+w,ch-.1),(x+w,yo),(x,yo),(x,ch-.1))]; xa=notch[0][0]+notch[0][1]
        plate('headend',mm([(21.6,49.4),(cw-21.6,49.4),(cw-hx(yo),yo),(cw-xa,yo),(cw-xa,ch-.1)]+inner+[(xa,ch-.1),(xa,yo),(hx(yo),yo)]),ph+sh[4:],zF-.4,zF+1.7,body,.55,5)
        if not eye: plate('winp',mm(rr(CLASS['win'][0]-.4,CLASS['win'][1]-.4,CLASS['win'][2]+.8,CLASS['win'][3]+.8,3)),spin,zF-1.6,zF-.5,poly,.2)
        for x in (9.5,cw-13.5): box('tab',*q(x,-.1),4*K,1.7*K,zF-3,zF-.35,body,.15,.2)
    for x,y,a in scr: screw(x,y,a)
if JOB=='shell': mesh('void',[P(*q(-6,ch+6),-27),P(*q(cw+6,ch+6),-27),P(*q(cw+6,-6),-27),P(*q(-6,-6),-27)],[(0,1,2,3)],black0)      # nothing shines through from behind
if JOB=='irrcas': mesh('label',[P(*q(0,ch),zF+.05),P(*q(cw,ch),zF+.05),P(*q(cw,0),zF+.05),P(*q(0,0),zF+.05)],[(0,1,2,3)],satin('lab',(.8,.8,.8),.6,0.))
if JOB=='inside':
    recess('bay',18,42,204,150,4,-27,-1,bayM); drive()
    if CLS[0]=='C':
        brass=M('brass',Base_Color=(.62,.52,.36),Metallic=1.,Roughness=.3); felt=satin('felt',(.42,.38,.30),.9,.2)
        sheet=satin('sheet',(.055,.058,.06),.38,.5); plate('sheet',mm(rr(5,4.6,cw-10,46.6,3)),[circ(*q(x,y),5.6*K) for x,y in hubs],-19,-18.6,sheet,.1)
        for y in (13.6,41.8): ribbon('crease',mm([(5.6,y),(cw-5.6,y)]),-18.7,-18.35,.5,sheet)
        for x,y,r in ((9.7,59.5,2.6),(90.7,59.5,2.6)): X,Y=q(x,y); cyl('roll',X,Y,r*K,-16.5,-9.4,white,.5); cyl('rollg',X,Y,r*K*.62,-9.6,-8.9,white,.25,[.45*r*K]); cyl('rp',X,Y,.8*K,-17,-8.6,steel,.3)
        for x in (23.8,cw-23.8): cyl('gp',*q(x,61.2),.65*K,-17,-9,steel,.2)
        ribbon('spring',[q(42.8+i*.74,58.4+.9*sin(pi*i/20)) for i in range(21)],-15.5,-11.5,.35,brass); box('pad',*q(47.9,59.0),4.6*K,1.2*K,-15.5,-11.4,felt,.2,.4)
if JOB=='pack':
    # wound tape seen from its edges: thousands of turns, satin, two fans of light that stand still while it turns
    x,y=q(*hubs[0]); m=M('pack',Base_Color=(.2,.2,.2),Metallic=.85,Specular_IOR_Level=.8,Anisotropic=.94,Roughness=.31)
    vm=m.n('ShaderNodeVectorMath',operation='SUBTRACT'); m.l(m.pos(),vm.inputs[0]); vm.inputs[1].default_value=P(x,y,0); sp=m.n('ShaderNodeSeparateXYZ'); m.l(vm.outputs[0],sp.inputs[0])
    tg=m.n('ShaderNodeCombineXYZ'); m.l(sp.outputs[0],tg.inputs[0]); m.l(sp.outputs[1],tg.inputs[1]); nv=m.n('ShaderNodeVectorMath',operation='NORMALIZE'); m.l(tg.outputs[0],nv.inputs[0]); m.l(nv.outputs[0],m.inp('Tangent'))
    cyl('pack',x,y,23.4*K,-16.6,-10.2,m,.15,[9.4*K])
hubparts=[]
if JOB=='hub':
    x,y=q(*hubs[0]); a0=.35
    hubparts.append(plate('hub',circ(x,y,10.6*K,96),[circ(x,y,4.95*K,64)],-17,-9.3,white,.6,4)); hubparts.append(plate('ring',circ(x,y,7.2*K,80),[circ(x,y,6.4*K,80)],-10,-8.5,white,.3))
    for j in range(6):
        a=a0+j*pi/3; ca,sa=cos(a),sin(a); pt=lambda r,t_:(x+ca*r-sa*t_,y+sa*r+ca*t_); hubparts.append(plate('tooth',[pt(3.55*K,-.43*K),pt(5.1*K,-.62*K),pt(5.1*K,.62*K),pt(3.55*K,.43*K)],[],-16.5,-9.6,white,.2))
    hubparts+=spindle(x,y,a0); cyl('hole',x,y,5.6*K,-27,-26,black0,.1)
if JOB=='heads':
    hz=ch; box('bed',*q(24,hz+1.4),52*K,5*K,-24,-9,wellM,.5,1)
    box('erase',*q(33.6,hz-3),5.2*K,5.6*K,-18,-8.6,chrome,.6,1.0); box('head',*q(47,hz-3.4),6.4*K,6*K,-18,-8.4,chrome,.9,1.6); box('gap',*q(50.06,hz-3.42),.26*K,2.4*K,-17,-8.35,black0,.05,.1); box('hh',*q(46.6,hz-1),7.2*K,2.4*K,-18.5,-7.9,steel,.5,.7)
if JOB=='pinch':
    # the roller that presses the tape against the capstan (which stands behind the tape): rubber on a steel core, its arm
    x,y=q(64.2,61.55); lathe('pinch',x,y,[(3.7*K,-17),(3.7*K,-9.5),(3.62*K,-9.2),(3.4*K,-9.05),(2.15*K,-9.0)],rubber,72,40,False); lathe('pinchc',x,y,[(2.15*K,-9.3),(2.0*K,-8.95),(1.7*K,-8.9),(.1,-8.9)],steel,64,30)
    m_=1.45*K; arc=[(x+m_*cos(pi+pi*i/16),y+m_*sin(pi+pi*i/16)) for i in range(17)]; plate('arm',[(x-m_,y+16*K),*arc,(x+m_,y+16*K)],[],-8.7,-7.6,steel,.35,4); lathe('pinchp',x,y,[(.95*K,-7.7),(.9*K,-7.2),(.6*K,-6.9),(.1,-6.85)],chrome,40,30)
