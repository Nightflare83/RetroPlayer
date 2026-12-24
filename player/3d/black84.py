"""Vectonic TC-K84 (run by scene.py)."""
# ------------------------------------------------ the deck
if BODY:
    G=.35; TH=3.2
    wells=[(399,12,92,18,3),(498,12,44,18,3)]
    plate('top',rr(0,0,W,32-G,2.0,8),[rr(*w) for w in wells],-TH,0,face,.45,4)
    doorR=(16.6,40.6,206.8,152.8,5.2); vfd=(236,42,306,92,3); tw=(236,156,230,34,3); vw=(482,156,60,34,3)
    plate('mid',rr(0,32+G,W,172-2*G,.6,4),[rr(*doorR),rr(*vfd),rr(*tw),rr(*vw)],-TH,0,face,.4,4)
    fk=[(236+62.2*i,216,57.2,14) for i in range(5)]; fl=[(261.1+62.2*i,211.1,7,2.4) for i in range(4)]
    plate('bot',rr(0,204+G,W,46-G,2.0,8),[rr(20-.7,216-.7,64+1.4,14+1.4,2.6)]+[rr(x-.6,y-.6,w+1.2,h+1.2,2.2) for x,y,w,h in fk]+[rr(x,y,w,h,.7,4) for x,y,w,h in fl],-TH,0,face,.45,4)
    # bright cut edges round the openings that matter, as the decks of 1984 had them
    ring('ch',236.2,42.2,305.6,91.6,2.9,.9,-.75,.05,edge); ring('ch',236.1,156.1,229.8,33.8,2.9,.55,-.5,.04,edge); ring('ch',482.1,156.1,59.8,33.8,2.9,.55,-.5,.04,edge)
    for w in wells: ring('ch',w[0]+.1,w[1]+.1,w[2]-.2,w[3]-.2,2.9,.5,-.45,.04,edge)
    ring('ch',16.7,40.7,206.6,152.6,5.1,.55,-.5,.04,edge)
    box('chassis',1.5,1.5,W-3,H-3,-60,-TH-26,wellM,.5,1.5)
    for y in (32,204): box('rib',2,y-2,W-4,4,-TH-2,-TH-.3,wellM,.1,.2)
    def well(x,y,w,h,r,d): recess('well',x,y,w,h,r,-d,-.6,wellM)
    well(*tw,11); well(*vw,11); [well(*w,9) for w in wells]
    def led(x,y,z): group(box('led',x+.4,y+.3,6.2,1.8,z-3,z,lit,.25,.5),'led')
    t=-2.1 if DOWN else 0
    for n,x,w in (('rew',240,38),('play',282,54),('pause',340,38),('stop',382,38),('ff',424,38)):
        cap(n,x+.4,166.4,w-.8,18.6,2.6,-11,4.4+t,keyM,1.25,.30); led(x+w/2-3.5,159.4,-5)
    for i in (0,1): cap('vol',486.4+27*i,166.4,23.2,18.6,2.6,-11,4.4+t,keyM,1.25,.30)
    cap('eject',20.2,216.2,63.6,13.6,2.4,-9,3.8+t,keyM,1.15,.22)
    for x,y,w,h in fk: cap('fk',x+.1,y+.1,w-.2,h-.2,2.0,-9,2.4+t*.8,fkeyM,1.1,.3)
    for x,y,w,h in fl: led(x,y,-.5)
    recess('ejw',19.3,215.3,65.4,15.4,2.6,-12,-1,wellM)
    for x,w in ((402,20),(424,20),(446,20),(470,18),(501,18),(521,18)):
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
