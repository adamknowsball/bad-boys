"""Three more motorbikes from one set of parts: the green Kawasaki KLX 125, an orange KTM 125 and a Kawasaki KX 250.
Usage: python3 tools/blender/moto.py kawa|ktm|kx [render]   (run veh_tex.py first: it draws the tyre treads in /tmp/mt/)
Same node names as beta.py, so the game rides them with the same code. The liveries are plain lettering, no logos."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__));from bl import *
from PIL import Image,ImageDraw,ImageFont
import glob
ID=sys.argv[1];T='/tmp/mt/';reset()
CF=dict(
 kawa=dict(a=.675,b=.625,Rf=.296,Rr=.280,wf=(.100,.080),wr=(.122,.092),sx=.93,dz=-.015,four=1,mx=0,col=(88,196,24),col2=(20,21,23),col3=(240,240,240),fr=(.045,.045,.05),frm=.1,big='KLX',small='125',fork=(.05,.05,.055),rim='bk',seat=(.07,.07,.075),muf=(.12,.12,.13),fl=.60,rake=26,bar=.075),
 ktm=dict(a=.755,b=.715,Rf=.347,Rr=.335,wf=(.085,.078),wr=(.115,.095),sx=1.0,dz=.045,four=0,mx=1,col=(255,102,0),col2=(24,25,28),col3=(244,244,244),fr=(1,.40,.0),frm=.1,big='KTM',small='125',fork=(.05,.05,.055),rim='bk',seat=(.06,.06,.065),muf=(.62,.62,.64),fl=.585,rake=26.5,bar=.085),
 kx=dict(a=.755,b=.725,Rf=.347,Rr=.338,wf=(.085,.078),wr=(.122,.096),sx=1.0,dz=.05,four=1,mx=1,col=(76,190,12),col2=(18,19,21),col3=(246,246,246),fr=(.70,.71,.73),frm=1,big='KX',small='250',fork=(.05,.05,.055),rim='green',seat=(.05,.05,.055),muf=(.70,.70,.72),fl=.585,rake=27,bar=.085))[ID]
C1,C2,C3=CF['col'],CF['col2'],CF['col3'];SX,DZ=CF['sx'],CF['dz'];n01=lambda c:tuple(q/255 for q in c)
# --- livery, planar: x -1..1, z .4..1.3
W,H=2048,922;FS=sorted(f for f in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'BoldOblique' in f) or sorted(glob.glob('/usr/share/fonts/**/*Bold*.ttf',recursive=True))
def sheet(name,mir):
  im=Image.new('RGB',(W,H),C1);d=ImageDraw.Draw(im);px=lambda x,z:((x+1)/2*W,(1.3-z)/.9*H);poly=lambda c,*P:d.polygon([px(*p) for p in P],fill=c)
  poly(C2,(-.95,.60),(-.95,.835),(-.60,.80),(-.34,.77),(-.20,.80),(-.20,.60));poly(C3,(-.72,.905),(-.42,.885),(-.30,.835),(-.46,.80),(-.66,.835));poly(C2,(-.70,.835),(-.46,.80),(-.44,.79),(-.70,.82))
  poly(C2,(-.32,.80),(.02,.82),(.10,.70),(.30,.60),(-.1,.55));poly(C3,(.02,.835),(.09,.835),(.20,.70),(.15,.68));poly(C2,(.11,.835),(.135,.835),(.24,.70),(.215,.695))
  poly(C2,(.30,.96),(.42,.94),(.42,.80),(.36,.80));poly(C3,(-.30,.905),(.02,.925),(.02,.918),(-.30,.898))
  def text(s,x,z,sz,col,ang,out=None):
    f=ImageFont.truetype(FS[0],sz);b=f.getbbox(s,stroke_width=7);t=Image.new('RGBA',(b[2]+24,b[3]+24));ImageDraw.Draw(t).text((10,6),s,font=f,fill=col,stroke_width=6 if out else 0,stroke_fill=out);t=t.rotate(ang,expand=True,resample=3)
    if mir:t=t.transpose(Image.FLIP_LEFT_RIGHT)
    q=px(x,z);im.paste(t,(int(q[0]-t.width/2),int(q[1]-t.height/2)),t)
  text(CF['big'],.17,.865,104,C3,4,C2);text(CF['small'],-.55,.868,54,C2,-6);im.save(T+name)
sheet(ID+'_R.png',False);sheet(ID+'_L.png',True)
g=Image.new('RGB',(512,512),C1);q=ImageDraw.Draw(g)
if CF['mx']:q.polygon([(40,60),(472,60),(400,420),(112,420)],fill=C3);q.text((256,235),{'ktm':'12','kx':'25'}[ID],font=ImageFont.truetype(FS[0],210),fill=C2,anchor='mm')
else:q.polygon([(60,30),(452,30),(410,150),(102,150)],fill=C2);q.text((256,92),'KLX',font=ImageFont.truetype(FS[0],76),fill=C1,anchor='mm')
g.save(T+ID+'_plate.png')
pl=mat('blue',n01(C1),0,.30,.35);liv=mat('livery',(1,1,1),0,.3,.5,tex=T+ID+'_R.png');livL=mat('liveryL',(1,1,1),0,.3,.5,tex=T+ID+'_L.png');fpl=mat('fplate',(1,1,1),0,.32,.5,tex=T+ID+'_plate.png')
frm=mat('redframe' if ID=='ktm' else 'frame',CF['fr'],CF['frm'],.36,.3);seat=mat('seatblack',CF['seat'],0,.78);wht=mat('white',n01(C3),0,.35)
bk=mat('black',(.05,.05,.055),0,.5);bkm=mat('blackmetal',(.08,.08,.085),.75,.38);eng=mat('engine',(.17,.17,.18) if ID!='kx' else (.42,.42,.43),.8,.42);al=mat('alloy',(.74,.74,.76),1,.3);steel=mat('steel',(.55,.55,.56),1,.28);gold=mat('chain',(.55,.48,.32),1,.35)
exh=mat('exhaust',(.40,.38,.36),1,.33);exh2=mat('exhaustheat',(.52,.40,.30),1,.3);mufr=mat('muffler',CF['muf'],.85,.3,.2);rub=mat('tyre',(.05,.05,.052),0,.84,nrm=T+('knob.png' if CF['mx'] else 'road.png'),ns=1.3 if CF['mx'] else .8);rb=mat('rubber',(.055,.055,.058),0,.78)
rim=mat('rimcol',n01(C1),.5,.35) if CF['rim']=='green' else bkm;lens=mat('headlight',(.95,.95,1),0,.06,emit=(1,.97,.9),es=1);amb=mat('amber',(1,.42,.05),0,.25);tl=mat('tail',(.6,.02,.02),0,.25,emit=(1,.04,.02),es=.6)
bt=lambda p:V((p[0]*SX,p[1],p[2]+DZ))
class Body(Part):
  """the chassis was drawn at one size; longer or taller bikes move every point of it"""
  def add(s,m,v,f,uv=None,smooth=40,mirror=False):Part.add(s,m,[bt(V(p)) for p in v],f,uv,smooth,mirror)
FA=V((CF['a'],0,CF['Rf']));RA=V((-CF['b'],0,CF['Rr']));PV=bt((-.155,0,.395))
root=empty('beta');body=empty('body',(0,0,0),root)
rake=math.radians(CF['rake']);up=V((-math.sin(rake),0,math.cos(rake)));fo=V((math.cos(rake),0,math.sin(rake)));off=.045;axL=FA-fo*off;tcl=axL+up*CF['fl'];tch=tcl+up*.20
steer=empty('steer',tuple(tcl),body);fl=empty('forkLower',tuple(FA),steer);wf=empty('wheelF',tuple(FA),fl);sw=empty('swingR',tuple(PV),body);wr=empty('wheelR',tuple(RA),sw)
B=Body(body);S=Part(steer);F=Part(fl);X=Part(wf);C=Part(sw);Y=Part(wr);uvp=lambda v:((v.x+1)/2,1-(1.3-v.z)/.9)
inv=lambda p:V((p.x/SX,p.y,p.z-DZ))   # world point of the steering head, in chassis coordinates
def wheel(P,c,R,w,h,rear):
  c=V(c);tyre(P,rub,c,R,w,h,n=80,reps=18 if CF['mx'] else 16,sq=.8);r=R-h
  lathe(P,rim,[(r-.004,-w*.36),(r+.006,-w*.38),(r+.004,-w*.33),(r-.012,-w*.27),(r-.022,-w*.10),(r-.024,0),(r-.022,w*.10),(r-.012,w*.27),(r+.004,w*.33),(r+.006,w*.38),(r-.004,w*.36),(r-.018,w*.26),(r-.030,0),(r-.018,-w*.26)],c,n=72,closed=True)
  hw=.050 if rear else .042;lathe(P,al,[(0,-hw),(.020,-hw),(.040,-hw+.004),(.040,-hw+.010),(.024,-hw+.018),(.020,0),(.024,hw-.018),(.040,hw-.010),(.040,hw-.004),(.020,hw),(0,hw)],c,n=32)
  for i in range(36):
    a=2*math.pi*i/36;s=1 if i%2 else -1;b=a+.62*(1 if (i//2)%2 else -1)
    cyl(P,steel,c+V((math.cos(b)*.037,s*(hw-.007),math.sin(b)*.037)),c+V((math.cos(a)*(r-.020),s*.004,math.sin(a)*(r-.020))),.0019,n=5,cap=False)
  disc(P,steel,c+V((0,-hw-.012,0)),.078 if rear else .098,.105 if rear else .128,.004,wave=.0035)
  for i in range(6):
    a=i*math.pi/3;tube(P,bkm,[c+V((math.cos(a)*.030,-hw-.006,math.sin(a)*.030)),c+V((math.cos(a+.22)*.06,-hw-.011,math.sin(a+.22)*.06)),c+V((math.cos(a+.3)*(.083 if rear else .103),-hw-.012,math.sin(a+.3)*(.083 if rear else .103)))],[.007,.005,.0055],6,3)
wheel(X,FA,CF['Rf'],*CF['wf'],0);wheel(Y,RA,CF['Rr'],*CF['wr'],1)
sp=RA+V((0,.066,0));n=48;v=[];f=[]
for i in range(n*2):
  a=math.pi*i/n;ro=.105 if i%2 else .097
  for r,y in((.076,-.003),(ro,-.003),(ro,.003),(.076,.003)):v.append(sp+V((math.cos(a)*r,y,math.sin(a)*r)))
for i in range(n*2):
  j=(i+1)%(n*2)
  for q in range(4):f.append((i*4+q,i*4+(q+1)%4,j*4+(q+1)%4,j*4+q))
Y.add(al if ID!='ktm' else frm,v,f)
for i in range(6):a=i*math.pi/3;cyl(Y,al,sp+V((math.cos(a)*.02,0,math.sin(a)*.02)),sp+V((math.cos(a)*.083,0,math.sin(a)*.083)),.007,n=8)
# --- upside-down fork
for s in(1,-1):
  P=lambda t,ff=0:axL+up*t+fo*(.028+ff)+V((0,s*.098,0));q=CF['fl']-.60
  cyl(S,bkm if ID!='kx' else al,P(.34+q),P(.865+q),.0265,n=24);cyl(S,al,P(.862+q),P(.874+q),.024,n=24)
  cyl(F,steel,P(.10),P(.50),.0205,n=20);cyl(F,al,P(-.015),P(.085),.027,n=20);box(F,al,FA+V((-.006,s*.098,.004)),(.066,.040,.060),(0,-rake,0),.010);G=[]
  for t,wd in((.055,.030),(.14,.036),(.25,.040),(.34,.043),(.405,.030)):c=P(t);G.append([c+fo*(-.012)+V((0,s*.034,0)),c+fo*.022+V((0,s*.036,0)),c+fo*(.030+wd*.25)+V((0,s*.014,0)),c+fo*(.032+wd*.2)+V((0,-s*.018,0))])
  patch(F,bk if ID!='kx' else wht,G if s>0 else [r[::-1] for r in G],4,4,.0035)
cyl(F,al,FA+V((0,-.125,0)),FA+V((0,.125,0)),.0105,n=16);cyl(F,steel,FA+V((0,-.130,0)),FA+V((0,-.121,0)),.016,n=6)
box(F,bkm,FA+V((-.105,-.072,.085)),(.050,.040,.095),(0,-.9,0),.010)
for c,h in((tcl,.036),(tch,.030)):box(S,al if h<.033 or ID!='kawa' else bkm,c+fo*.018,(.062,.255,h),(0,-rake,0),.009)
cyl(S,steel,tcl-up*.02,tch+up*.02,.017);cyl(S,al,tch+up*.012,tch+up*.026,.019,n=6)
hb=tch+up*CF['bar']+fo*.012
for s in(1,-1):box(S,al,tch+up*.045+fo*.012+V((0,s*.045,0)),(.036,.028,.066),(0,-rake,0),.006)
tube(S,bkm,[hb+V((-.085,-.385,.062)),hb+V((-.055,-.235,.062)),hb+V((-.008,-.10,.010)),hb,hb+V((-.008,.10,.010)),hb+V((-.055,.235,.062)),hb+V((-.085,.385,.062))],.0135,14,8)
cyl(S,pl if CF['mx'] else bk,hb+V((-.030,-.075,.038)),hb+V((-.030,.075,.038)),.022,n=18)
for s in(1,-1):
  g0=hb+V((-.0595,s*.262,.0622));g1=hb+V((-.085,s*.390,.062));d=(g1-g0).normalized()
  lathe(S,rb,[(0,0),(.026,0),(.026,.004),(.0175,.007)]+[(.0163+.0014*(i%2),.010+.0045*i) for i in range(25)]+[(.0185,.124),(.0185,.131),(0,.131)],g0,d,20)
  tube(S,al,[hb+V((-.022,s*.225,.060)),hb+V((.005,s*.255,.058)),hb+V((-.005,s*.33,.052)),hb+V((-.022,s*.395,.050))],[.0065,.006,.005,.0065],8,5);box(S,bkm,hb+V((-.034,s*.222,.062)),(.044,.030,.034),(0,0,-s*.2),.007)
  tube(S,bk,[hb+V((-.015,s*.22,.055)),hb+V((.09,s*.18,.095)),hb+V((.135,s*.05,.02)),tcl+fo*.05+V((0,s*.03,.02))],.0042,8,8)
  if CF['mx']:   # hand guards
    patch(S,pl,[[hb+V((x,s*y,z)) for x,z in((.030,.115),(.050,.075),(.038,.030))][::s] for y in(.215,.27,.34,.40)],5,5,.004)
  else:
    tube(S,bk,[tcl+fo*.075+up*.09+V((0,s*.08,0)),tcl+fo*.085+up*.09+V((0,s*.125,0))],.006,8,2);box(S,amb,tcl+fo*.087+up*.09+V((0,s*.150,0)),(.030,.056,.026),(0,0,0),.010)
if not CF['mx']:box(S,bk,tch+up*.09+fo*.055,(.022,.12,.065),(0,-.55,0),.012);box(S,mat('screen',(.03,.05,.04),0,.08),tch+up*.092+fo*.043,(.004,.095,.044),(0,-.55,0),.002)
# --- headlight mask, or a number plate on the motocross bikes
O=tcl+fo*.085+up*.06;fr=lambda y,t,f:O+up*t+fo*f+V((0,y,0));uvh=lambda v:(.5+v.y/.25,((v-O).dot(up)+.08)/.33);G=[]
for t,w,f in(((-.03,.088,.018),(.04,.104,.026),(.12,.104,.022),(.20,.092,.006),(.245,.070,-.018)) if CF['mx'] else ((-.085,.050,.024),(-.045,.098,.050),(.02,.122,.062),(.085,.112,.052),(.145,.085,.026),(.205,.050,-.016))):G.append([fr(w*k,t,f-(.030 if CF['mx'] else .062)*abs(k)**2.2) for k in(-1,-.6,0,.6,1)])
patch(S,fpl,[r[::-1] for r in G],6,6,.004,uvh)
if not CF['mx']:
  G=[]
  for t,w,f in((-.050,.052,.052),(-.02,.086,.068),(.035,.092,.074),(.080,.070,.064)):G.append([fr(w*k,t,f-.022*abs(k)**2) for k in(1,.5,0,-.5,-1)])
  patch(S,lens,G,6,6,.012)
f0=tcl-up*(.035 if not CF['mx'] else .05)+fo*.055;G=[]
for x,w,z,dr in((-.115,.055,-.040,.018),(-.02,.080,.004,.026),(.10,.092,.016,.030),(.23,.076,.006,.024),(.36,.050,-.020,.014),(.43,.018,-.034,.004)):G.append([f0+V((x,w*k,z-dr*abs(k)**1.7+.012*(1-abs(k)))) for k in(-1,-.55,0,.55,1)])
patch(S,pl,[r[::-1] for r in G],6,6,.004)
# --- frame
hs=inv(tcl+up*.10);cyl(B,frm,inv(tcl+up*.022),inv(tch-up*.018),.034,n=24);hx=hs.x
for s in(1,-1):
  tube(B,frm,[hs+V((-.01,s*.02,.02)),(hx*.45,s*.078,.80),(.02,s*.105,.735),(-.10,s*.108,.66),(-.165,s*.100,.54),(-.165,s*.092,.40),(-.13,s*.088,.30)],[.020,.021,.022,.023,.024,.024,.020],12,6,sq=(.85,1.7 if ID=='kx' else 1.2))
  tube(B,frm,[hs+V((.0,s*.012,-.06)),(.235,s*.045,.62),(.205,s*.070,.43),(.13,s*.078,.285),(-.02,s*.080,.262),(-.13,s*.085,.29)],.0155,12,6)
  tube(B,bkm if ID!='kx' else al,[(-.10,s*.085,.70),(-.33,s*.080,.80),(-.60,s*.060,.88)],.010,8,4);tube(B,bkm if ID!='kx' else al,[(-.165,s*.09,.50),(-.33,s*.09,.66),(-.52,s*.07,.845)],.009,8,4)
  cyl(B,al,(-.165,s*.10,.345),(-.165,s*.125,.340),.012);box(B,al,(-.168,s*.168,.340),(.040,.085,.016),(0,0,0),.004)
  for i in range(5):box(B,steel,(-.168,s*(.137+.016*i),.351),(.038,.003,.008),(0,0,0),0)
# --- engine
plate(B,eng,[(.155,.345),(.165,.42),(.125,.50),(.03,.515),(-.07,.50),(-.145,.455),(-.155,.36),(-.11,.295),(.02,.280),(.115,.295)],-.088,.088,.014)
for s,(cx,cz,r) in((-1,(-.045,.405,.098)),(1,(.075,.385,.080)),(-1,(.092,.375,.052)),(1,(-.075,.405,.055))):
  c=V((cx,s*.086,cz));lathe(B,bkm if ID!='kx' else eng,[(r+.012,0),(r+.012,.010),(r,.018),(r-.004,.030),(r*.72,.034),(r*.68,.030),(r*.3,.031),(0,.033)],c,(0,s,0),40)
  for i in range(8):a=i*math.pi/4+.2;q=c+V((math.cos(a)*(r+.004),s*.012,math.sin(a)*(r+.004)));cyl(B,steel,q,q+V((0,s*.008,0)),.0042,n=6)
tilt=.16 if CF['four'] else .35;cu=V((math.sin(tilt),0,math.cos(tilt)));cb=V((.055,0,.50));ro=(0,tilt,0)
if CF['four']:   # finned barrel, tall head with a cam cover: a four-stroke
  for i in range(8):box(B,eng,cb+cu*(.010+.0135*i),(.132,.130,.0062),ro,.002)
  box(B,eng,cb+cu*.055,(.100,.100,.12),ro,.012);box(B,al,cb+cu*.140,(.140,.130,.050),ro,.012);box(B,bkm if ID=='kawa' else mat('cover',(.62,.12,.10),.6,.35),cb+cu*.186,(.128,.140,.046),ro,.016)
  for s in(1,-1):lathe(B,al,[(.034,0),(.034,.006),(.026,.011),(0,.012)],cb+cu*.165+V((0,s*.066,0)),(0,s,0),24)
  for i in range(4):cyl(B,steel,cb+cu*.205+V((.045 if i%2 else -.045,.05 if i//2 else -.05,0)),cb+cu*.215+V((.045 if i%2 else -.045,.05 if i//2 else -.05,0)),.006,n=6)
else:
  for i in range(9):box(B,eng,cb+cu*(.012+.0145*i),(.128-.002*i,.128,.0062),ro,.002)
  box(B,eng,cb+cu*.07,(.098,.098,.14),ro,.012);box(B,al,cb+cu*.152,(.115,.115,.030),ro,.010);cyl(B,bk,cb+cu*.165,cb+cu*.235,.011)
tube(B,bk,[cb+cu*.21,cb+cu*.25+V((-.05,.03,0)),V((.05,.03,.77))],.004,6,5)
cyl(B,al,(-.02,0,.575),(-.095,0,.60),.030);box(B,al,(-.075,0,.565),(.055,.055,.075),(0,.2,0),.010);cyl(B,bk,(-.09,0,.60),(-.19,0,.635),.036)
if ID!='kawa':
  for yy in(1,-1):
    box(B,al,(.235,yy*.105,.715),(.034,.085,.215),(0,-.20,0),.006)
    for i in range(9):box(B,bk,(.262+.004*(i-4),yy*.105,.635+.021*i),(.014,.082,.0045),(0,.5,0),0)
  tube(B,rb,[(.225,-.10,.60),(.20,-.07,.55),(.15,-.05,.50)],.012,10,5);tube(B,rb,[(.23,.10,.60),(.19,.08,.60),(.12,.03,.63)],.012,10,5)
else:box(B,al,(.225,0,.50),(.030,.16,.10),(0,-.25,0),.005);[box(B,bkm,(.244,0,.46+.016*i),(.012,.155,.005),(0,-.25,0),0) for i in range(6)]
# --- exhaust on the right
if CF['four']:
  ex=[cb+cu*.14+V((.06,-.02,0)),(.205,-.045,.625),(.250,-.085,.545),(.235,-.120,.435),(.150,-.138,.385),(.030,-.143,.395),(-.10,-.138,.455),(-.22,-.132,.545),(-.36,-.138,.640)]
  tube(B,exh2,ex[:5],.019,16,8);tube(B,exh,ex[4:],[.019,.021,.022,.022,.021],16,8);cyl(B,al,cb+cu*.14+V((.055,-.02,0)),cb+cu*.14+V((.075,-.024,-.002)),.030,n=20)
  patch(B,bkm,[[V((x,y-.024,z+dz)) for dz in(-.026,0,.026)] for x,y,z in((.06,-.143,.395),(-.04,-.143,.420),(-.15,-.138,.49),(-.24,-.136,.56))],5,4,.003)
  m0,m1,mr=V((-.345,-.140,.632)),V((-.735,-.155,.835)),.052 if ID=='kawa' else .058
else:
  ex=[(.105,0,.545),(.215,-.015,.535),(.268,-.045,.455),(.262,-.095,.365),(.215,-.135,.345),(.165,-.148,.415),(.115,-.148,.515),(.02,-.142,.575),(-.09,-.128,.585),(-.20,-.118,.600),(-.30,-.120,.625),(-.40,-.130,.655)]
  tube(B,exh2,ex[:4],[.018,.021,.027,.034],18,8);tube(B,exh2,ex[2:6],[.027,.034,.041,.047],18,8);tube(B,exh,ex[4:9],[.041,.047,.054,.055,.044],20,8);tube(B,exh,ex[7:],[.055,.044,.022,.016,.016],18,8);m0,m1,mr=V((-.385,-.138,.650)),V((-.735,-.150,.862)),.047
d=(m1-m0).normalized();L=(m1-m0).length;lathe(B,mufr,[(.022,0),(mr-.004,.03),(mr,.045),(mr,L-.035)],m0,d,32);lathe(B,al,[(mr+.001,L-.04),(mr+.002,L-.03),(mr-.006,L),(.028,L+.004),(.020,L-.012),(.020,L-.05)],m0,d,32);lathe(B,al,[(mr+.0015,.045),(mr+.0025,.049),(mr+.0025,.060),(mr+.0015,.064)],m0,d,32);box(B,bkm,(-.50,-.095,.735),(.03,.06,.05),(0,0,0),.006)
if ID=='kawa':patch(B,al,[[m0+d*t+V((0,-mr-.004+abs(k)*.018,k*.034)) for k in(-1,0,1)] for t in(.08,.18,.30)],4,4,.002)
spring(B,mat('spring',n01(C1) if ID!='ktm' else (.9,.9,.9),.2,.35,.4),(-.205,0,.47),(-.165,0,.69),.036,.0062,7);cyl(B,steel,(-.215,0,.42),(-.160,0,.72),.012);cyl(B,bkm,(-.172,0,.65),(-.158,0,.735),.024)
plate(B,bk,[(-.14,.56),(-.12,.74),(-.20,.80),(-.40,.80),(-.36,.70),(-.26,.60)],-.075,.075,.012)
# --- bodywork: side panels, long pointed shrouds
tr=lambda r:[V((x,y,z)) for x,y,z in r];fl_=lambda R:[[V((q.x,-q.y,q.z)) for q in tr(r)][::-1] for r in R]
W2=[[(-.86,.030,.945),(-.70,.052,.945),(-.50,.072,.925),(-.32,.094,.893),(-.20,.108,.870)],[(-.82,.050,.918),(-.67,.078,.895),(-.50,.104,.860),(-.35,.120,.820),(-.23,.126,.795)],[(-.74,.062,.875),(-.62,.088,.830),(-.50,.112,.775),(-.39,.122,.720),(-.27,.122,.690)],[(-.60,.066,.835),(-.53,.088,.775),(-.45,.106,.710),(-.38,.112,.655),(-.30,.112,.625)]]
nose=.42 if CF['mx'] else .37
SH=[[(-.26,.092,.892),(-.12,.110,.905),(.03,.116,.935),(.17,.124,.945),(.31,.150,.925),(nose,.165,.900)],[(-.24,.112,.862),(-.10,.132,.862),(.04,.146,.875),(.18,.166,.880),(.31,.186,.868),(nose-.01,.186,.860)],[(-.17,.114,.835),(-.05,.132,.820),(.07,.150,.805),(.19,.180,.790),(.29,.192,.780),(nose-.05,.184,.800)],[(.02,.112,.785),(.09,.126,.755),(.155,.150,.715),(.215,.176,.690),(.265,.182,.690),(.305,.172,.715)],[(.13,.112,.690),(.155,.124,.650),(.185,.142,.605),(.215,.154,.580),(.235,.156,.580),(.255,.150,.605)]]
for R in(W2,SH):patch(B,livL,[tr(r) for r in R],6,5,.004,uvp);patch(B,liv,fl_(R),6,5,.004,uvp)
TK=[]
for x,h,w0,zb in((-.20,.865,.060,.735),(-.10,.885,.095,.700),(.02,.918,.110,.695),(.14,.945,.110,.72),(min(.245,hx-.05),.935,.066,.77)):
  c=[]
  for i in range(13):a=2*math.pi*i/12;c.append(V((x,math.copysign(abs(math.cos(a))**.7,math.cos(a))*w0,(h+zb)/2+math.copysign(abs(math.sin(a))**.7,math.sin(a))*(h-zb)/2)))
  TK.append(c)
patch(B,bk if ID!='ktm' else wht,[r[::-1] for r in TK],1,5,.002);cyl(B,bkm,(.150,0,.935),(.150,0,.975),.034,n=20)
ST=[]
for x,z,w,e in((.115,.945,.040,.030),(.03,.928,.070,.045),(-.12,.905,.092,.052),(-.28,.900,.112,.055),(-.45,.922,.104,.052),(-.60,.950,.078,.040),(-.70,.957,.050,.020)):ST.append([V((x,w*k,z-(e*abs(k)**2.6)+.005*(1-k*k))) for k in(1.04,.9,.5,0,-.5,-.9,-1.04)])
patch(B,seat,ST,5,6,.030)
G=[]
for x,z,w in((-.42,.905,.080),(-.60,.928,.086),(-.78,.958,.076),(-.95,.982 if CF['mx'] else .965,.050)):G.append([V((x,w*k,z-.018*k*k)) for k in(-1,-.5,0,.5,1)])
patch(B,pl,[r[::-1] for r in G],5,5,.005);G=[]
for x,z,w in((-.36,.80,.060),(-.55,.875,.066),(-.74,.930,.060),(-.88,.948,.050)):G.append([V((x,w*k,z)) for k in(-1,0,1)])
patch(B,bk,G,5,5,.004)
if not CF['mx']:
  box(B,tl,(-.945,0,.950),(.020,.095,.034),(0,-.2,0),.008);patch(B,bk,[[V((-.905,y,.945)) for y in(-.05,0,.05)],[V((-.955,y,.865)) for y in(-.05,0,.05)],[V((-1.02,y,.775)) for y in(-.075,0,.075)]],5,5,.004);box(B,wht,(-1.003,0,.835),(.004,.14,.10),(0,.62,0),.002)
  for s in(1,-1):tube(B,bk,[(-.93,s*.04,.905),(-.94,s*.085,.900)],.006,8,2);box(B,amb,(-.945,s*.108,.898),(.028,.050,.024),(0,0,0),.009)
else:box(B,tl,(-.952,0,.972),(.010,.045,.012),(0,-.1,0),.003)
kz=bt((0,0,.30)).z;KS=Part(empty('stand',tuple(bt((-.12,.10,.30))),body));k0=bt((-.12,.10,.30));tube(KS,steel,[k0,k0+V((.015,.07,-kz*.45)),k0+V((.03,.115,-kz+.035))],.010,8,3);box(KS,steel,k0+V((.032,.118,-kz+.028)),(.05,.03,.008),(0,0,0),.003)
tube(B,al,[(-.075,.118,.40),(.02,.128,.375),(.065,.150,.38)],.006,8,4);cyl(B,rb,(.065,.135,.38),(.065,.175,.38),.008);tube(B,al,[(-.15,-.115,.33),(-.05,-.150,.315),(.045,-.165,.335)],.006,8,4);box(B,al,(.05,-.170,.338),(.03,.04,.008),(0,0,0),.003)
# --- swingarm, chain, caliper
for s in(1,-1):
  tube(C,al if ID!='kawa' else bkm,[PV+V((.0,s*.075,0)),PV.lerp(RA,.27)+V((0,s*.088,.012)),PV.lerp(RA,.62)+V((0,s*.100,.012)),RA+V((-.01,s*.100,.0))],[.030,.034,.030,.024],14,6,sq=(.55,1.0));box(C,al,RA+V((-.025,s*.100,0)),(.085,.020,.052),(0,0,0),.006);cyl(C,steel,RA+V((0,s*.105,0)),RA+V((0,s*.124,0)),.015,n=6)
tube(C,bkm,[PV+V((-.13,-.08,.0)),PV+V((-.15,0,.0)),PV+V((-.13,.08,.0))],.026,12,4);cyl(C,steel,PV+V((0,-.10,0)),PV+V((0,.10,0)),.012);cyl(C,steel,RA+V((0,-.11,0)),RA+V((0,.11,0)),.010);box(C,al,RA+V((.095,-.072,.045)),(.080,.036,.046),(0,.4,0),.009)
yc=.066;pf=bt((-.075,yc,.405))
for sg in(1,-1):
  a=pf+V((0,0,sg*.028));b=RA+V((0,yc,sg*.101));n=int((b-a).length/.0128)
  for i in range(n):q=a.lerp(b,(i+.5)/n)-V((0,0,.010*math.sin(math.pi*(i+.5)/n)*(1 if sg<0 else .4)));e=(b-a).normalized();box(C,gold,q,(.0125,.007 if i%2 else .0115,.0095),(0,-math.atan2(e.z,e.x),0),0)
cyl(C,steel,pf+V((0,-.004,0)),pf+V((0,.004,0)),.030,n=14)
for i in range(18):a=math.pi/2+math.pi*(i+.5)/18;box(C,gold,RA+V((math.cos(a)*.102,yc,math.sin(a)*.102)),(.0125,.007 if i%2 else .0115,.0095),(0,-a-math.pi/2,0),0)
for P in(KS,B,S,F,X,C,Y):P.build()
for s,nm in((1,'gripL'),(-1,'gripR')):empty(nm,tuple(hb+V((-.074,s*.325,.063))),steer)
for nm,p in(('footL',(-.150,.165,.356)),('footR',(-.150,-.165,.356)),('seatPos',(-.30,0,.905)),('tail',(-.95,0,.94)),('exhaustTip',tuple(m1+d*.02))):empty(nm,tuple(bt(p)),body)
empty('head',tuple(O+fo*.09),steer)
export(f'public/models/{ID}.glb')
print(ID,'tris',sum(len(p.vertices)-2 for o in bpy.data.objects if o.type=='MESH' for p in o.data.polygons),'pivot',[round(q,3) for q in PV])
if len(sys.argv)>2:render(f'/tmp/ref/{ID}',[((1.45,-2.75,1.05),(0,0,.60),50),((-1.6,2.6,1.2),(0,0,.58),52)],samples=16)
