from fontTools.designspaceLib import DesignSpaceDocument,AxisDescriptor,SourceDescriptor
from fontTools import varLib
M={}

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
G={
'0':".###. #...# #...# #...# #...# #...# .###.",'1':"..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.",
'2':".###. #...# ....# ...#. ..#.. .#... #####",'3':"####. ....# ....# .###. ....# ....# ####.",
'4':"...#. ..##. .#.#. #..#. ##### ...#. ...#.",'5':"##### #.... ####. ....# ....# #...# .###.",
'6':".###. #.... #.... ####. #...# #...# .###.",'7':"##### ....# ...#. ..#.. ..#.. ..#.. ..#..",
'8':".###. #...# #...# .###. #...# #...# .###.",'9':".###. #...# #...# .#### ....# ....# .###.",
'B':"####. #...# #...# ####. #...# #...# ####.",'C':".###. #...# #.... #.... #.... #...# .###.",
'G':".#### #.... #.... #..## #...# #...# .###.",'Z':"##### ....# ...#. ..#.. .#... #.... #####",
'Ç':".###. #...# #.... #.... #.... #...# .###. ..#.. .##..",
# G aberto em cima (fechado parecia B: "Golem" lia-se "Bolem"); g com o laço mais alto e a perna comprida ("Ogro" lia-se "Ouro"); E e e sem o traço do euro
'E':"##### #.... #.... ####. #.... #.... #####",'É':"...#. ..#.. ..... ##### #.... #.... ####. #.... #.... #####",'Ê':"..#.. .#.#. ..... ##### #.... #.... ####. #.... #.... #####",
'e':".###. #...# ##### #.... .###.",'é':"...#. ..#.. ..... .###. #...# ##### #.... .###.",'ê':"..#.. .#.#. ..... .###. #...# ##### #.... .###.",
'g':".#### #...# #...# .#### ....# #...# .###.",
}
TOP={'É':9,'Ê':9,'e':4,'é':7,'ê':7,'g':4}   # linha de cima da letra (6 = altura da maiúscula, 0 = linha de base)
for w,(x0,px,ww,y0,py,hh,adv) in {400:(60,90.75,101,-12,90.5,100,586),700:(61,88.5,127,-11,85.5,136,603)}.items():
    names={c:'g%04X'%ord(c) for c in G};order=['.notdef']+list(names.values());gl={'.notdef':TTGlyphPen(None).glyph()};mt={'.notdef':(adv,0)}
    for c,b in G.items():
        p=TTGlyphPen(None);xs=[]
        for r,row in enumerate(b.split()):
            for i,ch in enumerate(row):
                if ch!='#':continue
                x=round(x0+i*px);y=round(y0+(TOP.get(c,6)-r)*py);xs.append(x)
                p.moveTo((x,y));p.lineTo((x,y+hh));p.lineTo((x+ww,y+hh));p.lineTo((x+ww,y));p.closePath()
        gl[names[c]]=p.glyph();mt[names[c]]=(adv,min(xs))
    f=FontBuilder(1000,isTTF=True);f.setupGlyphOrder(order);f.setupCharacterMap({ord(c):n for c,n in names.items()});f.setupGlyf(gl);f.setupHorizontalMetrics(mt)
    f.setupHorizontalHeader(ascent=920,descent=-280);f.setupNameTable({'familyName':'Pixel Legivel','styleName':'Bold' if w==700 else 'Regular'});f.setupOS2(sTypoAscender=920,sTypoDescender=-280,usWinAscent=920,usWinDescent=280,sCapHeight=631,usWeightClass=w);f.setupPost()
    M[w]=f.font

ds=DesignSpaceDocument();a=AxisDescriptor();a.name='Weight';a.tag='wght';a.minimum=a.default=400;a.maximum=700;ds.addAxis(a)
for w in M:
    d=SourceDescriptor();d.font=M[w];d.name=str(w);d.location={'Weight':w};d.familyName='Pixel Legivel';d.styleName=str(w);ds.addSource(d)
v,_,_=varLib.build(ds);v.flavor='woff2';v.save('public/fonts/PixelLegivel.woff2')
