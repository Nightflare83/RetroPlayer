"""Vectonic TC-K84 as a real 3D model (Blender's Cycles, through the bpy module).
Every light of the studio is rendered as its own picture ("light groups"), so the player can mix them again later:
that is what the 3D mode's settings do. Coordinates are the engine's own units (560 x 250, 1.2 to a millimetre).

    python scene.py job=A|B|mask|irr|shell|shellT|inside|pack|hub|heads|irrcas out=file.exr [scale=4] [spp=96] [cls=O1]

A = keys up, door taken away; B = keys pressed, door closed on an empty bay. See render.sh and pack.py."""
import bpy, math, sys, os
from math import pi, cos, sin, sqrt, atan2
from mathutils import Vector, Matrix
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
args=dict(a.split('=',1) for a in sys.argv[1:] if '=' in a)
JOB=args.get('job','A'); SPP=int(args.get('spp',64)); SC=float(args.get('scale',2)); OUT=args['out']; CROP=args.get('crop'); CLS=args.get('cls','O1'); FLAVOUR=args.get('fl','white')
U=.01; W,H=560,250
BODY=JOB in('A','B','mask','irr'); DOWN=JOB=='B'; DOOR=JOB=='B' or (JOB=='mask' and args.get('door'))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; col=sc.collection; vl=bpy.context.view_layer
def P(x,y,z=0): return (x*U,(H-y)*U,z*U)
# ------------------------------------------------ materials
def si(n,**k):
    for a,v in k.items():
        a=a.replace('_',' ')
        for i in n.inputs:
            if i.name==a: i.default_value=(*v,1) if isinstance(v,tuple) and len(v)==3 and i.type=='RGBA' else v; break
        else: raise KeyError(a)
MASKV={}
class M:
    def __init__(s,name,mask=0,**k):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=next(n for n in s.t.nodes if n.type=='BSDF_PRINCIPLED'); s.o=next(n for n in s.t.nodes if n.type=='OUTPUT_MATERIAL'); si(s.b,**k); MASKV[s.m.name]=mask
    def n(s,ty,**k):
        n=s.t.nodes.new(ty); [setattr(n,a,v) for a,v in k.items()]; return n
    def l(s,a,b): s.t.links.new(a,b)
    def inp(s,name): return next(i for i in s.b.inputs if i.name==name)
    def math(s,op,a,b,c=None):
        n=s.n('ShaderNodeMath',operation=op)
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if isinstance(v,(int,float)): n.inputs[i].default_value=v
            else: s.l(v,n.inputs[i])
        return n.outputs[0]
    def pos(s): return s.n('ShaderNodeNewGeometry').outputs['Position']
# the metals are rendered in one neutral grey, .20, and smooth: each colourway's own tint, and the brushing, are put on by
# the player (a metal's colour only multiplies what it mirrors)
NEUTRAL=.20
def anod(name,mask,rough=.27,aniso=.9,base=NEUTRAL):
    m=M(name,mask,Base_Color=(base,)*3,Metallic=1.,Roughness=rough,Anisotropic=aniso); t=m.n('ShaderNodeCombineXYZ'); t.inputs[1].default_value=1; m.l(t.outputs[0],m.inp('Tangent')); return m
def satin(name,base,rough=.42,spec=.5,**k): return M(name,Base_Color=base,Roughness=rough,Specular_IOR_Level=spec,**k)
face=anod('face',1.,.27,.90); doorM=anod('door',1.,.30,.86); btnM=anod('btn',1.,.33,.5); logoM=M('logo',.5,Base_Color=(.2,)*3,Metallic=1.,Roughness=.30)
edge=M('edge',0,Base_Color=(.46,.47,.49),Metallic=1.,Roughness=.20)           # the diamond-cut chamfers: bare metal in every colour
keyM=satin('key',(.017,.0175,.019),.36,.42); fkeyM=satin('fkey',(.014,.0145,.016),.40,.42)
wellM=satin('well',(.0075,.0078,.0084),.5,.4); bayM=satin('bay',(.0034,.0035,.0038),.55,.16)
chrome=M('chrome',Base_Color=(.80,.81,.83),Metallic=1.,Roughness=.14); steel=M('steel',Base_Color=(.58,.60,.62),Metallic=1.,Roughness=.26)
rubber=satin('rubber',(.012,.012,.013),.62,.35); black0=satin('void',(0,0,0),1.,0.)
white=M('hub',Base_Color=(.76,.76,.76),Roughness=.34,Coat_Weight=.2,Coat_Roughness=.2)
def glass(name,rough=.02,ior=1.5,col=(1,1,1)):
    m=M(name,Base_Color=col,Roughness=rough,Transmission_Weight=1.,IOR=ior)
    lp=m.n('ShaderNodeLightPath'); tr=m.n('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value=(.93*col[0],.93*col[1],.93*col[2],1); mx=m.n('ShaderNodeMixShader'); m.l(lp.outputs['Is Shadow Ray'],mx.inputs[0]); m.l(m.b.outputs[0],mx.inputs[1]); m.l(tr.outputs[0],mx.inputs[2]); m.l(mx.outputs[0],m.o.inputs[0]); return m
acryl=glass('acryl',.02,1.49,(.95,.96,.962)); filt=M('filter',Base_Color=(.0032,.0036,.004),Roughness=.03,IOR=1.5)
poly=glass('poly',.02,1.5,(.985,.993,.995)); frost=glass('frost',.06,1.5,(.96,.985,.99))
def emit(name,colr,s):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*colr,1); e.inputs[1].default_value=s; o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],o.inputs[0]); return m
# ------------------------------------------------ shapes
def rr(x,y,w,h,r,n=10):
    r=min(r,w/2-.001,h/2-.001); pts=[]
    for cx,cy,a0 in ((x+w-r,y+r,-pi/2),(x+w-r,y+h-r,0),(x+r,y+h-r,pi/2),(x+r,y+r,pi)):
        for i in range(n+1): a=a0+pi/2*i/n; pts.append((cx+r*cos(a),cy+r*sin(a)))
    return pts
def circ(x,y,r,n=64): return [(x+r*cos(2*pi*i/n),y+r*sin(2*pi*i/n)) for i in range(n)]
def mt(m): return m.m if isinstance(m,M) else m
def smooth(o,ang=40): o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(ang)); return o
def plate(name,outer,holes,z0,z1,mat,bev=.4,res=3):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'
    for pts in [outer]+holes:
        s=c.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=True
        for p,q in zip(s.points,pts): p.co=(q[0]*U,(H-q[1])*U,0,1)
    c.extrude=max(0,(z1-z0)/2-bev)*U; c.bevel_depth=bev*U; c.bevel_resolution=res; c.offset=-bev*U
    o=bpy.data.objects.new(name,c); o.location.z=(z0+z1)/2*U; col.objects.link(o); c.materials.append(mt(mat))
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); q=bpy.data.objects.new(name,me); q.location=o.location; col.objects.link(q); bpy.data.objects.remove(o); smooth(q,35); return q
def mesh(name,v,f,mat,ang=40):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.validate(); o=bpy.data.objects.new(name,me); col.objects.link(o); me.materials.append(mt(mat)); return smooth(o,ang)
def ring(name,x,y,w,h,r,t,z0,z1,mat):
    # a chamfer cut round an opening: a sloping band, z0 at the opening's edge, z1 outside; flat facets catch the light one by one
    a=rr(x,y,w,h,r,12); b=rr(x-t,y-t,w+2*t,h+2*t,r+t,12); n=len(a); v=[P(*p,z0) for p in a]+[P(*p,z1) for p in b]; return mesh(name,v,[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)],mat,60)
def dense(pts,step=.8):
    out=[]
    for i,p in enumerate(pts):
        q_=pts[(i+1)%len(pts)]; d=sqrt((q_[0]-p[0])**2+(q_[1]-p[1])**2); m=max(1,round(d/step)) if d>2.5 else 1
        out+=[(p[0]+(q_[0]-p[0])*j/m,p[1]+(q_[1]-p[1])*j/m) for j in range(m)]
    return out
def cap(name,x,y,w,h,r,z0,z1,mat,edge=1.5,dish=.7):
    # a moulded key: vertical sides, a rounded shoulder, a shallow dish across the top for the fingertip
    loops=[]; N=10; ref=[(a-x,b-y) for a,b in dense(rr(x,y,w,h,r,10),.6)]
    loops.append((0,z0)); loops.append((0,z1-edge))
    for i in range(1,N+1): a=pi/2*i/N; loops.append((edge*(1-cos(a)),z1-edge+edge*sin(a)))
    v=[];f=[];n=None
    def add(ins,z,k=1):
        nonlocal n
        fx,fy=(w-2*ins)/w,(h-2*ins)/h; pts=[(x+ins+a*fx,y+ins+b*fy) for a,b in ref]; n=len(pts); cx,cy=x+w/2,y+h/2; i0=len(v)
        for px,py in pts:
            qx,qy=cx+(px-cx)*k,cy+(py-cy)*k; dz=0
            if ins>=edge-1e-6: ty=min(1,abs(qy-cy)/(h/2-edge)); tx=min(1,abs(qx-cx)/(w/2-edge)); dz=-dish*(1-ty*ty)*(1-tx**6)
            v.append(P(qx,qy,z+dz))
        return i0
    idx=[add(a,b) for a,b in loops]+[add(edge,z1,1-i/16) for i in range(1,16)]
    for a,b in zip(idx,idx[1:]):
        for i in range(n): j=(i+1)%n; f.append((a+i,b+i,b+j,a+j))
    f.append(tuple(idx[-1]+i for i in range(n)))
    return mesh(name,v,f,mat,60)
def box(name,x,y,w,h,z0,z1,mat,bev=.3,r=.6): return plate(name,rr(x,y,w,h,r,5),[],z0,z1,mat,bev)
def recess(name,x,y,w,h,r,zf,zt,mat,floor=True):
    pts=rr(x,y,w,h,r,8); v=[P(a,b,zt) for a,b in pts]+[P(a,b,zf) for a,b in pts]; n=len(pts); f=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    if floor: f.append(tuple(range(n,2*n)))
    return mesh(name,v,f,mat,40)
def cyl(name,x,y,r,z0,z1,mat,bev=.25,holes=None): return plate(name,circ(x,y,r),[circ(x,y,h) for h in (holes or [])],z0,z1,mat,bev)
def ribbon(name,pts,z0,z1,t,mat):
    v=[];f=[];n=len(pts)
    for i,(x,y) in enumerate(pts):
        a=pts[max(0,i-1)];b=pts[min(n-1,i+1)]; dx,dy=b[0]-a[0],b[1]-a[1]; l=sqrt(dx*dx+dy*dy) or 1; nx,ny=-dy/l*t/2,dx/l*t/2
        v+=[P(x+nx,y+ny,z0),P(x+nx,y+ny,z1),P(x-nx,y-ny,z1),P(x-nx,y-ny,z0)]
    for i in range(n-1):
        for k in range(4): f.append((4*i+k,4*i+(k+1)%4,4*i+4+(k+1)%4,4*i+4+k))
    return mesh(name,v,f,mat,30)
def group(o,g): o.lightgroup=g; return o
dark=M('ledoff',Base_Color=(.02,.02,.02),Roughness=.2)
# ------------------------------------------------ the deck
if BODY:
    G=.35; TH=3.2
    wells=[(385,12,92,18,3),(481,12,44,18,3)]
    plate('top',rr(0,0,W,32-G,2.0,8),[rr(*w) for w in wells],-TH,0,face,.45,4)
    doorR=(16.6,40.6,206.8,152.8,5.2); vfd=(236,42,306,92,3); tw=(232,156,234,34,3); vw=(480,156,60,34,3)
    plate('mid',rr(0,32+G,W,172-2*G,.6,4),[rr(*doorR),rr(*vfd),rr(*tw),rr(*vw)],-TH,0,face,.4,4)
    fk=[(246+61*i,216,50,14) for i in range(5)]; fl=[(236+61*i,221.8,7,2.4) for i in range(5)]
    plate('bot',rr(0,204+G,W,46-G,2.0,8),[rr(20-.7,216-.7,64+1.4,14+1.4,2.6)]+[rr(x-.6,y-.6,w+1.2,h+1.2,2.2) for x,y,w,h in fk]+[rr(x,y,w,h,.7,4) for x,y,w,h in fl],-TH,0,face,.45,4)
    # bright cut edges round the openings that matter, as the decks of 1984 had them
    ring('ch',236.2,42.2,305.6,91.6,2.9,.9,-.75,.05,edge); ring('ch',232.1,156.1,233.8,33.8,2.9,.55,-.5,.04,edge); ring('ch',480.1,156.1,59.8,33.8,2.9,.55,-.5,.04,edge)
    for w in wells: ring('ch',w[0]+.1,w[1]+.1,w[2]-.2,w[3]-.2,2.9,.5,-.45,.04,edge)
    ring('ch',16.7,40.7,206.6,152.6,5.1,.55,-.5,.04,edge)
    box('chassis',1.5,1.5,W-3,H-3,-60,-TH-26,wellM,.5,1.5)
    for y in (32,204): box('rib',2,y-2,W-4,4,-TH-2,-TH-.3,wellM,.1,.2)
    def well(x,y,w,h,r,d): recess('well',x,y,w,h,r,-d,-.6,wellM)
    well(*tw,11); well(*vw,11); [well(*w,9) for w in wells]
    lit=emit('led',(1,1,1),14.)
    def led(x,y,z): group(box('led',x+.4,y+.3,6.2,1.8,z-3,z,lit,.25,.5),'led')
    t=-2.1 if DOWN else 0
    for n,x,w in (('rew',236,38),('play',279,54),('pause',338,38),('stop',381,38),('ff',424,38)):
        cap(n,x+.4,166.4,w-.8,18.6,2.6,-11,4.4+t,keyM,2.0,1.0); led(x+w/2-3.5,159.4,-5)
    for i in (0,1): cap('vol',484.4+27*i,166.4,23.2,18.6,2.6,-11,4.4+t,keyM,2.0,1.0)
    cap('eject',20.2,216.2,63.6,13.6,2.4,-9,3.8+t,keyM,1.8,.7)
    for x,y,w,h in fk: cap('fk',x+.1,y+.1,w-.2,h-.2,2.0,-9,2.4+t*.8,fkeyM,1.1,.3)
    for x,y,w,h in fl: led(x,y,-.5)
    recess('ejw',19.3,215.3,65.4,15.4,2.6,-12,-1,wellM)
    for x,w in ((388,20),(410,20),(432,20),(456,18),(487,18),(507,18)):
        d=-1.4 if DOWN else 0
        cap('btn',x+.25,14.2,w-.5,13.4,2,-9,2.2+d,btnM,.9,.15)
        if w==20: group(cyl('bl',x+16.4,17.6,1.35,0+d,2.6+d,lit,.3),'led')
    # the maker's name, cut from metal and pinned on
    c=bpy.data.curves.new('logo','FONT'); c.body='VECTONIC'; c.font=bpy.data.fonts.load(HERE+'logo.ttf'); c.size=1; c.space_character=1.06; c.resolution_u=8
    o=bpy.data.objects.new('logo',c); col.objects.link(o); vl.update(); bb=[v for v in o.bound_box]; x0,x1=min(b[0] for b in bb),max(b[0] for b in bb); y0,y1=min(b[1] for b in bb),max(b[1] for b in bb)
    k=(79.6-20.9)*U/(x1-x0); ky=(26.2-15.7)*U/(y1-y0); c.extrude=.5*U/k; c.bevel_depth=.22*U/k; c.bevel_resolution=1; c.offset=-.20*U/k; o.scale=(k,ky,k); o.location=(20.9*U-x0*k,(H-26.2)*U-y0*ky,.6*U); c.materials.append(logoM.m)
    # the display: a box with the filter glass in front; what it shows is drawn by the player, only its light is rendered here
    recess('vfdbox',*vfd,-13,-.5,wellM); plate('vfdglass',rr(236.4,42.4,305.2,91.2,2.6),[],-3.6,-1.5,filt,.5,5)
    if JOB in('A','B','irr'):
        zv=-1.2
        for x,y,w,h,s in ((244,48,30,7,1.0),(244,66,250,16,.75),(258,95,150,17,1.5),(466,92,70,29,1.0),(246,127,290,2.4,.5)):
            q_=mesh('glow',[P(x,y+h,zv),P(x+w,y+h,zv),P(x+w,y,zv),P(x,y,zv)],[(0,1,2,3)],emit('v%d'%x,(1,1,1),s*2.2)); q_.visible_camera=False; q_.visible_glossy=q_.visible_shadow=False; group(q_,'vfd')
    recess('bay',18,42,204,150,4,-27,-1,bayM)
    if DOOR:
        plate('dframe',rr(17.3,41.3,205.4,151.4,4.8),[rr(27.5,51.5,185,132,3.2)],-4,2.2,doorM,.9,5)
        ring('dtrim',28.4,52.4,183.2,130.2,2.6,1.2,-.6,1.5,edge)
        plate('window',rr(27.4,51.4,185.2,132.2,3),[],-2.4,-.2,acryl,.4,3)
        plate('grip',rr(102,43.6,36,4.8,2.2),[rr(102.8,44.4,34.4,3.2,1.5)],-1,2.6,doorM,.3); mesh('gripd',[P(103,47.4,2.22),P(137,47.4,2.22),P(137,44.6,2.22),P(103,44.6,2.22)],[(0,1,2,3)],wellM)
        for x in (47,178): box('hinge',x,188.6,12,2.6,1.2,3.0,doorM,.4,1.0)        # the door's two hinge clips
K=1.72; CX,CY=33.656,63.132; cw,ch=100.4,63.8; q=lambda x,y:(CX+x*K,CY+y*K)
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
    plate('liner',rr(24,48,192,138,4),[rr(30,54,180,126,3)],-27,-25.6,wellM,.4)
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
        plate('headend',mm([(21.6,49.4),(cw-21.6,49.4),(cw-13.9,ch-.1)]+[p for x,w in reversed(notch) for p in ([(x+w,ch-.1),(x+w,ch-4.6),(x,ch-4.6),(x,ch-.1)] if x>13.9 and x+w<cw-13.9 else [])]+[(13.9,ch-.1)]),ph+sh[4:],zF-.4,zF+1.7,body,.55,5)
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
    cyl('pinch',*q(64.2,hz+.6),3.7*K,-17,-9,rubber,.5); cyl('pinchc',*q(64.2,hz+.6),1.9*K,-17,-8.7,steel,.3); cyl('pinchp',*q(64.2,hz+.6),.8*K,-17,-8.0,chrome,.3); box('arm',*q(66,hz+2.4),9*K,2*K,-19,-10,steel,.4,1)
# ------------------------------------------------ light: soft cards, brightest in the middle, each in its own group
GR=['amb','L','C','R','vfd','led','bay']
for g in GR: vl.lightgroups.add(name=g)
def card(name,grp,loc,to,w,h,s,soft=.35,tilt=0):
    # a lamp, not an object: it never stands in another one's way
    z=(Vector(loc)-Vector(to)).normalized(); x=Vector((0,1,0)).cross(z).normalized(); y=z.cross(x); R=Matrix((x,y,z)).transposed()@Matrix.Rotation(math.radians(tilt),3,'Z')
    d=bpy.data.lights.new(name,'AREA'); d.shape='RECTANGLE'; d.size,d.size_y=w,h; d.energy=s*pi*w*h; d.use_nodes=True; t=d.node_tree; t.nodes.clear(); L=t.links.new; N=t.nodes.new
    ge=N('ShaderNodeNewGeometry'); sp=N('ShaderNodeSeparateXYZ'); L(ge.outputs['Parametric'],sp.inputs[0]); fac=None
    for i in (0,1):
        a=N('ShaderNodeMath'); a.operation='PINGPONG'; a.inputs[1].default_value=.5; L(sp.outputs[i],a.inputs[0]); mr=N('ShaderNodeMapRange'); mr.interpolation_type='SMOOTHERSTEP'; L(a.outputs[0],mr.inputs[0]); mr.inputs[1].default_value=0; mr.inputs[2].default_value=max(.001,soft*(1 if i==0 else .5))
        if fac is None: fac=mr.outputs[0]
        else: mu=N('ShaderNodeMath'); mu.operation='MULTIPLY'; L(fac,mu.inputs[0]); L(mr.outputs[0],mu.inputs[1]); fac=mu.outputs[0]
    e=N('ShaderNodeEmission'); L(fac,e.inputs[1]); o_=N('ShaderNodeOutputLight'); L(e.outputs[0],o_.inputs[0])
    o=bpy.data.objects.new(name,d); col.objects.link(o); o.matrix_world=Matrix.Translation(loc)@R.to_4x4(); o.visible_camera=False; o.lightgroup=grp; return o
def link(ls,name,pred,state='INCLUDE'):
    c=bpy.data.collections.new(name)
    for o in list(bpy.data.objects):
        if o.type in('MESH','FONT','CURVE') and not o.name.startswith('L_') and pred(o.name.split('.')[0]): c.objects.link(o)
    for x in c.collection_objects: x.light_linking.link_state=state
    for l in ls: l.light_linking.receiver_collection=c
C=(2.8,1.25,0); GLS=('window','vfdglass','front','back','headend','rim','winp','weld') if CLS[0]=='C' or BODY else ('window','vfdglass','winp')
S=lambda n:n in GLS
k1=card('L_key','amb',(1.4,8.2,7.2),C,8,3.0,20.,.4); k2=card('L_sheen','amb',(2.8,6.2,11.5),C,9,1.8,9.,.5); k3=card('L_low','amb',(2.8,-6.2,10),C,8,2.4,4.6,.5); link([k2,k3],'nogl',lambda n:not S(n))
# three positions of the same tall softbox, with a narrow helper on the far side: only the metal and the keys see them
for g,x,x2 in (('L',-.9,6.6),('C',2.9,9.4),('R',6.8,-1.4)):
    a=card('L_strip'+g,g,(x,3.0,15),(1.4+x*.5,1.25,0),2.0,11,38.,.5); b=card('L_help'+g,g,(x2,3,15),(1.4+x2*.5,1.25,0),.9,10,15.,.5); link([a,b],'metal'+g,lambda n:not S(n))
    # the panes mirror a window across the room, a leaning bright patch, very faint
    p1=card('L_pane'+g,g,(x+.6,3.2,15),(1.7+x*.5,1.25,0),2.3,12,.62,.10,-11); p2=card('L_paneb'+g,g,(x+3.4 if g!='R' else x-6.9,3.2,15),(3.1+x*.5,1.25,0),.7,12,.42,.16,-11); p3=card('L_panec'+g,g,(x+7.6 if g!='R' else x-4.8,3.2,15),(3.1+x*.5,1.25,0),1.9,12,.5,.12,-11); link([p1,p2,p3],'panes'+g,S)
# the wound tape and the pale plastics get a small lamp each side, for the fans of light
if JOB=='pack':
    for n,l in (('a',(-3.6,-3.2,12)),('b',(5.6,6.4,12))): card('L_fan'+n,'amb',l,(1.2,1.4,0),1.0,1.0,60.,.5)
if JOB in('hub','inside','heads','shell','irrcas'): card('L_cas','amb',(-1.7,5.8,9),(1.2,1.4,0),2.0,2.0,26.,.5)
if JOB=='shell' and CLS[0]=='C': card('L_ed','C',(-2.4,4.6,14),(1.2,1.4,0),1.0,10,1.3,.4); 
for x in (72,168):      # the bay's own two small bulbs, up behind the frame
    d=bpy.data.lights.new('bay','AREA'); d.shape='RECTANGLE'; d.size,d.size_y=.6,.06; d.energy=3.2; o=bpy.data.objects.new('bay',d); col.objects.link(o); o.location=(x*U,(H-49.5)*U,-6*U); v=(Vector((x*U,(H-130)*U,-15*U))-o.location); o.rotation_euler=v.to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; o.visible_transmission=False; o.lightgroup='bay'
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.lightgroup='amb'; nt=wd.node_tree; bg=next(n for n in nt.nodes if n.type=='BACKGROUND'); tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'],sp.inputs[0]); rp=nt.nodes.new('ShaderNodeValToRGB'); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; nt.links.new(sp.outputs[1],mr.inputs[0]); nt.links.new(mr.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements; e[0].position=.2; e[0].color=(.05,.05,.05,1); e[1].position=.85; e[1].color=(.44,.44,.44,1); nt.links.new(rp.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.42
if JOB in('mask','shellT'):
    for o in list(bpy.data.objects):
        if o.name.startswith('L_') or o.type=='LIGHT': bpy.data.objects.remove(o)
    bg.inputs[1].default_value=0
if JOB=='mask':
    for o in list(bpy.data.objects):
        if o.name.split('.')[0] in('vfdglass','window','glow'): bpy.data.objects.remove(o)
    for m in bpy.data.materials:
        if m.use_nodes and m.name in MASKV:
            t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*(MASKV[m.name],)*3,1); o_=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],o_.inputs[0])
    lit.node_tree.nodes['Emission'].inputs[1].default_value=0
if JOB=='irr':
    wm=satin('irr',(.8,.8,.8),.6,0.)
    for o in bpy.data.objects:
        if o.name.split('.')[0] in('top','mid','bot'): o.data.materials[0]=wm.m
        if o.name.split('.')[0]=='logo': o.hide_render=True
if JOB=='shellT': mesh('light',[P(*q(-6,ch+6),-27),P(*q(cw+6,ch+6),-27),P(*q(cw+6,-6),-27),P(*q(-6,-6),-27)],[(0,1,2,3)],emit('tl',(1,1,1),1.))
# ------------------------------------------------ camera and render
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); col.objects.link(cam); cam.location=(2.8,1.25,16); cd.sensor_width=36; cd.lens=36*16/(W*U); cd.clip_end=100; sc.camera=cam
sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_adaptive_sampling=False; cy.use_denoising=False; cy.max_bounces=16; cy.transmission_bounces=14; cy.glossy_bounces=5; cy.diffuse_bounces=4; cy.transparent_max_bounces=24; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=6; cy.blur_glossy=.3
sc.render.use_persistent_data=True; vl.cycles.denoising_store_passes=True
sc.render.resolution_x=int(W*SC); sc.render.resolution_y=int(H*SC); sc.render.film_transparent=True
CAS=(CX-3,CY-3,cw*K+6,ch*K+6)
DEF={'shell':CAS,'shellT':CAS,'irrcas':CAS,'inside':CAS,'pack':(CX+28.8*K-42,CY+27.6*K-43,86,86),'hub':(CX+28.8*K-19,CY+27.6*K-20,40,40),'heads':(CX+38,CY+(ch-6)*K,96,24)}
a=[float(v) for v in CROP.split(',')] if CROP else DEF.get(JOB)
if a:
    # whole pixels, so that every crop lands exactly on the full picture's grid
    x0,y0,x1,y1=round(a[0]*SC),round(a[1]*SC),round((a[0]+a[2])*SC),round((a[1]+a[3])*SC); RX,RY=sc.render.resolution_x,sc.render.resolution_y
    sc.render.use_border=True; sc.render.use_crop_to_border=True; sc.render.border_min_x=x0/RX; sc.render.border_max_x=x1/RX; sc.render.border_min_y=1-y1/RY; sc.render.border_max_y=1-y0/RY; print('CROP',x0,y0,x1-x0,y1-y0)
im=sc.render.image_settings; im.media_type='MULTI_LAYER_IMAGE'; im.file_format='OPEN_EXR_MULTILAYER'; im.color_depth='16'; im.exr_codec='ZIP'; sc.view_settings.view_transform='Raw'
if JOB=='hub':
    x,y=q(*hubs[0]); piv=Vector(P(x,y,0)); base=[(o,o.matrix_world.copy()) for o in hubparts]; vl.update(); base=[(o,o.matrix_world.copy()) for o in hubparts]
    a,b=[int(v) for v in args.get('frames','0-60').split('-')]
    for f in range(a,b):
        R=Matrix.Translation(piv)@Matrix.Rotation(-math.radians(f*2),4,'Z')@Matrix.Translation(-piv)
        for o,mw in base: o.matrix_world=R@mw
        sc.render.filepath=OUT.replace('#','%02d'%f); bpy.ops.render.render(write_still=True)
else: sc.render.filepath=OUT; bpy.ops.render.render(write_still=True)
