import sys,os;sys.path.insert(0,os.path.dirname(__file__));from bl import *
T='/tmp/mt/';reset()
blue=mat('blue',(.085,.24,.84),0,.32,.35);liv=mat('livery',(1,1,1),0,.3,.5,tex=T+'beta.png');livL=mat('liveryL',(1,1,1),0,.3,.5,tex=T+'beta_L.png');red=mat('redframe',(.80,.07,.09),.25,.35,.4);seat=mat('seat',(.80,.13,.09),0,.75);wht=mat('white',(.92,.92,.93),0,.35)
bk=mat('black',(.05,.05,.055),0,.5);bkm=mat('blackmetal',(.08,.08,.085),.75,.38);eng=mat('engine',(.17,.17,.18),.8,.42);al=mat('alloy',(.74,.74,.76),1,.3);steel=mat('steel',(.55,.55,.56),1,.28);gold=mat('chain',(.55,.48,.32),1,.35)
exh=mat('exhaust',(.36,.33,.31),1,.33);exh2=mat('exhaustheat',(.52,.40,.30),1,.3);mufr=mat('muffler',(.72,.03,.10),.85,.27,.4);rub=mat('tyre',(.05,.05,.052),0,.82,nrm=T+'road.png',ns=.8);rb=mat('rubber',(.055,.055,.058),0,.78)
rimr=mat('rimred',(.88,.10,.12),0,.4);rimb=mat('rimblue',(.1,.25,.9),0,.4);lens=mat('headlight',(.95,.95,1),0,.06,emit=(1,.97,.9),es=1);amb=mat('amber',(1,.42,.05),0,.25);tl=mat('tail',(.6,.02,.02),0,.25,emit=(1,.04,.02),es=.6)
gua=mat('guard',(1,1,1),0,.35,.4,tex=T+'guard.png');fpl=mat('fplate',(1,1,1),0,.32,.5,tex=T+'plate.png');gc=mat('greycarbon',(.13,.13,.14),.2,.4)
FA=V((.735,0,.297));RA=V((-.70,0,.307));PV=V((-.155,0,.395))
root=empty('beta');body=empty('body',(0,0,0),root)
rake=math.radians(26.5);up=V((-math.sin(rake),0,math.cos(rake)));fo=V((math.cos(rake),0,math.sin(rake)))  # fork axis, fork-forward
off=.045;axL=FA-fo*off            # steering axis passes behind axle
tcl=axL+up*.60;tch=axL+up*.80     # lower / upper triple clamps
steer=empty('steer',tuple(tcl),body);fl=empty('forkLower',tuple(FA),steer);wf=empty('wheelF',tuple(FA),fl);sw=empty('swingR',tuple(PV),body);wr=empty('wheelR',tuple(RA),sw)
B=Part(body);S=Part(steer);F=Part(fl);X=Part(wf);C=Part(sw);Y=Part(wr)
uvp=lambda v:((v.x+1)/2,1-(1.3-v.z)/.9)
# --- wheels
def wheel(P,c,R,w,h,rear):
  c=V(c);tyre(P,rub,c,R,w,h,n=80,reps=16,sq=.8);r=R-h
  lathe(P,bkm,[(r-.004,-w*.36),(r+.006,-w*.38),(r+.004,-w*.33),(r-.012,-w*.27),(r-.022,-w*.10),(r-.024,0),(r-.022,w*.10),(r-.012,w*.27),(r+.004,w*.33),(r+.006,w*.38),(r-.004,w*.36),(r-.018,w*.26),(r-.030,0),(r-.018,-w*.26)],c,n=72,closed=True)
  for s in(1,-1):
    n=72;v=[];f=[];g=[]
    for i in range(n):
      a=2*math.pi*i/n
      for q in(r-.001,r-.010):v.append(c+V((math.cos(a)*q,s*(w*.365-(r-.001-q)*.5+.0025),math.sin(a)*q)))
    for i in range(n):
      q=(i*2,i*2+1,((i+1)%n)*2+1,((i+1)%n)*2);(g if (i%36)>25 else f).append(q if s<0 else q[::-1])
    P.add(rimr,v,f);P.add(rimb,v,g)
  hw=.050 if rear else .042
  lathe(P,al if not rear else bkm,[(0,-hw),(.020,-hw),(.040,-hw+.004),(.040,-hw+.010),(.024,-hw+.018),(.020,0),(.024,hw-.018),(.040,hw-.010),(.040,hw-.004),(.020,hw),(0,hw)],c,n=32)
  for i in range(36):
    a=2*math.pi*i/36;s=1 if i%2 else -1;k=.62*(1 if (i//2)%2 else -1);b=a+k
    cyl(P,steel,c+V((math.cos(b)*.037,s*(hw-.007),math.sin(b)*.037)),c+V((math.cos(a)*(r-.020),s*.004,math.sin(a)*(r-.020))),.0019,n=5,cap=False)
    cyl(P,al,c+V((math.cos(a)*(r-.036),s*.006,math.sin(a)*(r-.036))),c+V((math.cos(a)*(r-.02),s*.004,math.sin(a)*(r-.02))),.0032,n=6,cap=False)
  sd=-1
  disc(P,steel,c+V((0,sd*(hw+.012),0)),.082 if rear else .098,.110 if rear else .130,.004,wave=.0035)
  for i in range(6):
    a=i*math.pi/3;tube(P,bkm if rear else mat('discred',(.75,.08,.1),.6,.35),[c+V((math.cos(a)*.030,sd*(hw+.006),math.sin(a)*.030)),c+V((math.cos(a+.22)*.06,sd*(hw+.011),math.sin(a+.22)*.06)),c+V((math.cos(a+.3)*(.087 if rear else .103),sd*(hw+.012),math.sin(a+.3)*(.087 if rear else .103)))],[.007,.005,.0055],6,3)
wheel(X,FA,.297,.105,.080,0);wheel(Y,RA,.307,.130,.088,1)
# rear sprocket (left) + teeth
sp=RA+V((0,.066,0));n=52
for k in range(1):
  v=[];f=[]
  for i in range(n*2):
    a=math.pi*i/n;ro=.107 if i%2 else .099
    for r,y in((.078,-.003),(ro,-.003),(ro,.003),(.078,.003)):v.append(sp+V((math.cos(a)*r,y,math.sin(a)*r)))
  for i in range(n*2):
    j=(i+1)%(n*2)
    for q in range(4):f.append((i*4+q,j*4+q,j*4+(q+1)%4,i*4+(q+1)%4))
  Y.add(red,v,[t[::-1] for t in f])
for i in range(6):
  a=i*math.pi/3;cyl(Y,red,sp+V((math.cos(a)*.02,0,math.sin(a)*.02)),sp+V((math.cos(a)*.085,0,math.sin(a)*.085)),.007,n=8)
# --- fork
for s in(1,-1):
  y=s*.098;a=axL+fo*off
  P=lambda t,ff=0:axL+up*t+fo*(off*0+.028+ff)+V((0,y,0))
  cyl(S,bkm,P(.36),P(.865),.0265,n=24);cyl(S,al,P(.862),P(.874),.024,n=24);cyl(S,rimr,P(.874),P(.880),.010,n=12)
  cyl(F,steel,P(.10),P(.50),.0205,n=20)
  cyl(F,al,P(-.015),P(.085),.027,n=20);box(F,al,FA+V((-.006,s*.098,.004)),(.066,.040,.060),(0,-rake,0),.010)
  # blue fork guard
  G=[]
  for t,wd in((.055,.030),(.14,.036),(.25,.040),(.34,.043),(.405,.030)):
    c=P(t);G.append([c+fo*(-.012)+V((0,s*.034,0)),c+fo*.022+V((0,s*.036,0)),c+fo*(.030+wd*.25)+V((0,s*.014,0)),c+fo*(.032+wd*.2)+V((0,-s*.018,0))])
  uvg=lambda v:(((v-axL).dot(fo)+.0)/.09,((v-axL).dot(up)-.05)/.36)
  patch(F,gua,G if s>0 else [r[::-1] for r in G],4,4,.0035,uvg)
cyl(F,al,FA+V((0,-.125,0)),FA+V((0,.125,0)),.0105,n=16);cyl(F,steel,FA+V((0,-.130,0)),FA+V((0,-.121,0)),.016,n=6)
box(F,al,FA+V((-.105,-.072,.085)),(.050,.040,.095),(0,-.9,0),.010);box(F,bkm,FA+V((-.105,-.094,.085)),(.042,.012,.08),(0,-.9,0),.004)
# triple clamps
for c,h in((tcl,.036),(tch,.030)):
  box(S,al if h<.033 else bkm,c+fo*.018,(.062,.255,h),(0,-rake,0),.009)
cyl(S,steel,tcl-up*.02,tch+up*.02,.017);cyl(S,al,tch+up*.012,tch+up*.026,.019,n=6)
# bars
hb=tch+up*.075+fo*.012
for s in(1,-1):box(S,al,tch+up*.045+fo*.012+V((0,s*.045,0)),(.036,.028,.066),(0,-rake,0),.006)
bar=[hb+V((-.085,-.385,.062)),hb+V((-.055,-.235,.062)),hb+V((-.008,-.10,.010)),hb,hb+V((-.008,.10,.010)),hb+V((-.055,.235,.062)),hb+V((-.085,.385,.062))]
tube(S,bkm,bar,.0135,14,8)
for s in(1,-1):
  g0=hb+V((-.0595,s*.262,.0622));g1=hb+V((-.085,s*.390,.062));d=(g1-g0).normalized()
  lathe(S,rb,[(0,0),(.026,0),(.026,.004),(.0175,.007)]+[(.0163+.0014*(i%2),.010+.0045*i) for i in range(25)]+[(.0185,.124),(.0185,.131),(0,.131)],g0,d,20)
  tube(S,al,[hb+V((-.022,s*.225,.060)),hb+V((.005,s*.255,.058)),hb+V((-.005,s*.33,.052)),hb+V((-.022,s*.395,.050))],[.0065,.006,.005,.0065],8,5)
  box(S,bkm,hb+V((-.034,s*.222,.062)),(.044,.030,.034),(0,0,-s*.2),.007)
  tube(S,bk,[hb+V((-.015,s*.22,.055)),hb+V((.09,s*.18,.095)),hb+V((.135,s*.05,.02)),tcl+fo*.05+V((0,s*.03,.02))],.0042,8,8)
  # indicators
  tube(S,bk,[tcl+fo*.075+up*.09+V((0,s*.08,0)),tcl+fo*.085+up*.09+V((0,s*.125,0))],.006,8,2);box(S,amb,tcl+fo*.087+up*.09+V((0,s*.150,0)),(.030,.056,.026),(0,0,0),.010)
box(S,bk,tch+up*.09+fo*.055,(.022,.10,.055),(0,-.55,0),.008);box(S,mat('screen',(.03,.05,.04),0,.08),tch+up*.092+fo*.043,(.004,.084,.040),(0,-.55,0),.002)
# headlight fairing (number-plate shape): tall blue mask, lens low
O=tcl+fo*.085+up*.06
fr=lambda y,t,f:O+up*t+fo*f+V((0,y,0))
G=[]
for t,w,f in((-.075,.070,.030),(-.02,.112,.050),(.05,.120,.055),(.12,.103,.045),(.19,.088,.022),(.262,.070,-.020)):
  G.append([fr(w*k,t,f-.055*abs(k)**2.2) for k in(-1,-.6,0,.6,1)])
uvh=lambda v:(.5+v.y/.24,((v-O).dot(up)+.08)/.345)
patch(S,fpl,[r[::-1] for r in G],6,6,.004,uvh)
G=[]
for t,w,f in((-.055,.040,.046),(-.02,.066,.060),(.03,.072,.066),(.072,.054,.062)):G.append([fr(w*k,t,f-.016*abs(k)**2) for k in(1,.5,0,-.5,-1)])
patch(S,lens,G,6,6,.012)
# front fender (high beak)
f0=tcl-up*.035+fo*.055;G=[]
for x,w,z,dr in((-.115,.060,-.045,.020),(-.02,.085,.004,.026),(.10,.093,.012,.030),(.23,.080,-.006,.026),(.355,.052,-.040,.016),(.415,.026,-.060,.006)):
  G.append([f0+V((x,w*k,z-dr*abs(k)**1.7+.006*(1-abs(k)))) for k in(-1,-.55,0,.55,1)])
patch(S,blue,[r[::-1] for r in G],6,6,.004)
patch(S,rimr,[[q+V((0,0,.0025)) for q in r[1:4]][::-1] for r in G[3:5]],5,5,.001)
# --- frame (red perimeter)
hs=tcl+up*.10
cyl(B,red,tcl+up*.022,tch-up*.018,.032,n=24)
for s in(1,-1):
  tube(B,red,[hs+V((-.01,s*.02,.02)),(.18,s*.075,.80),(.02,s*.105,.735),(-.10,s*.108,.66),(-.165,s*.100,.54),(-.165,s*.092,.40),(-.13,s*.088,.30)],[.020,.021,.022,.023,.024,.024,.020],12,6,sq=(.85,1.3))
  tube(B,red,[hs+V((.0,s*.012,-.06)),(.235,s*.045,.62),(.205,s*.070,.43),(.13,s*.078,.285),(-.02,s*.080,.262),(-.13,s*.085,.29)],.0155,12,6)
  tube(B,bkm,[(-.10,s*.085,.70),(-.33,s*.080,.80),(-.60,s*.060,.88)],.010,8,4);tube(B,bkm,[(-.165,s*.09,.50),(-.33,s*.09,.66),(-.52,s*.07,.845)],.009,8,4)
  # pegs
  cyl(B,al,(-.165,s*.10,.345),(-.165,s*.125,.340),.012);box(B,al,(-.168,s*.168,.340),(.040,.085,.016),(0,0,0),.004)
  for i in range(5):box(B,steel,(-.168,s*(.137+.016*i),.351),(.038,.003,.008),(0,0,0),0)
# --- engine: cases, barrel with fins, head, covers
bm=bmesh.new()
ov=[(.155,.345),(.165,.42),(.125,.50),(.03,.515),(-.07,.50),(-.145,.455),(-.155,.36),(-.11,.295),(.02,.280),(.115,.295)]
plate(B,eng,ov,-.088,.088,.014)
for s,(cx,cz,r) in((-1,(-.045,.405,.098)),(1,(.075,.385,.080)),(-1,(.092,.375,.052)),(1,(-.075,.405,.055))):
  c=V((cx,s*.086,cz));lathe(B,bkm,[(r+.012,0),(r+.012,.010),(r,.018),(r-.004,.030),(r*.72,.034),(r*.68,.030),(r*.3,.031),(0,.033)],c,(0,s,0),40)
  for i in range(8):
    a=i*math.pi/4+.2;q=c+V((math.cos(a)*(r+.004),s*.012,math.sin(a)*(r+.004)));cyl(B,steel,q,q+V((0,s*.008,0)),.0042,n=6)
lathe(B,wht,[(.030,.0345),(.034,.0350),(.036,.0342)],V((-.045,-.086,.405)),(0,-1,0),32)
cu=V((.34,0,.94)).normalized();cb=V((.055,0,.50))
for i in range(9):box(B,eng,cb+cu*(.012+.0145*i),(.128-.002*i,.128,.0062),(0,math.radians(20),0),.002)
box(B,eng,cb+cu*.07,(.098,.098,.14),(0,math.radians(20),0),.012);box(B,al,cb+cu*.152,(.115,.115,.030),(0,math.radians(20),0),.010);cyl(B,wht,cb+cu*.165,cb+cu*.195,.009);cyl(B,bk,cb+cu*.19,cb+cu*.235,.012)
tube(B,bk,[cb+cu*.23,cb+cu*.26+V((-.05,.02,0)),V((.05,.03,.76))],.004,6,5)
# carb, airbox boot
cyl(B,al,(-.02,0,.575),(-.095,0,.60),.030);box(B,al,(-.075,0,.565),(.055,.055,.075),(0,.2,0),.010);cyl(B,bk,(-.09,0,.60),(-.19,0,.635),.036)
# radiators + louvres
for s in(1,):
  for yy in(1,-1):
    box(B,al,(.235,yy*.105,.715),(.034,.085,.215),(0,-.20,0),.006)
    for i in range(9):box(B,rimr,(.262+.0045*(i-4)*-1*-.9,yy*.105,.635+.021*i),(.014,.082,.0045),(0,.5,0),0)
tube(B,rb,[(.225,-.10,.60),(.20,-.07,.55),(.15,-.05,.50)],.012,10,5);tube(B,rb,[(.23,.10,.60),(.19,.08,.60),(.12,.03,.63)],.012,10,5)
# --- exhaust: expansion chamber looping, right side
ex=[(.105,0,.545),(.215,-.015,.535),(.268,-.045,.455),(.262,-.095,.365),(.215,-.135,.345),(.165,-.148,.415),(.115,-.148,.515),(.02,-.142,.575),(-.09,-.128,.585),(-.20,-.118,.600),(-.30,-.120,.625),(-.40,-.130,.655)]
tube(B,exh2,ex[:4],[.018,.021,.027,.034],18,8);tube(B,exh2,ex[2:6],[.027,.034,.041,.047],18,8);tube(B,exh,ex[4:9],[.041,.047,.054,.055,.044],20,8);tube(B,exh,ex[7:],[.055,.044,.022,.016,.016],18,8)
for k,r in((3,.036),(5,.049),(7,.057)):
  a,b=V(ex[k]),V(ex[k+1]);cyl(B,steel,a,a+(b-a).normalized()*.007,r,n=22)
m0,m1=V((-.385,-.138,.650)),V((-.735,-.150,.862));d=(m1-m0).normalized();L=(m1-m0).length
lathe(B,mufr,[(.030,.0),(.046,.018),(.047,.03),(.047,L-.035)],m0,d,32);lathe(B,al,[(.0485,.022),(.0495,.026),(.0495,.036),(.0485,.040)],m0,d,32);lathe(B,al,[(.0485,L-.04),(.049,L-.03),(.043,L),(.026,L+.004),(.018,L-.012),(.018,L-.05)],m0,d,32);box(B,bkm,(-.50,-.095,.755),(.03,.06,.05),(0,0,0),.006)
# --- monoshock
spring(B,mat('springred',(.8,.05,.07),.2,.35,.4),(-.205,0,.47),(-.165,0,.69),.036,.0062,7);cyl(B,steel,(-.215,0,.42),(-.160,0,.72),.012);cyl(B,bkm,(-.172,0,.65),(-.158,0,.735),.024);cyl(B,al,(-.13,-.045,.70),(-.18,-.045,.60),.020)
# airbox
plate(B,bk,[(-.14,.56),(-.12,.74),(-.20,.80),(-.40,.80),(-.36,.70),(-.26,.60)],-.075,.075,.012);lathe(B,rb,[(0,.012),(.052,.012),(.056,0)],V((-.215,-.075,.690)),(0,-1,0),28)
# --- bodywork (planar livery)
W2=[ # tail/side panels rows top->bottom
 [(-.88,.030,.935),(-.70,.052,.942),(-.50,.070,.930),(-.32,.092,.900),(-.18,.110,.872)],
 [(-.84,.052,.910),(-.68,.078,.900),(-.50,.102,.872),(-.35,.118,.830),(-.22,.126,.800)],
 [(-.76,.062,.872),(-.64,.086,.835),(-.52,.108,.785),(-.41,.118,.735),(-.31,.120,.705)],
 [(-.70,.060,.840),(-.61,.080,.790),(-.52,.096,.725),(-.445,.104,.675),(-.375,.106,.655)]]
tr=lambda r:[V((x,y,z)) for x,y,z in r]
patch(B,livL,[tr(r) for r in W2],6,5,.004,uvp);patch(B,liv,[[V((q.x,-q.y,q.z)) for q in tr(r)][::-1] for r in W2],6,5,.004,uvp)
SH=[ # shroud/tank side rows top->bottom
 [(-.30,.090,.892),(-.14,.108,.900),(.02,.112,.930),(.17,.118,.945),(.31,.140,.925),(.375,.150,.895)],
 [(-.27,.112,.855),(-.12,.130,.862),(.03,.140,.880),(.17,.158,.885),(.30,.178,.865),(.355,.176,.840)],
 [(-.20,.112,.825),(-.08,.128,.815),(.05,.142,.815),(.17,.172,.800),(.275,.186,.770),(.318,.176,.745)],
 [(-.02,.108,.800),(.06,.118,.780),(.13,.140,.745),(.185,.168,.700),(.245,.176,.665),(.275,.164,.650)],
 [(.12,.112,.730),(.14,.120,.705),(.165,.136,.665),(.185,.152,.625),(.205,.156,.600),(.225,.146,.590)]]
patch(B,livL,[tr(r) for r in SH],6,5,.004,uvp);patch(B,liv,[[V((q.x,-q.y,q.z)) for q in tr(r)][::-1] for r in SH],6,5,.004,uvp)
# white tank under shroud
TK=[]
for x,h,w0,zb in((-.20,.865,.060,.735),(-.10,.880,.095,.700),(.02,.905,.108,.695),(.14,.935,.108,.72),(.245,.930,.070,.77)):
  c=[];
  for i in range(13):
    a=2*math.pi*i/12;y=math.copysign(abs(math.cos(a))**.7,math.cos(a))*w0;z=(h+zb)/2+math.copysign(abs(math.sin(a))**.7,math.sin(a))*(h-zb)/2;c.append(V((x,y,z)))
  TK.append(c)
patch(B,wht,[r[::-1] for r in TK],1,5,.002);cyl(B,bkm,(.165,0,.925),(.165,0,.965),.034,n=20);cyl(B,al,(.165,0,.962),(.165,0,.972),.018,n=12)
# seat
ST=[]
for x,z,w,e in((.115,.935,.040,.030),(.03,.922,.070,.045),(-.12,.903,.090,.052),(-.28,.900,.108,.055),(-.45,.922,.102,.052),(-.60,.948,.078,.040),(-.70,.955,.050,.020)):
  ST.append([V((x,w*k,z-(e*abs(k)**2.6)+.005*(1-k*k))) for k in(1.04,.9,.5,0,-.5,-.9,-1.04)])
patch(B,seat,ST,5,6,.030)
# rear fender + tail light + mudflap
G=[]
for x,z,w in((-.42,.905,.080),(-.60,.925,.086),(-.78,.948,.080),(-.93,.950,.064)):G.append([V((x,w*k,z-.018*k*k)) for k in(-1,-.5,0,.5,1)])
patch(B,blue,[r[::-1] for r in G],5,5,.005);G=[]
for x,z,w in((-.36,.80,.060),(-.55,.875,.066),(-.74,.925,.062),(-.90,.936,.054)):G.append([V((x,w*k,z)) for k in(-1,0,1)])
patch(B,bk,[r for r in G],5,5,.004)
box(B,tl,(-.935,0,.940),(.016,.085,.026),(0,-.2,0),.006);patch(B,bk,[[V((-.905,-.05,.935)),V((-.905,0,.935)),V((-.905,.05,.935))],[V((-.955,-.05,.865)),V((-.96,0,.862)),V((-.955,.05,.865))],[V((-1.02,-.075,.775)),V((-1.03,0,.77)),V((-1.02,.075,.775))]],5,5,.004)
for s in(1,-1):tube(B,bk,[(-.93,s*.04,.905),(-.94,s*.085,.900)],.006,8,2);box(B,amb,(-.945,s*.108,.898),(.028,.050,.024),(0,0,0),.009)
box(B,wht,(-1.003,0,.835),(.004,.14,.10),(0,.62,0),.002)
# kickstand, shifter, brake pedal
KS=Part(empty('stand',(-.12,.10,.30),body));tube(KS,steel,[(-.12,.10,.30),(-.105,.17,.17),(-.09,.215,.035)],.010,8,3);box(KS,steel,(-.088,.218,.028),(.05,.03,.008),(0,0,0),.003)
tube(B,al,[(-.075,.118,.40),(.02,.128,.375),(.065,.150,.38)],.006,8,4);cyl(B,rb,(.065,.135,.38),(.065,.175,.38),.008);tube(B,al,[(-.15,-.115,.33),(-.05,-.135,.315),(.045,-.150,.335)],.006,8,4);box(B,al,(.05,-.155,.338),(.03,.04,.008),(0,0,0),.003)
tube(B,al,[(-.075,-.125,.43),(-.09,-.145,.52),(-.085,-.150,.60)],.008,8,4)
# --- swingarm (alloy black), chain, caliper
for s in(1,-1):
  tube(C,bkm,[PV+V((.0,s*.075,0)),PV+V((-.14,s*.088,.005)),RA+V((.22,s*.100,.028)),RA+V((-.01,s*.100,.0))],[.030,.034,.030,.024],14,6,sq=(.55,1.0));box(C,al,RA+V((-.025,s*.100,0)),(.085,.020,.052),(0,0,0),.006);cyl(C,steel,RA+V((0,s*.105,0)),RA+V((0,s*.124,0)),.015,n=6)
tube(C,bkm,[PV+V((-.13,-.08,.0)),PV+V((-.15,0,.0)),PV+V((-.13,.08,.0))],.026,12,4);cyl(C,steel,PV+V((0,-.10,0)),PV+V((0,.10,0)),.012);cyl(C,steel,RA+V((0,-.11,0)),RA+V((0,.11,0)),.010)
box(C,al,RA+V((.095,-.072,.045)),(.080,.036,.046),(0,.4,0),.009);box(C,rb,PV+V((-.07,.072,.04)),(.12,.03,.012),(0,0,0),.004)
yc=.066;pf=V((-.075,yc,.405));
for sg in(1,-1):
  a=pf+V((0,0,sg*.028));b=RA+V((0,0,sg*.103));b.y=yc;n=46
  for i in range(n):
    q=a.lerp(b,(i+.5)/n)-V((0,0,.010*math.sin(math.pi*(i+.5)/n)*(1 if sg<0 else .4)));e=(b-a).normalized();box(C,gold,q,(.0125,.007 if i%2 else .0115,.0095),(0,-math.atan2(e.z,e.x),0),0)
cyl(C,steel,pf+V((0,-.004,0)),pf+V((0,.004,0)),.030,n=14)
for i in range(18):
  a=math.pi/2+math.pi*(i+.5)/18;q=RA+V((math.cos(a)*.104,yc,math.sin(a)*.104));box(C,gold,q,(.0125,.007 if i%2 else .0115,.0095),(0,-a-math.pi/2,0),0)
for P in(KS,B,S,F,X,C,Y):P.build()
for s,nm in((1,'gripL'),(-1,'gripR')):empty(nm,tuple(hb+V((-.074,s*.325,.063))),steer)
empty('footL',(-.150,.165,.356),body);empty('footR',(-.150,-.165,.356),body);empty('seatPos',(-.30,0,.905),body);empty('head',tuple(O+fo*.09),steer);empty('tail',(-.95,0,.94),body);empty('exhaustTip',tuple(m1+d*.02),body)
export('public/models/beta.glb')
print('tris',sum(len(p.vertices)-2 for o in bpy.data.objects if o.type=='MESH' for p in o.data.polygons))
if len(sys.argv)>1:render('/tmp/ref/be',[((1.45,-2.75,1.05),(0,0,.58),50),((-1.6,2.6,1.2),(0,0,.55),52)],samples=16)
