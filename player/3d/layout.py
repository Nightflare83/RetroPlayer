"""Where things are on each deck, in the engine's units: shared by the models (scene.py) and by pack.py.
cas: how far this deck's cassette lies from Vectonic's (the cassette's own pictures are rendered once, in Vectonic's place).
keys: the strips of the front that are also kept with every key pressed. door: the closed door. dark: windows whose light is
drawn by the player and not kept. two: painted, not anodised; what the paint scatters is kept apart from what it mirrors."""
OZ_KEYS=[('eject',34),('rew',42),('stop',42),('play',58),('pause',42),('ff',42),('heart',32)]
DT_KEYS=[('power',16,30),('eject',51,30),('rew',95,38),('ff',138,38),('stop',181,38),('play',224,52),('pause',281,38),('heart',324,34)]
L={
'black84':dict(cas=(0,0),keys=[(228,150,316,44),(16,210,72,26),(230,210,314,26),(380,8,150,24)],door=(15,39,210,156),dark=[(236.5,42.5,305,91)],bulbs=[(72,49.5),(168,49.5)]),
'silver':dict(cas=(11,0),keys=[(18,200,322,40),(254,146,200,32),(380,8,150,24),(472,86,18,32)],door=(18,38,226,156),dark=[(256.5,108.5,197,17)],bulbs=[(82,50),(180,50)],knob=(462,126,76,76),knobN=(5.,4),cap=(410.5,209.5,19,17)),
'bauhaus':dict(cas=(198,-15),keys=[(218,202,200,34),(380,8,150,24),(180,18,16,16)],door=(218,34,200,138),dark=[],bulbs=[],two=1,knob=(450,56,72,72),knobN=(7.5,5),cap=(474,145.5,24,17)),
'dat':dict(cas=(0,0),keys=[(12,171,350,38),(12,218,262,20),(280,217,150,24)],door=None,dark=[(222,2,336,165)],bulbs=[],win=(14,14,206,140),gears=(173,81,28,41),motor=(30,99,26,26)),
}
# the DAT cassette in the Technix: millimetres, 1.2 units each, its corner at x, y
DAT=dict(K=1.2,W=73,H=54,x=117-73*.6,y=20,hubs=[(21.2,25.2),(51.8,25.2)],win=(12.4,19.2,48.2,13.6),lab=(4.6,2.4,63.8,14.8),lid=44.2,zF=-5.,DK=.56)
DAT_RECT=(DAT['x']-3,DAT['y']-3,73*1.2+6,54*1.2+6)
DAT_POST=[[(93,81),(80,97),(90.3,119.7)],[(141,81),(158,94),(143.7,119.7)]]; DAT_CAP=(142.5,103); DAT_DRUM=(117,118,18)
