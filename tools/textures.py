import numpy as np
from PIL import Image,ImageFilter
from scipy.ndimage import gaussian_filter
O='public/tex/';E='/tmp/ext/'
r=np.random.default_rng(5)
G=lambda a,s:gaussian_filter(a,s,mode='wrap')
def fbm(S,ss,seed=0,ani=None):
  q=np.random.default_rng(seed);o=np.zeros((S,S))
  for s,w in ss:
    n=G(q.normal(size=(S,S)),(s*ani[0],s*ani[1]) if ani else s);o+=n/n.std()*w
  return o
def nm(h,s,rough=None):
  dx=(np.roll(h,-1,1)-np.roll(h,1,1))/2;dy=(np.roll(h,-1,0)-np.roll(h,1,0))/2;n=np.dstack([-dx*s,dy*s,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True);return n*.5+.5
def sv(a,n,q=88):
  a=np.asarray(a);a=a if a.dtype==np.uint8 else (a.clip(0,1)*255).astype('u1');Image.fromarray(a).save(O+n+'.webp',quality=q,method=4)
col=lambda c,v:np.array(c)[None,None]*v[...,None]
S=1024
im=lambda p,s=S:np.asarray(Image.open(E+p).convert('RGB').resize((s,s),Image.LANCZOS)).astype(float)/255
def flat(a,s=120):  # remove large-scale brightness so tiling is invisible
  l=a.mean(2);return (a*(l.mean()/G(l,s))[...,None]).clip(0,1)
# ---- terrain layers: 0 lawn 1 meadow 2 forest floor 3 rock 4 dirt/gravel 5 asphalt
g=flat(im('bab/textures/grass.png'));sv((g*[1.0,1.0,.86]),'g0');sv(nm(G(g.mean(2),.8),5),'g0n')
m=flat(im('t3d/project/demo/assets/textures/ground037_alb_ht.png'));m=.62*m+.38*np.roll(g,300,0)*1.1;sv(m,'g1');sv(np.asarray(Image.open(E+'t3d/project/demo/assets/textures/ground037_nrm_rgh.png').convert('RGB')),'g1n')
d=flat(im('bab/textures/dirt.jpg'));f=d*[.62,.60,.62];lh=np.zeros((S,S));
q=np.random.default_rng(9)
yy,xx=np.mgrid[-14:15,-14:15]
for i in range(5200):  # fallen beech leaves
  a=q.uniform(0,6.28);l=q.uniform(5,10);u=(xx*np.cos(a)+yy*np.sin(a))/l;v=(-xx*np.sin(a)+yy*np.cos(a))/(l*.5);k=(np.abs(v)<(1-u*u))&(np.abs(u)<1);x,y=q.integers(0,S,2);Y=(yy+y)%S;X=(xx+x)%S;c=np.array([(.46,.28,.14),(.36,.22,.12),(.54,.37,.19),(.30,.21,.13),(.33,.33,.14)][q.integers(5)])*q.uniform(.7,1.1);sh=(1-.35*np.abs(v))[k];f[Y[k],X[k]]=c*sh[:,None];lh[Y[k],X[k]]=i*.0001+.5+.3*sh
sv(f,'g2');sv(nm(G(lh+d.mean(2)*.5,.7),3.5),'g2n')
R=im('t3d/project/demo/assets/textures/rock023_alb_ht.png');R=flat(R,160);R=.35+(R-R.mean())*1.15+.21;R=R*np.array([1.0,.985,.94]);R*=(1+.10*fbm(S,[(60,1),(20,.5)],4))[...,None];sv(R,'g3');sv(np.asarray(Image.open(E+'t3d/project/demo/assets/textures/rock023_nrm_rgh.png').convert('RGB')),'g3n')
k=flat(im('bab/textures/rockyGround_basecolor.png'));k=k*.82*(1+.06*fbm(S,[(40,1)],8))[...,None];sv(k*[1,.96,.88],'g4');sv(np.asarray(Image.open(E+'bab/textures/rockyGround_normal.png').convert('RGB')),'g4n')
a=np.zeros((S,S));stones=fbm(S,[(1.3,1),(2.6,.8)],11);big=fbm(S,[(80,1),(25,.5)],12);v=.30+.055*stones+.022*big;cr=np.abs(fbm(S,[(46,1),(12,.22)],13));crk=np.exp(-(cr/.012)**2)*(fbm(S,[(90,1)],14)>.2);v-=crk*.13;patch=G((fbm(S,[(70,1)],15)>1.5).astype(float),1.5);v=v*(1-.16*patch);sv(col([1,.995,.98],v),'g5');sv(nm(stones*.5-crk*2.2,1.3),'g5n')
# ---- buildings
T=512
h=fbm(T,[(1.2,1),(3,.8),(9,.5)],21);w=fbm(T,[(60,1),(22,.6)],22);dr=fbm(T,[(5,1)],23,(12,1));sv(col([1,.995,.985],.90+.025*w+.018*h-.02*dr.clip(0,3)),'plaster');sv(nm(h,.55),'plaster_n')
# roof tiles 8x8 per tile image: interlocking pan tile
y,x=np.mgrid[0:T,0:T]/T;nx,ny=8,6;u=(x*nx)%1;v=(y*ny)%1;row=np.floor(y*ny);prof=np.where(u<.38,np.sin(u/.38*np.pi)*.85,.18*np.sin((u-.38)/.62*np.pi)*-1);hh=prof*.55+v*.75;lip=np.exp(-((v-.97)/.03)**2)*.2
id_=(np.floor(x*nx)*7+row*13)%48;rv=np.random.default_rng(2).normal(size=48)[id_.astype(int)];gr=fbm(T,[(1,1),(4,1)],31);dt=fbm(T,[(30,1),(12,.6)],32)
al=.80+.05*rv+.03*gr+.05*dt+.10*prof-.42*np.exp(-(v/.07)**2)-.10*np.exp(-((u-.42)/.05)**2);sv(col([1,.98,.95],al),'tiles');sv(nm(G(hh+lip,.8),9),'tiles_n')
# trapezoid sheet
u=(x*6)%1;p=np.clip(np.minimum(np.clip((u-.1)/.12,0,1),np.clip((.62-u)/.12,0,1)),0,1);rst=fbm(T,[(18,1),(6,.7),(2,.4)],41);al=.82+.05*fbm(T,[(4,1)],42,(8,1))-.05*(1-p);c=col([1,1,1],al);rm=G((rst>1.15).astype(float),1.2);c=c*(1-rm[...,None]*.6)+np.array([.42,.22,.12])*rm[...,None]*.6;sv(c,'sheet');sv(nm(G(p,.8),6),'sheet_n')
# planks
n=6;u=x*n;pid=np.floor(u).astype(int);fu=u%1;gn=fbm(T,[(1.2,1),(3,.8)],51,(26,1));kn=fbm(T,[(9,1)],52,(5,1));tn=np.random.default_rng(5).uniform(.78,1.12,n)[pid];gap=np.exp(-(np.minimum(fu,1-fu)/.028)**2);al=(.72+.10*gn+.05*kn)*tn*(1-.72*gap);sv(col([1,.86,.68],al),'planks');sv(nm(gn*.35-gap*3,1.6),'planks_n')
# concrete, pavers
h=fbm(T,[(1,1),(3,1),(12,.8)],61);b=fbm(T,[(50,1),(16,.6)],62);sv(col([1,.99,.965],.66+.02*h+.045*b),'concrete');sv(nm(h,.6),'concrete_n')
u=(x*8+((y*8).astype(int)%2)*.5)%1;v=(y*8)%1;gp=np.exp(-(np.minimum(np.minimum(u,1-u),np.minimum(v,1-v))/.045)**2);pd=np.random.default_rng(6).uniform(.86,1.1,64)[(((x*8+((y*8).astype(int)%2)*.5).astype(int)%8)*8+(y*8).astype(int)%8)];sv(col([1,.97,.93],(.60+.03*h)*pd*(1-.5*gp)),'pavers');sv(nm(h*.3-gp*3.4,1.1),'pavers_n')
B=im('three/examples/textures/brick_diffuse.jpg',T);sv(B*1.05,'brick');sv(nm(G(B.mean(2),1)*6,1.2),'brick_n')
W=np.asarray(Image.open(E+'three/examples/textures/hardwood2_diffuse.jpg').convert('RGB').resize((1024,512))).astype(float)/255;sv(W*[.92,.86,.78],'parquet')
# window: curtains behind glass (albedo) 
c=np.zeros((256,256,3));y,x=np.mgrid[0:256,0:256]/256;fold=.5+.5*np.sin(x*70+np.sin(y*3)*1.2);cu=((x<.27+.05*np.sin(y*5))|(x>.73-.05*np.sin(y*5)));net=.30+.06*np.sin(x*180);c[:]=np.array([.10,.11,.12]);c+=net[...,None]*np.array([.55,.57,.6])*(y<.72)[...,None]*.8;c[cu]=((.38+.3*fold)[...,None]*np.array([.95,.90,.82]))[cu];c*=(1-.35*y)[...,None];sv(c,'curtain')
# cloth
y,x=np.mgrid[0:256,0:256];kn=np.sin((x+((y//4)%2)*4)*np.pi/4)*np.abs(np.sin(y*np.pi/8));sv(nm(kn+.4*np.random.default_rng(1).normal(size=(256,256)),.5),'knit_n');tw=np.sin((x+y)*np.pi/3);sv(nm(tw+.5*np.random.default_rng(1).normal(size=(256,256)),.35),'denim_n')
# ---- vegetation: beech bark, spruce bark, birch bark; leaf cards
for n,a,b in(('bark0','07','05'),('bark1','','09'),('bark2','','01')):
  sv(np.asarray(Image.open(E+f'ez/{b}.jpeg').convert('RGB').resize((512,512))),n)
for n,a in(('bark0','06'),('bark1','10'),('bark2','02')):sv(np.asarray(Image.open(E+f'ez/{a}.jpeg').convert('RGB').resize((512,512))),n+'_n')
def leaf(f,n,mul,s=1024,twigs=13,sc=.36,droop=0):
  """compose a whole branch spray out of many small twigs so leaves are life sized"""
  i=Image.open(E+f'ez/{f}.png').convert('RGBA');i=i.crop(i.getbbox());W=max(i.size);q=Image.new('RGBA',(W,W));q.paste(i,((W-i.width)//2,W-i.height));K=int(s*sc);base=q.resize((K,K),Image.LANCZOS);o=Image.new('RGBA',(s,s));r=np.random.default_rng(3);D=ImageDraw.Draw(o);D.line([(s/2,s),(s/2,s*.25)],fill=(70,52,34,255),width=9)
  L=[]
  for k in range(twigs):
    t=k/(twigs-1);side=1 if k%2 else -1;y=s*(.93-.62*t);an=-side*(74-46*t)+r.uniform(-9,9);ln=s*(.30*np.sin(np.pi*min(1,t*.75+.22)))*r.uniform(.55,1)
    x0,y0=s/2,y;dx,dy=np.sin(np.radians(-an))*ln,-np.cos(np.radians(an))*ln*.8;D.line([(x0,y0),(x0+dx,y0+dy)],fill=(74,56,36,255),width=4)
    for m in((.45,1.) if f!='19' else (.2,.6,1.)):L.append((x0+dx*m,y0+dy*m,an*(.6+.4*m)+r.uniform(-14,14),r.uniform(.7,1.0)))
  L.append((s/2,s*.34,0,1))
  for x,y,an,k in L:
    b=base.resize((int(K*k),)*2);b=Image.fromarray((np.asarray(b)*np.array([*(np.ones(3)*r.uniform(.72,1.08)),1])).clip(0,255).astype('u1'));t=Image.new('RGBA',(2*K,2*K));t.paste(b,(K-b.width//2,K-b.height));t=t.rotate(an,center=(K,K),resample=Image.BICUBIC)
    q=Image.new('RGBA',(s,s));q.paste(t,(int(x-K),int(y-K)));o=Image.alpha_composite(o,q)
  a=np.asarray(o.resize((512,512),Image.LANCZOS)).astype(float)/255;c=a[...,:3]*mul;al=a[...,3];bl=c*al[...,None];w=al.copy()
  for sg in(2,6,20,60):
    B=np.dstack([gaussian_filter(c[...,j]*al,sg) for j in range(3)]);A=gaussian_filter(al,sg)[...,None];k=(w<.5);f_=B/np.maximum(A,1e-4);ok=(A[...,0]>1e-3)&k;bl[ok]=f_[ok];w[ok]=1
  bl[al>.5]=c[al>.5];Image.fromarray((np.dstack([bl.clip(0,1),al])*255).astype('u1')).save(O+n+'.webp',quality=90,exact=True)
from PIL import ImageDraw
leaf('18','leaf0',[.80,.80,.72]);leaf('16','leaf2',[1.0,1.0,.72]);leaf('19','leaf1',[.50,.60,.54],twigs=15,sc=.40)
# grass blades card
gc=np.zeros((256,256,4));q=np.random.default_rng(4);y,x=np.mgrid[0:256,0:256];gc[...,:3]=(.30,.40,.13)
for i in range(95):
  x0=q.uniform(20,236);ht=q.uniform(110,250);bend=q.uniform(-60,60);wd=q.uniform(1.2,2.6);t=(255-y)/ht;cx=x0+bend*t**2;w=wd*(1-t).clip(0,1)**.7;k=(np.abs(x-cx)<w)&(t<=1);tn=q.uniform(.75,1.15);dry=q.random()<.16;c=np.array((.56,.50,.26) if dry else (.30,.43,.13))*tn;gc[k,:3]=(c*(.45+.75*t[...,None]))[k];gc[k,3]=1
Image.fromarray((gc.clip(0,1)*255).astype('u1')).save(O+'grass.webp',quality=92,exact=True)
# seamless noise for shaders
z=[fbm(256,[(3,.5),(8,.8),(24,1)],s) for s in(71,72,73)];sv(np.dstack([(q-q.min())/(q.max()-q.min()) for q in z]),'noise',95)
