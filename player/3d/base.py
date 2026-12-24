"""Materials and shapes, shared by every deck (run by scene.py)."""
import bpy, math, sys, os
from math import pi, cos, sin, sqrt, atan2
from mathutils import Vector, Matrix
JOB=args.get('job','A'); SPP=int(args.get('spp',64)); SC=float(args.get('scale',2)); OUT=args['out']; CROP=args.get('crop'); CLS=args.get('cls','O1'); FLAVOUR=args.get('fl','white')
U=.01; W,H=LAY.get('W',560),LAY.get('H',250)
BODY=JOB in('gears','motor','A','B','mask','irr','knob','cap','G','arm'); DOWN=JOB=='B'; DOOR=JOB=='B' or (JOB=='mask' and args.get('door'))
PAINT={'w':(.8,)*3,'k':(0,0,0)}.get(args.get('paint'),(.8,)*3)      # a painted deck is rendered twice, its paint white and black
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
def cap(name,x,y,w,h,r,z0,z1,mat,edge=1.5,dish=.7,nose=None):
    # a moulded key: vertical sides, a rounded shoulder, a shallow dish across the top for the fingertip
    # nose: (where it begins, how far it falls): a piano key's front rolls over towards the finger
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
            if nose and z>z0+.01: tn=max(0,(qy-y-h*nose[0])/(h*(1-nose[0]))); dz-=nose[1]*tn*tn*(3-2*tn)
            v.append(P(qx,qy,z+dz))
        return i0
    idx=[add(a,b) for a,b in loops]+[add(edge,z1,1-i/16) for i in range(1,16)]
    for a,b in zip(idx,idx[1:]):
        for i in range(n): j=(i+1)%n; f.append((a+i,b+i,b+j,a+j))
    f.append(tuple(idx[-1]+i for i in range(n)))
    return mesh(name,v,f,mat,60)
def box(name,x,y,w,h,z0,z1,mat,bev=.3,r=.6): return plate(name,rr(x,y,w,h,r,5),[],z0,z1,mat,bev)
def recess(name,x,y,w,h,r,zf,zt,mat,floor=True):
    pts=rr(x,y,w,h,r,36 if r>12 else 8); v=[P(a,b,zt) for a,b in pts]+[P(a,b,zf) for a,b in pts]; n=len(pts); f=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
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
def lathe(name,x,y,prof,mat,n=128,ang=30,close=True):
    # a turned part: the profile (radius, height) swept round, from the outside in
    v=[];f=[]
    for r,z in prof: v+=[P(x+r*cos(2*pi*i/n),y+r*sin(2*pi*i/n),z) for i in range(n)]
    for k in range(len(prof)-1):
        for i in range(n): j=(i+1)%n; f.append((k*n+i,k*n+j,k*n+n+j,k*n+n+i))
    if close: f.append(tuple((len(prof)-1)*n+i for i in range(n)))
    return mesh(name,v,f,mat,ang)
def spun(name,x,y,mask,rough=.26,aniso=.88,base=NEUTRAL):
    # turned metal: the light runs round it in fans, as the grooves of the lathe lie
    m=M(name,mask,Base_Color=(base,)*3,Metallic=1.,Roughness=rough,Anisotropic=aniso); vm=m.n('ShaderNodeVectorMath',operation='SUBTRACT'); m.l(m.pos(),vm.inputs[0]); vm.inputs[1].default_value=P(x,y,0); sp=m.n('ShaderNodeSeparateXYZ'); m.l(vm.outputs[0],sp.inputs[0])
    tg=m.n('ShaderNodeCombineXYZ'); m.l(m.math('MULTIPLY',sp.outputs[1],-1),tg.inputs[0]); m.l(sp.outputs[0],tg.inputs[1]); nv=m.n('ShaderNodeVectorMath',operation='NORMALIZE'); m.l(tg.outputs[0],nv.inputs[0]); m.l(nv.outputs[0],m.inp('Tangent')); return m
def sheet(name,outer,holes,mat,z=0): return plate(name,outer,holes,z-.001,z+.001,mat,0,0)
def lips(name,rects,t,depth,mat,outer=False,n=8):
    # the rolled edge of a pressed or moulded sheet round an opening (or, outer, round the whole): it starts level with the
    # sheet, a hair outside the edge, so that no seam shows
    v=[];f=[]
    for x,y,w,h,r in rects:
        loops=[(0,-depth)]+[(t*(1-cos(pi/2*i/n)),-t+t*sin(pi/2*i/n)) for i in range(n+1)]+[(t*1.25,0)]; first=None
        for d,z in loops:
            e=-d if outer else d; p=rr(x-e,y-e,w+2*e,h+2*e,max(.02,r+e),36 if r>12 else 10); i0=len(v); v+=[P(a,b,z) for a,b in p]; m=len(p)
            if first is not None:
                for i in range(m): j=(i+1)%m; f.append((first+i,first+j,i0+j,i0+i))
            first=i0
    return mesh(name,v,f,mat,80)
def grow(r,d): return (r[0]-d,r[1]-d,r[2]+2*d,r[3]+2*d,r[4]+d)
def lens(name,base,s,rough=.08):
    # a lamp's cap: coloured plastic that mirrors the room when it is dark, and shines when it is lit
    m=M(name,Base_Color=base,Roughness=rough,Specular_IOR_Level=.6); next(i for i in m.b.inputs if i.name=='Emission Color').default_value=(1,1,1,1); next(i for i in m.b.inputs if i.name=='Emission Strength').default_value=s; return m
def bulb(x,y,z,to,w,h,e,grp):
    d=bpy.data.lights.new('bulb','AREA'); d.shape='RECTANGLE'; d.size,d.size_y=w*U,h*U; d.energy=e; o=bpy.data.objects.new('bulb',d); col.objects.link(o); o.location=P(x,y,z); o.rotation_euler=(Vector(P(*to))-o.location).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; o.visible_transmission=False; o.visible_glossy=False; o.lightgroup=grp; return o
def pscrew(x,y,a,r=2.6,mat=None):
    # a countersunk panel screw with its slot
    mat=mat or steel; lathe('screw',x,y,[(r+.5,-.02),(r+.25,-.5),(r,-.9),(r,-.3),(r-.35,.12),(r*.4,.3)],mat,48); c_,s_=cos(a),sin(a); L_,w_=r-.45,.42
    mesh('slot',[P(x+c_*i*L_-s_*j*w_,y+s_*i*L_+c_*j*w_,.32) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))],[(0,1,2,3)],black0)
def dot(x,y,m,z=0,r=1.9,seat=None):
    # a small round lamp, sunk into the front or into a key's cap
    if seat: recess('lw',x-r-.45,y-r-.45,2*r+.9,2*r+.9,r+.449,-3,-.5,seat)
    group(lathe('lampl',x,y,[(r+.15,z-2.0),(r+.05,z-.3),(r*.8,z+.3),(r*.45,z+.65),(.1,z+.8)],m,32,80),'led')
def btns(wx,by,mat,wells=True):
    # S M L and settings, minimise and close: the same six small buttons on every deck
    d=-1.4 if DOWN else 0
    for x,w in ((3,20),(25,20),(47,20),(71,18),(102,18),(122,18)):
        cap('btn',wx+x+.25,by+2.2,w-.5,13.4,2,-9,2.2+d,mat,.9,.15)
        if w==20: group(cyl('bl',wx+x+16.4,by+5.6,1.35,0+d,2.6+d,lit,.3),'led')
def pane(name,x,y,w,h,z,mat): return mesh(name,[P(x,y+h,z),P(x+w,y+h,z),P(x+w,y,z),P(x,y,z)],[(0,1,2,3)],mat)
def glow(x,y,w,h,s,z=-1.2):
    q_=pane('glow',x,y,w,h,z,emit('v',(1,1,1),s*2.2)); q_.visible_camera=False; q_.visible_glossy=q_.visible_shadow=False; group(q_,'vfd')
lit=emit('led',(1,1,1),14.)
cardM=satin('card',(0,0,0),1.,0.)      # a printed card: the player prints and lights it, so here it only takes the glass's reflection
