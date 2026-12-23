"""Turns the renders into deck3d.js, the picture pack the Mac app loads when the 3D mode is switched on.
    python pack.py RENDERS OUT.js
Every picture is one light on one part, in grey: stored as (value / max) ^ (1 / 2.4), so eight bits are enough in the dark."""
import sys, json, base64, io, numpy as np
from PIL import Image
from exr import load, rgb, grp, gray
R,OUT=sys.argv[1].rstrip('/')+'/',sys.argv[2]; SC=None; U_W,U_H=560,250
K=1.72; CX,CY=33.656,63.132; cw,ch=100.4,63.8; hub=(CX+28.8*K,CY+27.6*K)
CAS=(CX-3,CY-3,cw*K+6,ch*K+6); PACK=(hub[0]-42,hub[1]-43,86,86); HUB=(hub[0]-19,hub[1]-20,40,40); HEADS=(CX+38,CY+(ch-6)*K,96,24); DOOR=(15,39,210,156)
KEYS=[(228,150,316,44),(16,210,72,26),(230,210,314,26),(380,8,150,24)]       # transport and volume, eject, functions, the small buttons
pack={'v':1,'img':{}}; size=0
def enc(name,a,rect,mx=None,q=94,lossless=False,g=2.4,bits=0):
    global size
    mx=float(mx or max(np.percentile(a,99.97),1e-5)); t=np.clip(a/mx,0,1)**(1/g)*255
    im=Image.fromarray(np.uint8(np.clip(np.round(t),0,255))).convert('RGB'); b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6,lossless=lossless); d=b.getvalue(); size+=len(d)
    pack['img'][name]=[[round(v/SC,4) for v in rect],round(mx,5),'data:image/webp;base64,'+base64.b64encode(d).decode()]; print('%-9s %4dx%-4d max %8.4f %6.1f KB'%(name,im.width,im.height,mx,len(d)/1024))
def px(r): return [round(r[0]*SC),round(r[1]*SC),round((r[0]+r[2])*SC),round((r[1]+r[3])*SC)]
def cut(a,r): x0,y0,x1,y1=px(r); return a[y0:y1,x0:x1],(x0,y0,x1-x0,y1-y0)
def blur(a,s):
    from scipy.ndimage import gaussian_filter; return gaussian_filter(a,s)
def bloom(a,k): return a+.030*blur(np.minimum(a,8),1.2*k)+.016*blur(np.minimum(a,8),3.5*k)+.005*blur(np.minimum(a,8),9*k)      # the glare of a lens
A=load(R+'A.exr'); B=load(R+'B.exr'); SC=A['Combined.A'].shape[1]/U_W; full=(0,0,round(U_W*SC),round(U_H*SC)); pack['scale']=SC
G={}
for s,c in (('A',A),('B',B)):
    for g in ('amb','L','C','R','vfd','led','bay'): G[s+g]=gray(grp(c,g))
yy,xx=np.mgrid[0:full[3],0:full[2]]/SC; inv=(xx>236.5)&(xx<541.5)&(yy>42.5)&(yy<133.5)
for s in 'AB': G[s+'vfd'][inv]=0; G[s+'vfd']=blur(G[s+'vfd'],.3*SC)
for g,mx in (('amb',1.),('L',2.6),('C',2.6),('R',2.6),('vfd',None)): enc('b_'+g,G['A'+g],full,mx)
enc('b_mask',load(R+'mask.exr')['Combined.G'],full,1.,g=1,q=94)
a,r=cut(G['Abay'],DOOR); enc('b_bay',a,r,.12)
# the keys: up (A) and pressed (B), four strips stacked into one picture
def strips(a,feather=False):
    W_=max(px(k)[2]-px(k)[0] for k in KEYS); out=[]
    for k in KEYS:
        t,_=cut(a,k); o=np.zeros((t.shape[0],W_),np.float32); o[:,:t.shape[1]]=t; out.append(o)
    return np.vstack(out)
pack['keys']=[]; y=0
for k in KEYS: x0,y0,x1,y1=px(k); pack['keys'].append([x0/SC,y0/SC,(x1-x0)/SC,(y1-y0)/SC,y/SC]); y+=y1-y0
for g,mx in (('amb',1.),('L',2.6),('C',2.6),('R',2.6),('vfd',pack['img']['b_vfd'][1])): t=strips(G['B'+g]); enc('k_'+g,t,(0,0,t.shape[1],t.shape[0]),mx)
for s,n in (('A','l_up'),('B','l_dn')): t=strips(bloom(np.minimum(G[s+'led'],9),SC)); enc(n,t,(0,0,t.shape[1],t.shape[0]),9.)
# the closed door, and its outline
for g,mx in (('amb',1.),('L',2.6),('C',2.6),('R',2.6),('bay',.09)): a,r=cut(G['B'+g],DOOR); enc('d_'+g,a,r,mx)
a,r=cut(load(R+'maskB.exr')['Combined.G'],DOOR); enc('d_mask',a,r,1.,g=1,q=94)
# what light falls on a flat print, on the face and on a cassette's label (smooth, so small)
c=load(R+'irr.exr'); [enc('i_'+g,blur(gray(grp(c,g))/.8,1.),full,1.6,q=95) for g in ('amb','L','C','R')]
c=load(R+'irrcas.exr'); r=px(CAS); r=(r[0],r[1],r[2]-r[0],r[3]-r[1]); [enc('ci_'+g,gray(grp(c,g))/.8,r,1.6,q=95) for g in ('amb','C','bay')]
for n in ('O1','O2','O3','O4','C1','C2','C3'):
    try: b=load(R+'sb_%s.exr'%n)
    except Exception: continue
    s={g:gray(grp(b,g)) for g in ('amb','C','bay')}
    for g,mx in (('amb',.5),('C',.8),('bay',.5)): enc('s_%s_%s'%(n,g),s[g],r,mx,q=93)
    if n[0]=='O':
        w=load(R+'sw_%s.exr'%n)
        for g in ('amb','bay'): enc('s_%s_d%s'%(n,g),np.maximum(gray(grp(w,g))-s[g],0)/.8,r,1.4,q=93)
    t=load(R+'st_%s.exr'%n); enc('s_%s_t'%n,blur(gray(rgb(t,'Combined')),.35),r,1.,g=1,q=94)
for n in ('inO','inC'): c=load(R+n+'.exr'); [enc('%s_%s'%(n,g),gray(grp(c,g)),r,mx,q=93) for g,mx in (('amb',.6),('bay',.12))]
def sprite(n,rect,mxs,a_='mask'):
    c=load(R+n+'.exr'); r=px(rect); r=(r[0],r[1],r[2]-r[0],r[3]-r[1])
    for g,mx in mxs: enc(n+'_'+g,gray(grp(c,g)),r,mx,q=94)
    enc(n+'_a',c['Combined.A'],r,1.,g=1,q=94)
sprite('pack',PACK,(('amb',None),('bay',None))); sprite('heads',HEADS,(('amb',1.4),('bay',.4)))
import glob
fr=sorted(glob.glob(R+'hub[0-9][0-9].exr')); n=len(fr)
if n:
    c=[load(f) for f in fr]; h,w=c[0]['Combined.A'].shape; cols=10; rows=-(-n//cols); r=px(HUB); pack['hub']=[n,cols,(r[2]-r[0])/SC]
    for g,mx in (('amb',1.4),('bay',.5)):
        sh=np.zeros((rows*h,cols*w),np.float32)
        for i,d in enumerate(c): sh[i//cols*h:(i//cols+1)*h,i%cols*w:(i%cols+1)*w]=gray(grp(d,g))
        enc('hub_'+g,sh,(r[0],r[1],cols*w,rows*h),mx,q=93)
    enc('hub_a',c[0]['Combined.A'],(r[0],r[1],r[2]-r[0],r[3]-r[1]),1.,g=1)
open(OUT,'w').write('window.__RETRO_3D='+json.dumps(pack,separators=(',',':'))+';\n'); print('total %.2f MB'%(size*4/3/1048576))
