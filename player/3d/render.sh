#!/bin/bash
# render.sh PYTHON OUTDIR SCALE SPP [only a pattern of names]: every picture the 3D mode needs, one after another
V=$1; R=$2; S=$3; N=$4; pat=${5:-.}; cd "$(dirname "$0")"
go(){ n=$1; shift; [[ $n =~ $pat ]] || return 0; $V -W ignore scene.py out=$R/$n.exr scale=$S spp=$N "$@" >$R/$n.log 2>&1 || { echo "FAILED $n"; tail -3 $R/$n.log; }; }
go A job=A spp=$((N*5/2)); go B job=B spp=$((N*5/2))
go mask job=mask spp=400; go maskB job=mask door=1 spp=400; go irr job=irr scale=.5 spp=$((N*2))
for c in O1 O2 O3 O4; do go sw_$c job=shell cls=$c fl=white; go sb_$c job=shell cls=$c fl=black; go st_$c job=shellT cls=$c spp=24; done
for c in C1 C2 C3; do go sb_$c job=shell cls=$c fl=clear spp=$((N*2)); go st_$c job=shellT cls=$c spp=48; done
go inO job=inside cls=O1; go inC job=inside cls=C2; go pack job=pack; go heads job=heads; go irrcas job=irrcas scale=1
go hub job=hub out=$R/hub#.exr
