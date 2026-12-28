import sys,os;sys.path.insert(0,os.path.dirname(__file__));from bl import *
reset()
paint=mat('paint',(.75,.76,.78),.3,.35,.8);gl=mat('carglass',(.03,.04,.045),0,.05,.6);bk=mat('black',(.04,.04,.045),0,.6);al=mat('alloy',(.68,.69,.71),1,.3);rub=mat('tyre',(.04,.04,.042),0,.9);hl=mat('headlight',(.92,.94,.96),.2,.08,.8,emit=(1,.95,.85),es=.5);tl=mat('tail',(.55,.02,.03),0,.15,.6,emit=(1,.03,.02),es=.35);pl=mat('white',(.9,.9,.9),0,.4)
root=empty('car');body=empty('body',(0,0,0),root);B=Part(body)
# hatchback, x forward. stations: x, half width at belt, sill z, belt z, roof z, roof half width
ST=[(-2.02,.70,.42,.80,.86,.62),(-1.98,.80,.32,.90,1.10,.62),(-1.80,.85,.26,.94,1.36,.60),(-1.35,.875,.22,.95,1.46,.60),(-.70,.885,.20,.94,1.49,.61),(-.05,.885,.20,.93,1.48,.61),(.42,.880,.20,.92,1.36,.60),(.86,.875,.20,.91,1.02,.63),(1.02,.870,.21,.90,.945,.66),(1.45,.855,.23,.84,.875,.62),(1.80,.80,.27,.74,.77,.55),(1.98,.70,.34,.62,.64,.46),(2.03,.60,.42,.54,.55,.40)]
def sec(s):
  x,w,z0,zb,zr,wr=s;return [V((x,q[0],q[1])) for q in [(w*.86,z0),(w*.985,z0+.06),(w*1.0,z0+(zb-z0)*.45),(w*.985,z0+(zb-z0)*.80),(w*.945,zb),(wr+(w*.945-wr)*.45,zb+(zr-zb)*.52),(wr,zr-.035*(zr-zb>.1)),(wr*.72,zr+.0),(0,zr+.02)]]
rows=[sec(s) for s in ST];nu=5;nv=4
R=[cr(r,nu) for r in rows];Cc=[cr([r[i] for r in R],nv) for i in range(len(R[0]))];n=len(Cc);m=len(Cc[0])
wh=[(1.24,.0),(-1.26,.0)];Rw=.315
v=[Cc[i][j] for i in range(n) for j in range(m)];pf=[];gf=[];bf=[]
def reg(p,i,j):
  for wx,_ in wh:
    if math.hypot(p.x-wx,p.z-.31)<.375 and i<nu*3.2:return None
  zone=i/nu
  if 4.15<zone<5.9 and -1.62<p.x<.55 and not(-.28<p.x<-.20) and not(-1.30<p.x<-1.20):return gf
  if zone>=6.0 and (.44<p.x<.90 ):return gf
  if zone>=6.0 and (-1.97<p.x<-1.80):return gf
  if zone<.95:return bf
  return pf
for i in range(n-1):
  for j in range(m-1):
    q=(i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j);p=sum((v[k] for k in q),V((0,0,0)))/4;t=reg(p,i,j)
    if t is not None:t.append(q)
for M_,F in((paint,pf),(gl,gf),(bk,bf)):B.add(M_,v,F,mirror=True)
box(B,bk,(0,0,.40),(3.5,1.45,.35),bev=0);box(B,bk,(-.35,0,.80),(2.3,1.45,.5),bev=.05)
for s in(1,-1):
  for wx,_ in wh:
    o=[]
    for k in range(17):
      a=math.pi*k/16;o.append(a)
    G=[[V((wx+math.cos(a)*.345,s*.880,.31+math.sin(a)*.345)) for a in o],[V((wx+math.cos(a)*.455,s*.893,.31+math.sin(a)*.445)) for a in o]];patch(B,bk,G if s<0 else [g[::-1] for g in G],1,1,.03)
  box(B,paint,(.36,s*.99,.98),(.11,.17,.12),(0,0,0),.03);box(B,gl,(.305,s*.99,.98),(.008,.14,.09),(0,0,0),.002)
  for x in(-.02,-.98):box(B,bk,(x,s*.885,.80),(.15,.02,.025),bev=.006)
  patch(B,hl,[[V((1.965,s*.42,.66)),V((1.90,s*.62,.68)),V((1.74,s*.775,.70))],[V((2.00,s*.44,.56)),V((1.945,s*.65,.57)),V((1.80,s*.80,.60))]][::(1 if s>0 else -1)],3,3,.02)
  patch(B,tl,[[V((-2.005,s*.52,.92)),V((-1.985,s*.70,.93)),V((-1.90,s*.825,.94))],[V((-2.045,s*.52,.78)),V((-2.03,s*.72,.79)),V((-1.94,s*.845,.80))]][::(-1 if s>0 else 1)],3,3,.02)
box(B,bk,(2.0,0,.48),(.10,.9,.12),bev=.02);box(B,bk,(1.99,0,.62),(.08,.62,.05),bev=.01);box(B,pl,(2.055,0,.46),(.01,.52,.11),bev=.002);box(B,pl,(-2.055,0,.62),(.01,.52,.11),bev=.002);box(B,bk,(-2.02,0,.44),(.10,1.3,.16),bev=.03)
Wh=[]
for nm,x,s in(('w0',1.24,1),('w1',1.24,-1),('w2',-1.26,1),('w3',-1.26,-1)):
  e=empty(nm,(x,s*.78,Rw),root);P=Part(e);c=V((x,s*.78,Rw));lathe(P,rub,[(.20,-.09),(.29,-.10),(.312,-.075),(.315,0),(.312,.075),(.29,.10),(.20,.09)],c,(0,1,0),40);lathe(P,al,[(.215,s*.09),(.205,s*.097),(.195,s*.085),(.19,-s*.06)],c,(0,1,0),40);lathe(P,bk,[(0,s*.02),(.19,s*.02)],c,(0,1,0),24)
  for i in range(5):
    a=i*1.2566;tube(P,al,[c+V((0,s*.075,0)),c+V((math.cos(a)*.10,s*.082,math.sin(a)*.10)),c+V((math.cos(a)*.198,s*.088,math.sin(a)*.198))],[.030,.024,.028],8,3)
  cyl(P,al,c+V((0,s*.06,0)),c+V((0,s*.092,0)),.04);Wh.append(P)
for P in[B]+Wh:P.build()
export('public/models/car.glb');print('tris',sum(len(p.vertices)-2 for o in bpy.data.objects if o.type=='MESH' for p in o.data.polygons))
if len(sys.argv)>1:render('/tmp/ref/car',[((4.2,-4.6,1.9),(0,0,.65),42)],samples=12,target=(0,0,.7))
