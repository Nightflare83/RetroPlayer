"""The lamps, the camera and the render (run by scene.py)."""
# ------------------------------------------------ light: soft cards, brightest in the middle, each in its own group
F1,F2,F3=[float(v) for v in args.get('fans','3,1.6,28').split(',')]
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
OX,OY=W*U/2-2.8,H*U/2-1.25      # the studio stands the same round every size: its middle is the front's middle
_card=card
LX=max(1,W/560*1.06) if W>600 else 1      # a wider front needs a wider studio, or its far corner falls into the dark
def card(name,grp,loc,to,w,h,*a,**k): return _card(name,grp,((loc[0]-2.8)*LX+2.8+OX,loc[1]+OY,loc[2]),((to[0]-2.8)*LX+2.8+OX,to[1]+OY,to[2]),w*LX,h,*a,**k)
C=(2.8,1.25,0); GLS=('window','vfdglass','mglass','gsheet','front','back','headend','rim','winp','weld') if CLS[0]=='C' or BODY else ('window','vfdglass','winp')
S=lambda n:n in GLS
k1=card('L_key','amb',(1.4,8.2,7.2),C,8,3.0,20.,.4); k2=card('L_sheen','amb',(2.8,6.2,11.5),C,9,1.8,9.,.5); k3=card('L_low','amb',(2.8,-6.2,10),C,8,2.4,4.6,.5); MT=lambda n:n in globals().get('MECH',()); link([k2,k3],'nogl',lambda n:not S(n) and not MT(n))
# three positions of the same tall softbox, with a narrow helper on the far side: only the metal and the keys see them
for g,x,x2 in (('L',-.9,6.6),('C',2.9,9.4),('R',6.8,-1.4)):
    a=card('L_strip'+g,g,(x,3.0,15),(1.4+x*.5,1.25,0),2.0,11,38.,.5); b=card('L_help'+g,g,(x2,3,15),(1.4+x2*.5,1.25,0),.9,10,15.,.5); link([a,b],'metal'+g,lambda n:not S(n) and not MT(n))
    # the panes mirror a window across the room, a leaning bright patch, very faint
    p1=card('L_pane'+g,g,(x+.6,3.2,15),(1.7+x*.5,1.25,0),2.3,12,.62,.10,-11); p2=card('L_paneb'+g,g,(x+3.4 if g!='R' else x-6.9,3.2,15),(3.1+x*.5,1.25,0),.7,12,.42,.16,-11); p3=card('L_panec'+g,g,(x+7.6 if g!='R' else x-4.8,3.2,15),(3.1+x*.5,1.25,0),1.9,12,.5,.12,-11); link([p1,p2,p3],'panes'+g,S)
if 'MECH' in globals() and (BODY or JOB in('post','roller')):
    ff=[card('L_mech'+n,g,(l[0]+.155,l[1]-.137,l[2]),(1.325,1.163,-.1),w_,h_,e,.5) for n,g,l,w_,h_,e in (('a','bay',(-2.6,5.2,9.5),1.1,1.1,F1),('b','bay',(5.4,3.6,10),.9,.9,F2),('c','amb',(-1.2,5.6,12),2.2,2.2,F3))]; link(ff,'fans',MT)
# the wound tape and the pale plastics get a small lamp each side, for the fans of light
if JOB=='pack':
    for n,l in (('a',(-3.6,-3.2,12)),('b',(5.6,6.4,12))): card('L_fan'+n,'amb',l,(1.2,1.4,0),1.0,1.0,60.,.5)
if JOB in('hub','inside','heads','pinch','shell','irrcas','dshell','dhub','dirr'): card('L_cas','amb',(-1.7,5.8,9),(1.2,1.4,0),2.0,2.0,26.,.5)
if JOB=='shell' and CLS[0]=='C': card('L_ed','C',(-2.4,4.6,14),(1.2,1.4,0),1.0,10,1.3,.4); 
for x,yb in LAY['bulbs']:      # the bay's own two small bulbs, up behind the frame
    d=bpy.data.lights.new('bay','AREA'); d.shape='RECTANGLE'; bk=LAY['cs'][2]/1.72 if 'cs' in LAY else 1; d.size,d.size_y=.6*bk,.06*bk; d.energy=3.2*bk*bk; o=bpy.data.objects.new('bay',d); col.objects.link(o); o.location=(x*U,(H-yb)*U,-6*U); v=(Vector((x*U,(H-yb-80.5*bk)*U,-15*U))-o.location); o.rotation_euler=v.to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; o.visible_transmission=False; o.lightgroup='bay'
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.lightgroup='amb'; nt=wd.node_tree; bg=next(n for n in nt.nodes if n.type=='BACKGROUND'); tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'],sp.inputs[0]); rp=nt.nodes.new('ShaderNodeValToRGB'); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; nt.links.new(sp.outputs[1],mr.inputs[0]); nt.links.new(mr.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements; e[0].position=.2; e[0].color=(.05,.05,.05,1); e[1].position=.85; e[1].color=(.44,.44,.44,1); nt.links.new(rp.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.42
nm=lambda o:o.name.split('.')[0]
if JOB in('mask','shellT','dshellT'):
    for o in list(bpy.data.objects):
        if o.name.startswith('L_') or o.type=='LIGHT': bpy.data.objects.remove(o)
    bg.inputs[1].default_value=0
if JOB=='mask':
    for o in list(bpy.data.objects):
        if nm(o) in('vfdglass','window','mglass','glow'): bpy.data.objects.remove(o)
    for m in bpy.data.materials:
        if m.use_nodes and m.name in MASKV:
            t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*(MASKV[m.name],)*3,1); o_=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],o_.inputs[0])
    lit.node_tree.nodes['Emission'].inputs[1].default_value=0
if JOB=='irr':
    wm=satin('irr',(.8,.8,.8),.6,0.)
    for o in list(bpy.data.objects):
        if nm(o) in('top','mid','bot','card','lipb','gsheet','frame'): o.data.materials[0]=wm.m
        if nm(o) in('logo','mglass'): o.hide_render=True
if JOB=='cap':
    for o in list(bpy.data.objects):
        if o.type in('MESH','FONT','CURVE') and nm(o) not in('cap','capg') and not o.name.startswith('L_'): bpy.data.objects.remove(o)
if JOB=='shellT': mesh('light',[P(*q(-6,ch+6),-27),P(*q(cw+6,ch+6),-27),P(*q(cw+6,-6),-27),P(*q(-6,-6),-27)],[(0,1,2,3)],emit('tl',(1,1,1),1.))
# ------------------------------------------------ camera and render
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); col.objects.link(cam); cam.location=(W*U/2,H*U/2,16); cd.sensor_width=36; cd.sensor_fit='HORIZONTAL'; cd.lens=36*16/(W*U); cd.clip_end=100; sc.camera=cam
sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_adaptive_sampling=False; cy.use_denoising=False; cy.max_bounces=16; cy.transmission_bounces=14; cy.glossy_bounces=5; cy.diffuse_bounces=4; cy.transparent_max_bounces=24; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=6; cy.blur_glossy=.3
sc.render.use_persistent_data=True; vl.cycles.denoising_store_passes=True
sc.render.resolution_x=int(W*SC); sc.render.resolution_y=int(H*SC); sc.render.film_transparent=True
if MODEL!='dat' and not FORM: CAS=(CX-3,CY-3,cw*K+6,ch*K+6); DEF={'shell':CAS,'shellT':CAS,'irrcas':CAS,'inside':CAS,'pack':(CX+28.8*K-42,CY+27.6*K-43,86,86),'hub':(CX+28.8*K-19,CY+27.6*K-20,40,40),'heads':(CX+38,CY+(ch-6)*K,96,24),'pinch':(CX+64.2*K-8,CY+57*K,17,26)}
if FORM: kr_=LAY.get('knobR') or [None]; DEF={'knob':kr_[min(int(args.get('which',0)),len(kr_)-1)],'cap':LAY.get('cap'),'arm':LAY.get('armR'),'G':LAY.get('win')}
elif BODY: DEF={'knob':LAY.get('knob'),'cap':LAY.get('cap'),'G':LAY.get('win'),'gears':LAY.get('gears'),'motor':LAY.get('motor')}
if MODEL=='dat' and not BODY and not FORM: DEF=DEFD
a=[float(v) for v in CROP.split(',')] if CROP else DEF.get(JOB)
if a:
    # whole pixels, so that every crop lands exactly on the full picture's grid
    x0,y0,x1,y1=round(a[0]*SC),round(a[1]*SC),round((a[0]+a[2])*SC),round((a[1]+a[3])*SC); RX,RY=sc.render.resolution_x,sc.render.resolution_y
    sc.render.use_border=True; sc.render.use_crop_to_border=True; sc.render.border_min_x=x0/RX; sc.render.border_max_x=x1/RX; sc.render.border_min_y=1-y1/RY; sc.render.border_max_y=1-y0/RY; print('CROP',x0,y0,x1-x0,y1-y0)
im=sc.render.image_settings; im.media_type='MULTI_LAYER_IMAGE'; im.file_format='OPEN_EXR_MULTILAYER'; im.color_depth='16'; im.exr_codec='ZIP'; sc.view_settings.view_transform='Raw'
if JOB in('hub','dhub','knob'):
    x,y,stp=(*q(*hubs[0]),2) if JOB=='hub' else TURN; piv=Vector(P(x,y,0)); base=[(o,o.matrix_world.copy()) for o in hubparts]; vl.update(); base=[(o,o.matrix_world.copy()) for o in hubparts]
    a,b=[int(v) for v in args.get('frames','0-60').split('-')]
    for f in range(a,b):
        R=Matrix.Translation(piv)@Matrix.Rotation(-math.radians(f*stp),4,'Z')@Matrix.Translation(-piv)
        for o,mw in base: o.matrix_world=R@mw
        sc.render.filepath=OUT.replace('#','%02d'%f); bpy.ops.render.render(write_still=True)
elif JOB=='motor':      # six holes: sixty degrees, in steps of two
    gearparts=[(*MOTOR,1,rotparts)]; JOB='gears'
if JOB=='gears':      # one of the large gear's five spokes to the next: 72 degrees, in steps of two; the pinion goes round twice as fast, the other way
    vl.update(); base=[(o,o.matrix_world.copy(),Vector(P(x,y,0)),k) for x,y,k,ps in gearparts for o in ps]; a,b=[int(v) for v in args.get('frames','0-30' if args.get('job')=='motor' else '0-36').split('-')]
    for f in range(a,b):
        for o,mw,piv,k in base: o.matrix_world=Matrix.Translation(piv)@Matrix.Rotation(-math.radians(f*2*k),4,'Z')@Matrix.Translation(-piv)@mw
        sc.render.filepath=OUT.replace('#','%02d'%f); bpy.ops.render.render(write_still=True)
elif JOB not in('hub','dhub','knob'): sc.render.filepath=OUT; bpy.ops.render.render(write_still=True)
