# the pocket, the tuner and the strip themselves (see forms.py, which runs this)
R0=LAY['R']; TH=3.2; oz,ve,lo,te=[MODEL==m for m in ('silver','black84','bauhaus','dat')]
keys_=LAY['keys_']; pads=LAY['pads']; vol=LAY['vol']; wells=LAY['wells']; beds=LAY['beds']; disp=LAY['disp']; dial=LAY['dial']; np_=LAY.get('np'); glass=LAY['glass']; strip=LAY['strip']; gr_=LAY['grille']; edgem=LAY['edge']; met=LAY['met']; seek=LAY['seek']; knobs=LAY['knobs']; lamps_=LAY['lamps']
if glass: disp,dial,np_=[glass],None,None      # one long window: everything it shows lies behind the same glass
wins=[(*w,4) for w in [*disp,*([np_] if np_ else [])]]; leds=[(x,y,w) for n,x,y,w,h in [*keys_,*[p for p in pads if p[0][0]=='p' and p[0]!='dn']]] if LAY['led'] else []
t=-2.1 if DOWN else 0
def rim(w,tk=.75,d=.65,m=None): ring('ch',w[0]+.1,w[1]+.1,w[2]-.2,w[3]-.2,w[4]-.1,tk,-d,.05,m or edge)
def well(w,d,m=None,g_=0): recess('well',*grow(w,g_),-d,-.6 if not lo else -1.2,m or wellM)
capM=anod('capm',1.,.26,.6); bezM=anod('bez',1.,.15,.3); skM=anod('skirt',1.,.30,.0)
def smalls(mat):
    d=-1.4 if DOWN else 0
    for x,y,w,l_ in LAY['btn']:
        cap('btn',x+.25,y+.2,w-.5,13.4,2,-9,2.2+d,mat,.9,.15)
        if l_: group(cyl('bl',x+w-(3.6 if w==20 else 5.5),y+(3.6 if w==20 else 6.0),1.35,0+d,2.6+d,lit,.3),'led')
# the seek slot (x, y, width) and its place among the openings
slot=(seek[0],seek[1]+.5,seek[2],4,2-.001) if seek else None
hubparts=[]; KN=int(args.get('which',0))
def knurled(i,x,y,d,mats):
    # a small knob: a knurled skirt, a turned face with a cut edge
    r=d/2; k=r/31; g=[]; parts=[]; sk_,fm_=mats; hz=7.5 if d<36 else 9 if d<70 else 13
    for j in range(72):
        a=2*pi*j/72
        for da,q_ in ((-.030,r-1.1),(-.016,r-.1),(.016,r-.1),(.030,r-1.1)): g.append((x+q_*cos(a+da),y+q_*sin(a+da)))
    parts.append(plate('knurl',g,[],.5,hz,sk_,.3,2)); lathe('kshoulder',x,y,[(r-1.15,hz-.12),(r-1.7,hz+.25),(r*.84,hz+.45),(r*.765,hz+.35)],sk_,96,30)
    lathe('kface',x,y,[(r*.755,hz-.2),(r*.755,hz+2.6)],sk_,96,30,False); lathe('kcut',x,y,[(r*.755,hz+2.6),(r*.725,hz+3.4)],edge,96,20,False); lathe('kf',x,y,[(r*.725,hz+3.4),(r*.4,hz+3.45),(1,hz+3.4),(.2,hz+3.35)],fm_,128,30)
    lathe('kbase',x,y,[(r+1.1,-.02),(r+.6,.5),(r*.6,.55)],bezM,96,30); return parts
def black_knob(x,y,d):
    # the Technix's own: smooth and black, a bright ring where it meets the glass
    r=d/2; k=r/20; kb=satin('kblack',(.013,.0135,.0145),.30,.5)
    lathe('kb',x,y,[(r+1.3,-.3),(r+.8,.35),(r,.5)],edge,128,30,False); lathe('knob',x,y,[(r,.4),(r,8.6),(r-.4,9.6),(r-1.4,10.2),(r*.81,10.4),(r*.775,10.2)],kb,160,25,False)
    lathe('knobt',x,y,[(r*.775,10.2),(r*.765,13.2),(r*.73,14.1),(r*.66,14.5),(r*.3,14.3),(.2,14.2)],kb,160,25); lathe('knobr',x,y,[(r*.83,10.42),(r*.815,10.75),(r*.795,10.8),(r*.78,10.5)],edge,128,40,False)
def tray(w,d,s,glz=(-3.4,-1.4)):
    # a display: a dark box with its filter glass; what it shows is the player's, only the light it throws is rendered
    x,y,a,b,r=w; recess('vfdbox',x,y,a,b,r,-d,-.5,wellM); plate('vfdglass',rr(x+.4,y+.4,a-.8,b-.8,r-.4),[],*glz,filt,.5,5)
    if JOB in('A','B') and s: glow(x+10,y+b*.22,a-20,b*.5,s)
def lamp_at(x,y,col_,r=3.4,rg=True,mat=None):
    if rg: lathe('lring',x,y,[(r+1.3,-.05),(r+1.1,.7),(r+.7,.9),(r+.3,.6),(r,-1.0)],edge,48,30,False)
    group(lathe('lampl',x,y,[(r,-1.0),(r-.2,.2),(r-.7,1.0),(r-1.5,1.7),(r*.3,2.0),(.2,2.1)],mat or lens('lensm',col_,9.),40,80),'led')
if oz or ve:
    holes=[rr(*w) for w in [*wells,*beds,*wins]]
    if dial: holes.append(rr(*dial,4))
    if met: holes+=[rr(*m,3) for m in met]
    if slot: holes.append(rr(*slot))
    lr=3.4 if oz else 2.3; holes+=[circ(x,y,lr+(.6 if oz else .1),48) for x,y in lamps_]
    plate('top',rr(0,0,W,H,2.4,8),holes,-TH,0,face,.45,4); box('chassis',1.5,1.5,W-3,H-3,-60,-TH-26,wellM,.5,1.5)
    for w in wells: well(w,9); rim(w,*((.75,.65) if oz else (.5,.45)))
    for w in beds: well(w,14 if oz else 11); rim(w,*((.75,.65) if oz else (.55,.5)))
    if oz:
        keyO=anod('okey',1.,.30,.72); q_=8; [pscrew(x,y,(.35,1.1,1.9,.6)[i],2.4,mat=spun('scrm%d'%i,x,y,0,.46,.72,.30)) for i,(x,y) in enumerate(((q_,q_),(W-q_,q_),(q_,H-q_),(W-q_,H-q_))) if H>60]
        for n,x,y,w,h in keys_: cap('okey',x+.2,y+.2,w-.4,h-.4,1.8,-14,(6.2 if h>20 else 5.2)+t*1.25,keyO,1.3,.45,(.70,4.6 if h>20 else 3.0))
        smalls(btnM)
        for w in wins: tray(w,11,.55); rim(w,.9,.75)
        if dial: tray((*dial,4),13,.7); plate('bez',rr(dial[0]-2.6,dial[1]-2.6,dial[2]+5.2,dial[3]+5.2,6.6),[rr(dial[0]+.2,dial[1]+.2,dial[2]-.4,dial[3]-.4,4)],-1.6,1.7,bezM,.8,5)
        for x,y,w,h in met:
            recess('mbox',x,y,w,h,3,-9,-.5,satin('mwall',(.10,.09,.075),.6,.3)); pane('card',x,y,w,h,-6.5,cardM); pane('mglass',x-.3,y-.3,w+.6,h+.6,-1.3,filt)
            plate('bez',rr(x-2.6,y-2.6,w+5.2,h+5.2,5.6),[rr(x+.2,y+.2,w-.4,h-.4,3)],-1.6,1.7,bezM,.8,5)
            if JOB in('A','B','irr','knob'):
                for f in (.26,.74): bulb(x+w*f,y+h-2.6,-3.4,(x+w*(.5+(f-.5)*.7),y+h*.30,-6.5),7,1.2,.42,'vfd')
        for x,y in lamps_: lamp_at(x,y,(.05,.028,.014))
    else:
        for n,x,y,w,h in [*keys_,*pads,*vol]: cap(n,x+.4,y+.4,w-.8,h-1.4,2.6,-11,4.4+t,keyM,1.25,.30)
        for x,y,w in leds: group(box('led',x+w/2-3.1,y-5.7,6.2,1.8,-8,-5,lit,.25,.5),'led')
        smalls(btnM)
        for w in wins: tray(w,13,.8,(-3.6,-1.5)); rim(w,.9,.75)
        if dial: tray((*dial,4),13,.8,(-3.6,-1.5)); rim((*dial,4),.9,.75)
        for x,y in lamps_: recess('lw',x-2.4,y-2.4,4.8,4.8,2.399,-3,-.6,wellM); rim((x-2.4,y-2.4,4.8,4.8,2.399),.35,.35); lamp_at(x,y,(.018,.020,.021),2.2,False)
        if LAY['logo']:      # the maker's name, cut from metal and pinned on, as on the deck
            lx,ly=LAY['logo'][0]-20,LAY['logo'][1]-26; c=bpy.data.curves.new('logo','FONT'); c.body='VECTONIC'; c.font=bpy.data.fonts.load(HERE+'logo.ttf'); c.size=1; c.space_character=1.06; c.resolution_u=8
            o=bpy.data.objects.new('logo',c); col.objects.link(o); vl.update(); bb=[v for v in o.bound_box]; x0,x1=min(b[0] for b in bb),max(b[0] for b in bb); y0,y1=min(b[1] for b in bb),max(b[1] for b in bb)
            k=(79.6-20.9)*U/(x1-x0); ky=(26.2-15.7)*U/(y1-y0); c.extrude=.5*U/k; c.bevel_depth=.22*U/k; c.bevel_resolution=1; c.offset=-.20*U/k; o.scale=(k,ky,k); o.location=((20.9+lx)*U-x0*k,(H-26.2-ly)*U-y0*ky,.6*U); c.materials.append(logoM.m)
    if slot: well(slot,5); rim(slot,.4,.4)
    for i,(x,y,d) in enumerate(knobs):
        p=knurled(i,x,y,d,(skM,spun('kfm%d'%i,x,y,1.,.24,.86)))
        if i==KN: hubparts=p
if te:
    keyT=anod('tkey',1.,.31,.80); glassM=M('gsheet',Base_Color=(.0032,.0034,.0038),Roughness=.03,IOR=1.5); fr=3.0
    khol=[rr(x-.55,y-.55,w+1.1,h+1.1-1.0,2.8) for n,x,y,w,h in [*keys_,*vol]]+[circ(x+w/2,y-5,2.35,32) for x,y,w in leds]+([rr(*slot)] if slot else []); gb=strip-.5 if strip else H-fr
    plate('frame',rr(0,0,W,H,2.4,8),[rr(fr,fr,W-2*fr,gb-fr,1.6,8),*(khol if strip else [])],-8,.9,face,.6,4); ring('ch',fr+.05,fr+.05,W-2*fr-.1,gb-fr-.1,1.5,.35,.45,.95,edge)
    plate('gsheet',rr(fr-.3,fr-.3,W-2*fr+.6,gb-fr+.6,1.5,8),[rr(*w) for w in wells]+([] if strip else khol),-3,-.1,glassM,.22,4); box('chassis',1.5,1.5,W-3,H-3,-64,-34,wellM,.5,1.5)
    for w in wells: recess('well',*w,-9,-.5,wellM); ring('ch',w[0]+.1,w[1]+.1,w[2]-.2,w[3]-.2,2.9,.45,-.45,-.06,edge)
    lensM=lens('lensm',(.022,.022,.024),9.)
    for n,x,y,w,h in [*keys_,*vol]:
        recess('well',x-.55,y-.55,w+1.1,h+.1,2.8,-9,-.5,wellM); cap('tkey',x,y,w,h-1.0,2.3,-9,(1.5 if DOWN else 3.9),keyT,1.0,.4)
    for x,y,w in leds: X,Y=x+w/2,y-5; recess('lw',X-2.3,Y-2.3,4.6,4.6,2.299,-3,-.5,wellM); group(lathe('lampl',X,Y,[(2.05,-2.2),(1.95,-.2),(1.55,.45),(.9,.85),(.2,1.0)],lensM,32,80),'led')
    smalls(btnM)
    if slot: well(slot,5); ring('ch',slot[0]+.1,slot[1]+.1,slot[2]-.2,slot[3]-.2,1.9,.35,-.4,-.06,edge)
    for x,y,d in knobs: black_knob(x,y,d)
if lo:
    enam=satin('enamel',PAINT,.34,.46,Coat_Weight=.7,Coat_Roughness=.13); pl=satin('plast',PAINT,.40,.42); ply=satin('playk',PAINT,.36,.46); greyM=satin('grey',(.17,.168,.16),.42,.4); darkP=satin('darkp',(.020,.0205,.0195),.40,.45); capP=satin('capp',PAINT,.38,.44); E0=4.0 if H>60 else 3.0
    cards=[(*v,2.5) for v in [*disp,*[w for w in (np_,edgem,dial) if w]]]
    # the speaker's openings: drilled holes or long slots, each with a softly rounded edge, dark cloth behind them
    gh=[] if not gr_ else [(gr_['x']+i*gr_['step']-gr_['r'],gr_['y']+j*gr_['step']-gr_['r'],2*gr_['r'],2*gr_['r'],gr_['r']-.001) for j in range(gr_['ny']) for i in range(gr_['nx'])] if gr_['kind']=='dots' else [(gr_['x'],gr_['y']+i*gr_['step'],gr_['w'],gr_['h'],gr_['h']/2-.001) for i in range(gr_['n'])]
    if gh: x0,y0=min(g[0] for g in gh)-4,min(g[1] for g in gh)-4; plate('cloth',rr(x0,y0,max(g[0]+g[2] for g in gh)+4-x0,max(g[1]+g[3] for g in gh)+4-y0,2),[],-9,-7.5,darkP,.2,2)
    ks=[(x+.0,y+.0,w,h,2.0) for n,x,y,w,h in keys_]
    boxes=[*[(w,.8) for w in wells],*[(grow(c_,2.0),.5) for c_ in cards],*[(k,.8) for k in ks]]+([(slot,.6)] if slot else [])+[(g,.45) for g in gh]
    sr=[(x,y,d/2+2.2) for x,y,d in knobs]
    sheet('top',rr(E0,E0,W-2*E0,H-2*E0,R0-E0,36),[rr(*grow(b,t_),10) for b,t_ in boxes]+[circ(x,y,3.4,40) for x,y in lamps_]+[rr(x-r-.875,y-r-.875,2*r+1.75,2*r+1.75,r+.874,36) for x,y,r in sr],enam)
    lips('lipb',[(0,0,W,H,R0)],E0/1.25,20,enam,outer=True,n=12)
    for b,t_ in boxes: lips('lipb',[b],t_*.8,3.0,enam,n=7)
    lips('lipb',[(x-2.9,y-2.9,5.8,5.8,2.899) for x,y in lamps_]+[(x-r,y-r,2*r,2*r,r-.001) for x,y,r in sr],.4 if False else .7*.8,3,enam,n=7) if lamps_ or sr else None
    box('chassis',4,4,W-8,H-8,-60,-34,wellM,.5,max(2,R0-6)); [well(w,9) for w in wells]; [well(k,9) for k in ks]; smalls(pl)
    if slot: well(slot,4.2)
    for i,((n,x,y,w,h),k) in enumerate(zip(keys_,ks)): cap('pkey' if n[:4]=='play' else 'key',x+.45,y+.45,w-.9,h-.9,1.6,-8,1.9+t,ply if n[:4]=='play' else pl,1.0,.75)
    for c_ in cards:
        lcd=c_[:4]!=(edgem or ()) and c_[:4]!=(dial or ()); z_=-2.2 if lcd else -3.8
        recess('mbox',*c_,z_-1.4,-.6,greyM); plate('lcdf',rr(*grow(c_,2.1)),[rr(*c_)],-3,.35,darkP,.5,4); pane('card',*c_[:4],z_,cardM); pane('mglass',c_[0]-.3,c_[1]-.3,c_[2]+.6,c_[3]+.6,-.8,filt)
    lensM=lens('lensm',(.010,.045,.024),9.)
    for x,y in lamps_: group(lathe('lampl',x,y,[(2.6,-1.2),(2.4,.2),(1.9,.8),(1.2,1.2),(.2,1.3)],lensM,40,80),'led'); recess('lw',x-2.9,y-2.9,5.8,5.8,2.899,-2.5,-.6,darkP)
    for i,(x,y,d) in enumerate(knobs):
        r=d/2; k=r/30; n=48 if d>36 else 36 if False else 48; parts=[]; recess('seat',x-sr[i][2],y-sr[i][2],2*sr[i][2],2*sr[i][2],sr[i][2]-.001,-5,-1.5,greyM)
        lathe('disc',x,y,[(r,-4),(r,3.2),(r-.3,4.0),(r-.9,4.4),(r*.8,4.45),(r*.587,4.45),(r*.567,4.3),(r*.547,3.8),(r*.52,3.5),(r*.27,3.3),(.2,3.2)],capP,160,50)
        for j in range(n):
            a=2*pi*(j+.5)/n; ca,sa=cos(a),sin(a); pt=lambda r_,t_:(x+ca*r_-sa*t_,y+sa*r_+ca*t_); parts.append(plate('rib',[pt(r*.82,-.42*k-.05),pt(r-.65,-.5*k-.06),pt(r-.65,.5*k+.06),pt(r*.82,.42*k+.05)],[],3.9,5.0,capP,.22,2))
        if i==KN: hubparts=parts
if JOB=='knob': TURN=(*knobs[KN][:2],LAY['knobN'][0]/LAY['knobN'][1])
if JOB=='cap':
    cx_,cy_=LAY['cap'][0]+2.7,LAY['cap'][1]+2.7
    if lo: cap('cap',cx_-.6,cy_-.6,15,11.4,3.0,-2,4.2,capP,1.2,.5)
    else:
        cap('cap',cx_,cy_,13.6,10.2,1.8,0,4.6,capM if not te else keyT,.9,.2)
        for j in range(4): box('capg',cx_+3.2+2.2*j,cy_+2.2,.75,5.6,4.0,4.66,black0,.05,.3)
