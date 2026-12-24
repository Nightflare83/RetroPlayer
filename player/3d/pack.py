"""Turns one deck's renders into its picture pack, which the Mac app loads when that deck's 3D mode is switched on.
    python pack.py RENDERS MODEL OUT.js      (MODEL and RENDERS as for render.sh)
Every picture is one light on one part, in grey: stored as (value / max) ^ (1 / 2.4), so eight bits are enough in the dark.
A painted deck (layout: two) has every picture twice: what its paint scatters (d...) and what it mirrors."""
import sys, os, json, base64, io, glob, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as blur
from exr import load, rgb, grp, gray
from layout import L as LAYOUT, DAT, DAT_RECT, DAT_POST, bayR
R,MODEL,OUT=sys.argv[1].rstrip('/')+'/'+sys.argv[2]+'/',sys.argv[2],sys.argv[3]; LAY=LAYOUT.get(MODEL,{}); W,H=LAY.get('W',560),LAY.get('H',250); FORM='btn' in LAY
pack={'v':2,'img':{}}; size=0; SC=None; LAMPS=(('amb',1.),('L',2.6),('C',2.6),('R',2.6))
def enc(name,a,rect,mx=None,q=94,g=2.4):
    global size
    mx=float(mx or max(np.percentile(a,99.97),1e-5)); im=Image.fromarray(np.uint8(np.clip(np.round(np.clip(a/mx,0,1)**(1/g)*255),0,255))).convert('RGB'); b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6); d=b.getvalue(); size+=len(d)
    pack['img'][name]=[[round(v/SC,4) for v in rect],round(mx,5),'data:image/webp;base64,'+base64.b64encode(d).decode()]; print('%-10s %4dx%-4d max %8.4f %6.1f KB'%(name,im.width,im.height,mx,len(d)/1024))
def px(r): return [round(r[0]*SC),round(r[1]*SC),round((r[0]+r[2])*SC),round((r[1]+r[3])*SC)]
def box(r): r=px(r); return (r[0],r[1],r[2]-r[0],r[3]-r[1])
def cut(a,r): x0,y0,x1,y1=px(r); return a[y0:y1,x0:x1],(x0,y0,x1-x0,y1-y0)
def bloom(a,k): return a+.030*blur(np.minimum(a,8),1.2*k)+.016*blur(np.minimum(a,8),3.5*k)+.005*blur(np.minimum(a,8),9*k)      # the glare of a lens
def sprite(f,name,rect,mxs):
    c=load(R+f+'.exr'); r=box(rect)
    for g,mx in mxs: enc(name+'_'+g,gray(grp(c,g)),r,mx)
    enc(name+'_a',c['Combined.A'],r,1.,g=1)
def shells(ids,lamps,r,pre,cl):
    for n in ids:
        b=load(R+'sb_%s.exr'%n); s={g:gray(grp(b,g)) for g,_ in lamps}
        for g,mx in lamps: enc('%s_%s_%s'%(pre,n,g),s[g],r,mx,q=93)
        if n[0]!='C':
            w=load(R+'sw_%s.exr'%n)
            for g in ('amb','bay'): enc('%s_%s_d%s'%(pre,n,g),np.maximum(gray(grp(w,g))-s[g],0)/.8,r,1.4,q=93)
        enc('%s_%s_t'%(pre,n),blur(gray(rgb(load(R+'st_%s.exr'%n),'Combined')),.35),r,1.,g=1)
        if cl: enc('%s_%s_a'%(pre,n),b['Combined.A'],r,1.,g=1)
def turning(pat,name,rect,lamps):
    fr=sorted(glob.glob(R+pat)); c=[load(f) for f in fr]; h,w=c[0]['Combined.A'].shape; cols=10; rows=-(-len(fr)//cols); r=box(rect); pack['hub']=[len(fr),cols,r[2]/SC]
    for g,mx in lamps:
        sh=np.zeros((rows*h,cols*w),np.float32)
        for i,d in enumerate(c): sh[i//cols*h:(i//cols+1)*h,i%cols*w:(i%cols+1)*w]=gray(grp(d,g))
        enc(name+'_'+g,sh,(r[0],r[1],cols*w,rows*h),mx,q=93)
    enc(name+'_a',c[0]['Combined.A'],r,1.,g=1)
if MODEL=='tapes':
    K=1.72; CX,CY=33.656,63.132; cw,ch=100.4,63.8; hub=(CX+28.8*K,CY+27.6*K); CAS=(CX-3,CY-3,cw*K+6,ch*K+6)
    SC=round(load(R+'inO.exr')['Combined.A'].shape[1]/CAS[2]); r=box(CAS); c=load(R+'irrcas.exr'); [enc('ci_'+g,gray(grp(c,g))/.8,r,1.6,q=95) for g in ('amb','C','bay')]
    shells(('O1','O2','O3','O4','C1','C2','C3'),(('amb',.5),('C',.8),('bay',.5)),r,'s',False)
    for n in ('inO','inC'): c=load(R+n+'.exr'); [enc('%s_%s'%(n,g),gray(grp(c,g)),r,mx,q=93) for g,mx in (('amb',.6),('bay',.12))]
    sprite('pack','pack',(hub[0]-42,hub[1]-43,86,86),(('amb',None),('bay',None))); sprite('heads','heads',(CX+38,CY+(ch-6)*K,96,24),(('amb',1.4),('bay',.4))); sprite('pinch','pinch',(CX+64.2*K-8,CY+57*K,17,26),(('amb',1.4),('bay',.4))); turning('hub[0-9][0-9].exr','hub',(hub[0]-19,hub[1]-20,40,40),(('amb',1.4),('bay',.5)))
elif MODEL[-1]=='U':
    # the settings drawer: the pieces, and the plain panel (small: it is only light)
    fs=['_w','_k'] if LAY.get('two') else ['']; SC=4; r=(0,0,LAY['W']*SC,LAY['H']*SC)
    for pre,f,rc in (('u_','A',r),('p_','P',(0,0,664*SC,170*SC))):
        c=[load(R+f+s+'.exr') for s in fs]
        for g in ('amb','L','C','R'):
            k=gray(grp(c[-1],g)); enc(pre+g,blur(k,2) if pre=='p_' else k,rc,q=95)
            if len(fs)>1: d=np.maximum(gray(grp(c[0],g))-k,0)/.8; enc(pre+'d'+g,blur(d,2) if pre=='p_' else d,rc,q=95)
    if len(fs)==1: enc('u_mask',gray(rgb(load(R+'mask.exr'),'Combined')),r,1.,g=1)
    pack['ui']=dict(well=LAY['well'],key=LAY['key'])
elif MODEL=='dtapes':
    SC=round(load(R+'sb_Dopen.exr')['Combined.A'].shape[1]/DAT_RECT[2]); r=box(DAT_RECT); c=load(R+'dirr.exr'); [enc('di_'+g,gray(grp(c,g))/.8,r,1.6,q=95) for g in ('amb','C','bay')]
    shells(('Dopen','Dshut','Copen','Cshut'),(('amb',.7),('C',.8),('bay',.7)),r,'ds',True); hx,hy=DAT['x']+DAT['hubs'][0][0]*DAT['K'],DAT['y']+DAT['hubs'][0][1]*DAT['K']; RD=lambda q:(hx-q,hy-q,2*q,2*q)
    sprite('dpack','dpack',RD(17),(('amb',None),('bay',None))); turning('dhub[0-9][0-9].exr','dhub',RD(8.5),(('amb',1.4),('bay',1.)))
else:
    TWO=LAY.get('two'); KEYS,DOOR,CAS=LAY['keys'],LAY['door'],LAY['cas']; sfx=['_w','_k'] if TWO else ['']
    def lamps_of(files,lamps):
        # {lamp: grey picture}, and for a painted deck {'d'+lamp: what the paint scatters}
        c=[load(R+f+'.exr') for f in files]; k={g:gray(grp(c[-1],g)) for g in lamps}
        if TWO: k.update({'d'+g:np.maximum(gray(grp(c[0],g))-k[g],0)/.8 for g in lamps if g!='led'})
        return k,c[-1]
    LN=('amb','L','C','R','vfd','led','bay'); A,raw=lamps_of(['A'+s for s in sfx],LN); SC=A['amb'].shape[1]/W; full=(0,0,round(W*SC),round(H*SC)); pack['scale']=SC; mxof=dict(LAMPS)
    if glob.glob(R+'B'+sfx[0]+'.exr'): B,_=lamps_of(['B'+s for s in sfx],LN)
    else:
        # only what the pressed keys and the closed door change was rendered: laid into a copy of the whole front
        B={g:v.copy() for g,v in A.items()}
        for f in sorted(glob.glob(R+('B[0-9]_w.log' if TWO else 'B[0-9].log'))):
            n=os.path.basename(f)[:2]; x,y,w,h=[int(v) for v in [l for l in open(f) if l.startswith('CROP')][0].split()[1:]]; b,_=lamps_of([n+s for s in sfx],LN)
            for g in B: B[g][y:y+h,x:x+w]=b[g]
    yy,xx=np.mgrid[0:full[3],0:full[2]]/SC
    for x,y,w,h in LAY['dark']:
        inv=(xx>x)&(xx<x+w)&(yy>y)&(yy<y+h)
        for s in (A,B): s['vfd'][inv]=0
    vf=A['vfd'].max()>1e-4 and MODEL[:3]!='dat'; bay=A['bay'].max()>1e-4; two=['d'] if TWO else []
    for s in (A,B): s['vfd']=blur(s['vfd'],.3*SC)
    for g,mx in LAMPS: [enc('b_'+p+g,A[p+g],full,mx if not p else {'amb':1.,}.get(g,1.6)) for p in ['']+two]
    if vf: enc('b_vfd',A['vfd'],full)
    if not TWO: enc('b_mask',load(R+'mask.exr')['Combined.G'],full,1.,g=1)
    if bay: a,r=cut(A['bay'],DOOR or LAY['win']); enc('b_bay',a,r,.12 if DOOR else None)
    # the keys: up (A) and pressed (B), their strips stacked into one picture
    def strips(a):
        W_=max(px(k)[2]-px(k)[0] for k in KEYS); out=[]
        for k in KEYS: t,_=cut(a,k); o=np.zeros((t.shape[0],W_),np.float32); o[:,:t.shape[1]]=t; out.append(o)
        return np.vstack(out)
    pack['keys']=[]; y=0
    for k in KEYS: x0,y0,x1,y1=px(k); pack['keys'].append([x0/SC,y0/SC,(x1-x0)/SC,(y1-y0)/SC,y/SC]); y+=y1-y0
    for g in [p+l for p in ['']+two for l in ('amb','L','C','R')]+(['vfd'] if vf else []): t=strips(B[g]); enc('k_'+g,t,(0,0,t.shape[1],t.shape[0]),pack['img']['b_'+g][1])
    for s,n in ((A,'l_up'),(B,'l_dn')): t=strips(bloom(np.minimum(s['led'],9),SC)); enc(n,t,(0,0,t.shape[1],t.shape[0]),9.)
    if DOOR:
        for g in [p+l for p in ['']+two for l in ('amb','L','C','R')]: a,r=cut(B[g],DOOR); enc('d_'+g,a,r,pack['img']['b_'+g][1])
        if bay: a,r=cut(B['bay'],DOOR); enc('d_bay',a,r,.09)
        # (the small players' cassette window never opens: it is closed in every picture)
        if not TWO: m=load(R+('mask.exr' if FORM else 'maskB.exr'))['Combined.G']; a,r=(m,box(DOOR)) if m.shape[1]<full[2] else cut(m,DOOR); enc('d_mask',a,r,1.,g=1)
    # what light falls on a flat print: the face, a meter's card (smooth, so small)
    c=load(R+'irr.exr'); [enc('i_'+g,blur(gray(grp(c,g))/.8,1.),full,mx,q=95) for g,mx in (('amb',1.6),('L',1.6),('C',1.6),('R',1.6))+((('vfd',None),) if vf and MODEL[:6]=='silver' and MODEL!='silverZ' else ())+((('bay',None),) if MODEL=='dat' else ())]
    if 'knob' in LAY:
        n=LAY['knobN'][1]; fr=[lamps_of(['knob%s%02d'%(s,i) for s in sfx],('amb','L','C','R'))[0] for i in range(n)]; r=box(LAY['knob']); pack['knob']=[n,LAY['knobN'][0]]
        for g in fr[0]: enc('n_'+g,np.vstack([f[g] for f in fr]),(r[0],r[1],r[2],r[3]*n),pack['img']['b_'+g][1],q=93)
    for j,k_ in enumerate(LAY.get('knobR',())):
        n=LAY['knobN'][1] if TWO else 4; fr=[lamps_of(['knob%d%s%02d'%(j,s or '_',i) for s in sfx],('amb','L','C','R'))[0] for i in range(n)]; r=box(k_); pack['knob']=[n,LAY['knobN'][0]]
        for g in fr[0]: enc('n%d_'%j+g,np.vstack([f[g] for f in fr]),(r[0],r[1],r[2],r[3]*n),pack['img']['b_'+g][1],q=93)
    if 'cap' in LAY:
        k,c=lamps_of(['cap'+s for s in sfx],('amb','L','C','R')); r=box(LAY['cap']); [enc('c_'+g,k[g],r,pack['img']['b_'+g][1]) for g in k]; enc('c_a',c['Combined.A'],r,1.,g=1)
    if 'armR' in LAY:
        k,c=lamps_of(['arm'+s for s in sfx],('amb','L','C','R')); r=box(LAY['armR']); [enc('arm_'+g,k[g],r,pack['img']['b_'+g][1]) for g in k]; enc('arm_a',c['Combined.A'],r,1.,g=1)
    if MODEL=='datS': c=load(R+'G.exr'); [enc('g_'+g,gray(grp(c,g)),box(LAY['win']),None) for g in ('amb','L','C','R')]
    if MODEL=='dat':
        for part,pre in (('gears','t_'),('motor','m_')):
          fr=[load(f) for f in sorted(glob.glob(R+part+'[0-9][0-9].exr'))]; r=box(LAY[part]); pack[part]=len(fr)
          for g in ('amb','L','C','R','bay'): enc(pre+g,np.vstack([gray(grp(f,g)) for f in fr]),(r[0],r[1],r[2],r[3]*len(fr)),pack['img']['b_'+g][1],q=90)
        c=load(R+'G.exr'); [enc('g_'+g,gray(grp(c,g)),box(LAY['win']),None) for g in ('amb','L','C','R')]
        x,y=DAT_POST[1][2]; sprite('post','post',bayR(x-6,y-6,12,12),LAMPS+(('bay',None),)); sprite('roller','roller',bayR(152,102,16,16),LAMPS+(('bay',None),))
os.makedirs(os.path.dirname(OUT) or '.',exist_ok=True); open(OUT,'w').write('(window.__RETRO_3D=window.__RETRO_3D||{})[%s]='%json.dumps(MODEL)+json.dumps(pack,separators=(',',':'))+';\n'); print('%s: %.2f MB'%(MODEL,size*4/3/1048576))
