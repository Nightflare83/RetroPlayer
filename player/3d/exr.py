"""Reads a multilayer render and cleans each light's own picture with OpenImageDenoise."""
import numpy as np, OpenEXR
from pyoidn.denoise import denoise as _dn
def load(path):
    out={}
    for p in OpenEXR.File(path,separate_channels=True).parts:
        for k,v in p.channels.items(): out[k.split('.',1)[1]]=np.asarray(v.pixels,np.float32)
    return out
def rgb(ch,name): return np.stack([ch[name+'.'+c] for c in ('RGB' if name+'.R' in ch else 'XYZ')],-1)
def grp(ch,g,clean=True):
    a=rgb(ch,'Combined_'+g)
    if clean and a.max()>0:      # (a lamp that isn't in the scene stays black: the denoiser would make up a trace of light)
        try: a=_dn(np.ascontiguousarray(a),albedo=np.ascontiguousarray(rgb(ch,'Denoising Albedo')),normal=np.ascontiguousarray(rgb(ch,'Denoising Normal')),hdr=True)
        except TypeError: a=_dn(np.ascontiguousarray(a),hdr=True)
    return a
def gray(a): return a@np.array([.2126,.7152,.0722],np.float32)
