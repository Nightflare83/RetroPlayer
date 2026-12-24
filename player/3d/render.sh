#!/bin/bash
# render.sh PYTHON OUTDIR SCALE SPP MODEL [only a pattern of names]: every picture one deck needs, one after another.
# MODEL: tapes (the compact cassettes) black84 silver bauhaus dat dtapes (the DAT cassettes); a deck's name with S, L or Z
# behind it is that player's small, large or strip version (silverS ...), with U the pieces of its settings drawer. Then pack.py.
V=$1; R=$2/$5; S=$3; N=$4; MD=$5; pat=${6:-.}; B=$((N*5/2)); mkdir -p $R; cd "$(dirname "$0")"
go(){ n=$1; shift; [[ $n =~ $pat ]] || return 0; $V -W ignore scene.py out=$R/$n.exr scale=$S spp=$N "$@" >$R/$n.log 2>&1 || { echo "FAILED $n"; tail -3 $R/$n.log; }; }
deck(){ go irr job=irr scale=.5 spp=$((N*2)) model=$MD; }
case $MD in
*[SLZ]) F=${MD: -1}; M="model=${MD%?} form=$F"; go irr $M job=irr scale=.5 spp=$((N*2)); ks=0; cp=; case $MD in silverS|bauhausS|silverZ|bauhausZ) ks=1;; silverL|bauhausL) ks=2;; esac; case $MD in silverL) cp=cap;; bauhausL) cp=arm;; esac; [ $MD = datS ] && go G $M job=G spp=$N
  if [ ${MD%?} = bauhaus ]; then ps="w k"; else ps="-"; go mask $M job=mask spp=300; fi
  for p in $ps; do e=; [ $p = - ] || { e=_$p; }; X="$M"; [ $p = - ] || X="$M paint=$p"; go A$e $X job=A spp=$B; go B$e $X job=B spp=$B; [ -n "$cp" ] && go $cp$e $X job=$cp spp=$B
    for ((i=0;i<ks;i++)); do go knob$i$e $X job=knob which=$i frames=0-$([ -n "$e" ] && echo 5 || echo 4) out=$R/knob${i}_${e#_}#.exr spp=$B; done; done;;
*U) ps=-; [ $MD = bauhausU ] && ps='w k'; for p in $ps; do e=; X=model=${MD%?}; [ $p = - ] || { e=_$p; X="$X paint=$p"; }; go A$e $X form=U job=A spp=$((N*4)); go P$e $X form=P job=A scale=.25 spp=$((N*24)); done; [ $MD = bauhausU ] || go mask model=${MD%?} form=U job=mask spp=300;;
black84) deck; go A job=A spp=$B; go B job=B spp=$B; go mask job=mask spp=400; go maskB job=mask door=1 spp=400;;
silver) deck; M=model=silver; go cap $M job=cap spp=$B; go mask $M job=mask spp=300; go maskB $M job=mask door=1 crop=18,38,226,156 spp=400
  go knob job=knob $M frames=0-5 out=$R/knob#.exr spp=$B; go A $M job=A spp=$B; go B0 $M job=B crop=18,38,322,202 spp=$B; go B1 $M job=B crop=254,146,200,32 spp=$B; go B2 $M job=B crop=394,8,150,24 spp=$B;;
bauhaus) deck; for p in w k; do M="model=bauhaus paint=$p"; go cap_$p $M job=cap spp=$B; go knob_$p $M job=knob frames=0-5 out=$R/knob_$p#.exr spp=$B; go A_$p $M job=A spp=$B; go B0_$p $M job=B crop=218,34,200,205 spp=$B; go B1_$p $M job=B crop=380,8,150,24 spp=$B; done;;
dat) deck; M=model=dat; go mask $M job=mask spp=300; go G $M job=G spp=$N; go post $M job=post spp=$B; go roller $M job=roller spp=$B; go gears $M job=gears out=$R/gears#.exr spp=$B; go motor $M job=motor out=$R/motor#.exr spp=$B; go A $M job=A spp=$B; go B0 $M job=B crop=12,179,314,65 spp=$B; go B1 $M job=B crop=268,218,150,25 spp=$B;;
dtapes) M=model=dat; for l in open shut; do for p in white black; do go s${p:0:1}_D$l $M job=dshell cls=D fl=$p lid=$l spp=$B; done; go sb_C$l $M job=dshell cls=DC lid=$l spp=$B; go st_D$l $M job=dshellT cls=D lid=$l spp=24; go st_C$l $M job=dshellT cls=DC lid=$l spp=48; done
  go dirr $M job=dirr scale=1; go dpack $M job=dpack; go dhub $M job=dhub out=$R/dhub#.exr;;
tapes)
  for c in O1 O2 O3 O4; do go sw_$c job=shell cls=$c fl=white; go sb_$c job=shell cls=$c fl=black; go st_$c job=shellT cls=$c spp=24; done
  for c in C1 C2 C3; do go sb_$c job=shell cls=$c fl=clear spp=$((N*2)); go st_$c job=shellT cls=$c spp=48; done
  go inO job=inside cls=O1; go inC job=inside cls=C2; go pack job=pack; go heads job=heads; go pinch job=pinch; go irrcas job=irrcas scale=1; go hub job=hub out=$R/hub#.exr;;
esac
