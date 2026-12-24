"""The small (S), the large (L) and the slim version (Z) of all four players (run by scene.py): one layout (layout.form), four ways
of building it. Ozaki: a thick aluminium panel with cut edges, piano keys, needle meters in polished frames. Vectonic:
dark metal, rubber keys in a bed, fluorescent windows with a bright cut edge. Lohr: a pressed case in thick enamel, flush
keys, a disc. Technix: a sheet of black glass in a thin metal frame; the displays lie behind the glass, keys of metal."""
if LAY.get('ui'):
    # the settings drawer: a panel of the player's own front, with a well and keys like the small ones on it
    oz,ve,lo,te=[MODEL==m for m in ('silver','black84','bauhaus','dat')]
    if lo: panel=satin('enamel',PAINT,.34,.46,Coat_Weight=.7,Coat_Roughness=.13); keyU=satin('plast',PAINT,.40,.42)
    else: panel=face; keyU=btnM
    ws=[(*w,3) for w in LAY.get('well',())]
    plate('top',rr(-40,-40,W+80,H+80,1),[rr(*(grow(w,.8) if lo else w)) for w in ws],-3.2,0,panel,.3,2); box('chassis',-39,-39,W+78,H+78,-60,-34,wellM,.5,1.5)
    for w in ws:
        recess('well',*w,*((-9,-.6,wellM) if not lo else (-3.4,-1.2,panel)))
        if not lo: ring('ch',w[0]+.1,w[1]+.1,w[2]-.2,w[3]-.2,w[4]-.1,.55,-.5,.05,edge)
        else: lips('lipb',[w],.64,3.0,panel,n=7)
    for i,k in enumerate(LAY.get('key',())): cap('btn',k[0]+.2,k[1]+.2,k[2]-.4,k[3]-.4,2,-9,2.2-1.4*i,keyU,.9,.15)
else: exec(compile(open(HERE+'small.py').read(),'small.py','exec'))
