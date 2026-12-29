"""The KuKirins. Usage: python3 tools/blender/scooter.py [scooter|g2max|g3pro|g4max] [render]   (veh_tex.py first)
The G2 is drawn at its real size; the bigger ones stretch its chassis and get their own wheels, motors, lamps and decals."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__));from bl import *
from PIL import Image,ImageDraw,ImageFont
import glob
ID=sys.argv[1] if len(sys.argv)>1 else 'scooter';T='/tmp/mt/';reset()
CF=dict(
 scooter=dict(sx=1,sy=1,sz=1,dz=0,R=.127,wt=.078,h=.044),
 g2max=dict(sx=1.06,sy=1.05,sz=1.01,dz=.008,R=.135,wt=.086,h=.048,nm='G2 MAX',ac=(255,196,0),fr=(34,35,38)),
 g3pro=dict(sx=1.10,sy=1.12,sz=1.02,dz=.016,R=.142,wt=.096,h=.052,nm='G3 PRO',ac=(226,24,30),fr=(28,29,32),dual=1,lamps=1),
 g4max=dict(sx=1.20,sy=1.24,sz=1.04,dz=.034,R=.165,wt=.108,h=.060,nm='G4 MAX',ac=(0,196,214),fr=(24,25,28),dual=1,lamps=1,struts=1))[ID]
sX,sY,sZ,dZ=CF['sx'],CF['sy'],CF['sz'],CF['dz'];bt=lambda p:V((p[0]*sX,p[1]*sY,p[2]*sZ+dZ));inv=lambda p:V((p[0]/sX,p[1]/sY,(p[2]-dZ)/sZ))
World=Part
class Part(World):
  def add(s,m,v,f,uv=None,smooth=40,mirror=False):World.add(s,m,[bt(p) for p in v],f,uv,smooth,mirror)
tx=lambda n:T+(n if ID=='scooter' else ID+'_'+n)
if ID!='scooter':
  FS=sorted(f for f in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'BoldOblique' in f) or sorted(glob.glob('/usr/share/fonts/**/*Bold*.ttf',recursive=True));F_=lambda z:ImageFont.truetype(FS[0],z);A_,B_=CF['ac'],CF['fr']
  for n in('deckL','deckR'):
    g=Image.new('RGB',(1536,408),B_);q=ImageDraw.Draw(g);s=1 if n=='deckL' else -1;X=lambda x:x if s>0 else 1536-x
    for i,(a,b) in enumerate(((60,640),(690,760),(800,850),(885,915))):q.polygon([(X(a+60),215),(X(b+60),215),(X(b),370),(X(a),370)],fill=A_)
    q.text((X(375),293),CF['nm'],font=F_(128),fill=B_,anchor='mm');q.rectangle([min(X(60),X(1470)),60,max(X(60),X(1470)),72],fill=A_);g.save(tx(n+'.png'))
  g=Image.new('RGB',(2048,128),B_);q=ImageDraw.Draw(g);q.text((1000,64),'KuKirin '+CF['nm'],font=F_(92),fill=A_,anchor='lm');[q.polygon([(90+i*70,120),(130+i*70,8),(165+i*70,8),(125+i*70,120)],fill=A_) for i in range(4)];g.save(tx('stem.png'))
  g=Image.new('RGB',(512,256),B_);q=ImageDraw.Draw(g);[q.polygon([(40+i*130-i*i*12,200),(90+i*130-i*i*12,60),(180+i*105,60),(130+i*105,200)],fill=A_) for i in range(3)];g.save(tx('arm.png'))
gr=mat('grey',(.29,.305,.32) if ID=='scooter' else (.10,.10,.11),.35,.42,.15);bk=mat('black',(.045,.045,.05),.0,.48);bkm=mat('blackmetal',(.07,.07,.075),.7,.38);al=mat('alloy',(.72,.72,.74),1,.28);steel=mat('steel',(.55,.55,.56),1,.3)
rub=mat('tyre',(.05,.05,.052),0,.86,nrm=T+'knob.png',ns=1.2);rb=mat('rubber',(.06,.06,.063),0,.75);grip=mat('griptape',(1,1,1),0,.9,tex=T+'grip.png',nrm=T+'gripn.png')
dl=mat('deckL',(1,1,1),.25,.42,.15,tex=tx('deckL.png'));dr=mat('deckR',(1,1,1),.25,.42,.15,tex=tx('deckR.png'));st=mat('stemlab',(1,1,1),.35,.4,.2,tex=tx('stem.png'));am=mat('arm',(1,1,1),.2,.42,.15,tex=tx('arm.png'))
red=mat('tail',(.6,.02,.02),0,.25,emit=(1,.04,.02),es=.6);amb=mat('amber',(1,.45,.05),0,.25);blu=mat('bluering',(.05,.2,.9),0,.4) if ID=='scooter' else mat('orange',tuple(c/255 for c in CF['ac']),0,.4);scr=mat('screen',(.02,.02,.03),0,.08,.6);lens=mat('headlight',(.95,.95,1),0,.1,emit=(1,.97,.9),es=1);org=mat('orange',(1,.43,.07) if ID=='scooter' else tuple(c/255 for c in CF['ac']),0,.45)
FAw=V((.456*sX,0,CF['R']));RAw=V((-.457*sX,0,CF['R']));FA=inv(FAw);RA=inv(RAw);PF=V((.282,0,.207));PR=V((-.257,0,.182))
root=empty('scooter');body=empty('body',(0,0,0),root)
hd=V((.352,0,.44));tp=V((.197,0,1.09));ax=(tp-hd).normalized()
steer=empty('steer',tuple(bt(hd)),body);swf=empty('swingF',tuple(bt(PF)),body);swr=empty('swingR',tuple(bt(PR)),body);wf=empty('wheelF',tuple(FAw),swf);wr=empty('wheelR',tuple(RAw),swr)
B=Part(body);S=Part(steer);A=Part(swf);C=Part(swr);X=World(wf);Y=World(wr)
# deck ---------------------------------------------------------
w=.095;x0,x1,z0,z1=-.262,.208,.132,.232
uvL=lambda v:((x1-v.x)/(x1-x0),(v.z-.125)/.125);uvR=lambda v:((v.x-x0)/(x1-x0),(v.z-.125)/.125)
side=[(x0,z1),(x0,z0+.012),(x0+.02,z0),(x1-.02,z0),(x1,z0+.02),(x1,z1)]
plate(B,dl,side,w-.004,w,.0015,uvL);plate(B,dr,side,-w,-w+.004,.0015,uvR)
box(B,gr,((x0+x1)/2,0,(z0+z1)/2),(x1-x0-.004,2*w-.008,z1-z0-.002),bev=.004)
gt=[(x0+.01,z1+.001),(x0+.01,z1+.007),(x1+.005,z1+.007),(x1+.005,z1+.001)]
v=[(x0+.008,-w+.006,z1+.008),(x1+.004,-w+.006,z1+.008),(x1+.004,w-.006,z1+.008),(x0+.008,w-.006,z1+.008)];B.add(grip,v,[(0,1,2,3)],[[(0,0),(4.5,0),(4.5,1.8),(0,1.8)]])
box(B,bk,((x0+x1)/2,0,z1+.003),(x1-x0,2*w,.008),bev=.003)
for sy in(1,-1):
  box(B,amb,(.115,sy*(w+.003),.207),(.055,.006,.014),bev=.004)
  for x,z in((.18,.155),(-.24,.21),(-.24,.15)):cyl(B,steel,(x,sy*w,z),(x,sy*(w+.004),z),.006,n=10)
# neck: twin grey side plates rising forward, ribbed footrest between
neck=[(.208,.232),(.208,.140),(.262,.165),(.300,.250),(.352,.335),(.417,.352),(.420,.386),(.402,.432),(.328,.434)]
plate(B,gr,neck,.052,.060,.002,mirror=True)
rail=[(.150,.236),(.200,.236),(.330,.432),(.300,.432)]
box(B,gr,(.27,0,.335),(.018,.118,.255),(0,math.radians(33),0),.004)
box(B,gr,(.375,0,.398),(.09,.118,.075),(0,math.radians(13),0),.012)
for i in range(11):
  t=i/10;box(B,bk,(.190+.108*t,0,.262+.165*t),(.007,.094,.011),(0,math.radians(33),0),.002)
box(B,bk,(.247,0,.345),(.006,.1,.2),(0,math.radians(33),0),.002)
# front suspension block (rubber/spring unit) under the neck
box(B,bk,(.335,0,.290),(.075,.088,.125),(0,math.radians(36),0),.014);box(B,bkm,(.375,0,.335),(.06,.07,.06),(0,.5,0),.01)
spring(B,bkm,(.300,0,.235),(.352,0,.315),.026,.0045,5)
for sy in(1,-1):
  cyl(B,bkm,(PF.x,sy*.045,PF.z),(PF.x,sy*.083,PF.z),.021,n=24);cyl(B,steel,(PF.x,sy*.083,PF.z),(PF.x,sy*.087,PF.z),.009,n=6)
# front mudguard
patch(B,bk,[[(.30,-.04,.31),(.38,-.048,.352),(.455,-.045,.358),(.505,-.03,.350)],[(.30,0,.315),(.38,0,.360),(.455,0,.366),(.515,0,.352)],[(.30,.04,.31),(.38,.048,.352),(.455,.045,.358),(.505,.03,.350)]],5,4,.004)
# kickstand
cyl(B,bkm,(-.12,.07,.128),(-.12,.105,.118),.010);tube(B,bkm,[(-.12,.105,.118),(-.16,.112,.112),(-.215,.112,.113)],.007,8,4);cyl(B,rb,(-.215,.112,.113),(-.232,.112,.114),.010,n=10)
# tail bracket + footrest
tail=[(-.262,.236),(-.262,.175),(-.30,.185),(-.33,.262),(-.402,.318),(-.398,.333),(-.300,.281),(-.232,.262)]
plate(B,gr,tail,.052,.058,.0015,mirror=True)
patch(B,bk,[[(-.225,-.078,.262),(-.300,-.080,.284),(-.36,-.078,.312),(-.405,-.07,.336)],[(-.225,.0,.264),(-.300,.0,.287),(-.36,.0,.315),(-.408,.0,.339)],[(-.225,.078,.262),(-.300,.080,.284),(-.36,.078,.312),(-.405,.07,.336)]],5,4,.009)
for i in range(7):box(B,rb,(-.245-.022*i,0,.274+.0092*i+(.004 if i>3 else 0)),(.008,.135,.004),(0,.38,0),.001)
box(B,red,(-.412,0,.332),(.010,.125,.016),(0,.45,0),.003)
# rear shock pair
for sy in(1,-1):spring(B,bkm,(-.345,sy*.030,.196),(-.318,sy*.030,.262),.018,.0042,6);cyl(B,steel,(-.345,sy*.030,.196),(-.318,sy*.030,.262),.007)
for sy in(1,-1):cyl(B,bkm,(PR.x,sy*.05,PR.z),(PR.x,sy*.090,PR.z),.019,n=24)
# swing arms ---------------------------------------------------
def arm(P,a,b,r0,r1,y):
  d=(b-a);L=d.length;u=d/L;n=V((-u.z,0,u.x));o=[]
  for i in range(9):
    t=math.pi*(.5+i/8);o.append(a+(u*math.cos(t)+n*math.sin(t))*r0)
  for i in range(9):
    t=math.pi*(1.5+i/8);o.append(b+(u*math.cos(t)+n*math.sin(t))*r1)
  uv=lambda v:(((v-a).dot(u)+r0)/(L+r0+r1),((v-a).dot(n)+r0)/(2*r0))
  plate(P,am,[(q.x,q.z) for q in o],y,y+.012,.0015,uv,mirror=True)
arm(A,PF,FA,.030,.022,.062);arm(C,PR,RA,.033,.022,.066)
for P,a in((A,FA),(C,RA)):
  cyl(P,steel,(a.x,-.088,a.z),(a.x,.088,a.z),.0065,n=12)
  for sy in(1,-1):cyl(P,bkm,(a.x,sy*.074,a.z),(a.x,sy*.083,a.z),.014,n=6)
box(A,bkm,(.392,-.045,.155),(.05,.022,.04),(0,.5,0),.006);box(C,bkm,(-.385,-.045,.165),(.05,.022,.04),(0,-.4,0),.006)
box(C,bk,(-.345,0,.180),(.05,.10,.03),(0,-.25,0),.006)
# rear fender rides with the wheel
R=(CF['R']+.023)/sX;gd=[]
for y,k in((-.062,-.030),(-.052,.0),(0,.010),(.052,.0),(.062,-.030)):
  gd.append([(RA.x+math.cos(a)*(R+k),y,RA.z+math.sin(a)*(R+k)) for a in [math.radians(q) for q in(62,85,110,135,158,172)]])
patch(C,gr,gd,4,4,.004)
box(C,red,(RA.x-.128,0,RA.z+.098),(.012,.055,.022),(0,-.8,0),.004);plate(C,gr,[(-.44,.262),(-.47,.262),(-.467,.15),(-.447,.15)],.062,.066,.001,mirror=True)
lathe0=lathe
# wheels --------------------------------------------------------
def wheel(P,c,rear):
  tyre(P,rub,c,CF['R'],CF['wt'],CF['h'],reps=11);c=V(c);K=(CF['R']-CF['h'])/.083;lathe=lambda P,m,L,c,n:lathe0(P,m,[(r*K,y*sY) for r,y in L],c,n=n)
  lathe(P,bk,[(.088,-.031),(.083,-.033),(.076,-.026),(.074,0),(.076,.026),(.083,.033),(.088,.031)],c,n=48)
  if rear:
    lathe(P,bk,[(0,-.036),(.030,-.036),(.034,-.031),(.070,-.027),(.075,-.022),(.075,.022),(.070,.027),(.034,.031),(.030,.036),(0,.036)],c,n=48)
    for sy in(1,-1):
      lathe(P,blu,[(.0775,sy*.0275),(.0800,sy*.0295),(.0815,sy*.0275)],c,n=48)
      for i in range(6):
        a=i*math.pi/3;q=c+V((math.cos(a)*.052*K,sy*.028*sY,math.sin(a)*.052*K));cyl(P,steel,q,q+V((0,sy*.004,0)),.0045,n=6)
  else:
    lathe(P,bkm,[(0,-.034),(.022,-.034),(.024,-.028),(.024,.028),(.022,.034),(0,.034)],c,n=24)
    for i in range(5):
      a=i*2*math.pi/5
      for s in(-1,1):
        e=a+s*.16;tube(P,bk,[c+V((math.cos(a)*.018,0,math.sin(a)*.018)),c+V((math.cos(e)*.05,0,math.sin(e)*.05)),c+V((math.cos(e*1)*.080,0,math.sin(e)*.080))],[.011,.008,.010],8,4)
    disc(P,steel,c+V((0,-.030,0)),.034,.060,.0022,wave=.0012)
wheel(X,FAw,CF.get('dual',0));wheel(Y,RAw,1)
lathe=lathe0
# steering column -------------------------------------------------
at=lambda t,o=0,y=0:hd+ax*t+V((ax.z,0,-ax.x))*o+V((0,y,0))
L=(tp-hd).length;rot=(0,math.atan2(ax.x,ax.z),0)
box(S,bk,at(.035),(.058,.062,.085),rot,.008);box(S,bkm,at(.090),(.052,.056,.04),rot,.006);box(S,bk,at(.115,.036),(.014,.03,.105),rot,.005)
for sy in(1,-1):
  for t in(.03,.06,.09):cyl(S,steel,at(t,-.008,sy*.030),at(t,-.008,sy*.034),.005,n=8)
# stem: rounded-rect tube with label on both sides
n=20;prof=[]
for i in range(n):
  a=2*math.pi*i/n;c,s=math.cos(a),math.sin(a);prof.append((math.copysign(abs(c)**.5,c)*.024,math.copysign(abs(s)**.5,s)*.020))
vs=[];fs=[];uv=[]
for t in(.10,L):
  for o,y in prof:vs.append(at(t,o,y))
for i in range(n):
  j=(i+1)%n;q=(i,j,n+j,n+i);fs.append(q);y=(prof[i][1]+prof[j][1])/2
  if abs(y)>.0185:
    vv=lambda k:.5+(prof[k][0]/.024)*.5*(1 if y>0 else -1)
    uv.append([(0,vv(i)),(0,vv(j)),(1,vv(j)),(1,vv(i))] if y>0 else [(1,vv(i)),(1,vv(j)),(0,vv(j)),(0,vv(i))])
  else:uv.append([(.02,.02)]*4)
S.add(st,vs,fs,uv)
hb=at(L+.035);cyl(S,bkm,at(L-.01),at(L+.045),.021);box(S,bkm,hb,(.05,.055,.04),rot,.007)
tube(S,bkm,[hb+V((0,-.13,.0)),hb,hb+V((0,.13,.0))],.0155,14,4)
for s in(1,-1):
  tube(S,bkm,[hb+V((0,s*.12,0)),hb+V((-.004,s*.17,.006)),hb+V((-.022,s*.23,.018)),hb+V((-.03,s*.30,.02))],.0125,12,5)
  gp=[hb+V((-.0235,s*.225,.0185)),hb+V((-.034,s*.345,.021))];d=(gp[1]-gp[0]).normalized()
  lathe(S,rb,[(0,0),(.018,0),(.018,.006)]+[(.0165+.0012*(i%2),.008+.0045*i) for i in range(23)]+[(.018,.112),(.017,.122),(0,.122)],gp[0],d,20)
  tube(S,bkm,[hb+V((.018,s*.185,.004)),hb+V((.030,s*.23,.004)),hb+V((.022,s*.30,.006)),hb+V((.024,s*.325,.006))],[.006,.0055,.005,.006],8,4,sq=(1,1.5));box(S,bk,hb+V((-.008,s*.185,.008)),(.035,.03,.04),(0,0,0),.008)
  tube(S,bk,[hb+V((.012,s*.175,-.005)),hb+V((.07,s*.10,-.03)),hb+V((.075,s*.03,-.10)),at(L-.18,.03,s*.006),at(L-.24,.022,0)],.0032,6,6)
box(S,bk,hb+V((-.012,-.150,.028)),(.026,.022,.022),(0,0,0),.005)
# faceted display/headlight pod
bm=bmesh.new();P0=[(-.050,.0,.052),(-.040,.055,.040),(-.040,-.055,.040),(.040,.082,.040),(.040,-.082,.040),(.030,0,.066),(.085,.060,.012),(.085,-.060,.012),(.088,0,.022),(.050,.075,-.028),(.050,-.075,-.028),(-.02,.050,-.012),(-.02,-.050,-.012),(.074,.035,-.034),(.074,-.035,-.034)]
for q in P0:bm.verts.new(V(q))
bmesh.ops.convex_hull(bm,input=bm.verts[:]);bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.0025,segments=1,affect='EDGES');bm.transform(Matrix.Translation(hb+V((.045,0,.02)))@Euler((0,-.15,0)).to_matrix().to_4x4());S.add(bk,*bm_out(bm))
box(S,scr,hb+V((.028,0,.068)),(.052,.07,.006),(0,-.28,0),.002);box(S,lens,hb+V((.129,0,.022)),(.012,.075,.024),(0,.25,0),.005)
# wrist strap
patch(S,bk,[[hb+V((-.03,.012,-.02)),hb+V((-.036,.012,-.10)),hb+V((-.032,.012,-.18))],[hb+V((-.03,-.012,-.02)),hb+V((-.036,-.012,-.10)),hb+V((-.032,-.012,-.18))]],4,2,.003);box(S,org,hb+V((-.0365,0,-.115)),(.0015,.013,.09),(0,-.04,0),0)
# cable from stem to deck
tube(B,bk,[(.355,.022,.47),(.385,.05,.42),(.33,.066,.33),(.262,.066,.23)],.0035,6,6)
if CF.get('lamps'):   # two round lamps low on the neck and light strips along the deck
  for sy in(1,-1):
    cyl(B,bk,(.395,sy*.040,.425),(.440,sy*.040,.418),.030,n=24);cyl(B,lens,(.440,sy*.040,.418),(.444,sy*.040,.4175),.024,n=24);box(B,org,((x0+x1)/2,sy*(w+.003),z0+.012),(x1-x0-.06,.004,.007),bev=.001)
if CF.get('struts'):   # a second pair of tubes braces the tall stem
  for sy in(1,-1):cyl(S,org,at(.04,.034,sy*.030),at(L*.62,.022,sy*.012),.0095,n=14);cyl(S,bkm,at(.02,.034,sy*.030),at(.06,.034,sy*.030),.014,n=14)
  box(S,bkm,at(L*.62,.012),(.045,.050,.030),rot,.005)
for P in(B,S,A,C,X,Y):P.build()
for s,nm in((1,'gripL'),(-1,'gripR')):empty(nm,tuple(bt(hb+V((-.030,s*.285,.02)))),steer)
empty('footL',tuple(bt((.06,.035,z1+.01))),body);empty('footR',tuple(bt((-.15,-.035,z1+.01))),body);empty('head',tuple(bt(hb+V((.14,0,.02)))),steer);empty('tail',tuple(bt((-.42,0,.33))),body)
export(f'public/models/{ID}.glb')
print('tris',sum(len(p.vertices)-2 for o in bpy.data.objects if o.type=='MESH' for p in o.data.polygons))
if len(sys.argv)>2:render('/tmp/ref/'+ID,[((.15,3.2,.7),(0,0,.58),52),((-1.7,1.6,1.25),(0,0,.5),55)])
