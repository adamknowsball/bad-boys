"""Asphalt textures: road.webp (close-up aggregate, 1.6 m tile), road_n.webp (normal xy + height), road_d.webp (12 m tile: R cracks, G repair patches, B stains)."""
import numpy as np,os
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,distance_transform_edt
from PIL import Image,ImageDraw
OUT=os.path.join(os.path.dirname(__file__),'../public/tex/');S=1024;R=np.random.default_rng(7);w='wrap'
def stones(n,rmin,rmax):
  p=R.random((n,2))*S;t=cKDTree(p,boxsize=S);y,x=np.mgrid[:S,:S]+.5;d,i=t.query(np.c_[x.ravel(),y.ravel()],k=2,workers=-1)
  r=R.uniform(rmin,rmax,n)[i[:,0]];h=np.clip((d[:,1]-d[:,0])/r,0,1).reshape(S,S);return h,i[:,0].reshape(S,S)
h1,i1=stones(26000,2.5,5.0);h2,i2=stones(90000,1.2,2.6)
big=R.random(26000)[i1]<.55
H=np.where(big,.35+.65*h1**.6,.30*h2**.7)+gaussian_filter(R.normal(0,1,(S,S)),1,mode=w)*.12
H=gaussian_filter(H,.6,mode=w)
tone=R.normal(0,1,26000)[i1];hue=R.random(26000)[i1]
v=.215+np.where(big,.055+.030*tone,.0)*np.clip(h1*2,0,1)-.075*(1-np.clip(H*2.2,0,1))+gaussian_filter(R.normal(0,1,(S,S)),14,mode=w)*.16
v=np.clip(v,.05,.55);c=np.dstack([v*1.02,v*1.0,v*.965]);w1=(big&(hue<.05))[...,None];c=np.where(w1,c*[1.28,1.18,1.02],c);w2=(big&(hue>.94))[...,None];c=np.where(w2,c*[.88,.95,1.08],c)
s=np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
Image.fromarray((s.clip(0,1)*255).astype('u1')).save(OUT+'road.webp',quality=88)
gx=np.roll(H,1,1)-np.roll(H,-1,1);gy=np.roll(H,1,0)-np.roll(H,-1,0);k=1.5
n=np.dstack([gx*k,gy*k,np.ones_like(H)]);n/=np.linalg.norm(n,axis=2,keepdims=True);n=(n*.5+.5);n[...,2]=np.clip(H,0,1)
Image.fromarray((n*255).astype('u1')).save(OUT+'road_n.webp',quality=90)
# large detail, drawn 3x3 for wrapping
def wrapd(f):
  im=Image.new('L',(S,S));d=ImageDraw.Draw(im)
  for a in(-S,0,S):
    for b in(-S,0,S):f(d,a,b)
  return np.asarray(im)/255.
def walk(x,y,a,L,wob,br):
  o=[];st=[(x,y,a,L)]
  while st:
    x,y,a,L=st.pop();P=[(x,y)]
    for q in range(int(L/5)):
      a+=R.normal(0,wob);x+=np.cos(a)*5;y+=np.sin(a)*5;P.append((x,y))
      if R.random()<br and L>60:st.append((x,y,a+R.choice([-1,1])*R.uniform(.5,1.3),L*.35))
    o.append(P)
  return o
C=[]
for q in range(9):C+=[(p,2) for p in walk(*R.random(2)*S,R.uniform(0,6.3),R.uniform(180,520),.22,.035)]
for q in range(26):C+=[(p,1) for p in walk(*R.random(2)*S,R.uniform(0,6.3),R.uniform(60,220),.35,.05)]
# crocodile areas
for q in range(3):
  cx,cy=R.random(2)*S;rad=R.uniform(45,85)
  for j in range(34):
    a=R.uniform(0,6.3);r=rad*np.sqrt(R.random());C+=[(p,1) for p in walk(cx+np.cos(a)*r,cy+np.sin(a)*r,R.uniform(0,6.3),R.uniform(20,60),.5,.1)]
crk=wrapd(lambda d,a,b:[d.line([(x+a,y+b) for x,y in p],fill=255,width=wd) for p,wd in C]);crk=np.clip(gaussian_filter(crk,.6,mode=w)*1.3,0,1)
PT=[]
for q in range(5):
  cx,cy=R.random(2)*S;W,L=R.uniform(60,130),R.uniform(90,240);an=R.uniform(-.1,.1)+R.choice([0,np.pi/2]);PT.append([(cx+u*W/2*np.cos(an)-v*L/2*np.sin(an)+R.normal(0,2),cy+u*W/2*np.sin(an)+v*L/2*np.cos(an)+R.normal(0,2)) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))])
pt=wrapd(lambda d,a,b:[d.polygon([(x+a,y+b) for x,y in p],fill=255) for p in PT]);rim=np.clip(gaussian_filter(pt,1.5,mode=w)*4*(1-gaussian_filter(pt,1.5,mode=w)),0,1)
g=np.clip(pt*.6+rim*.4,0,1)
st=gaussian_filter(R.normal(0,1,(S,S)),22,mode=w);st=(st-st.min())/np.ptp(st);dr=np.zeros((S,S))
for q in range(24):
  x,y=R.integers(0,S,2);dr[y,x]=R.uniform(150,900)
dr=np.clip(gaussian_filter(dr,5,mode=w),0,1);st=np.clip(st*.8+dr*.5,0,1)
Image.fromarray((np.dstack([crk*(1-pt*.8),g,st])*255).astype('u1')).save(OUT+'road_d.webp',quality=90)
a=Image.open(OUT+'road.webp');b=Image.open(OUT+'road_d.webp');q=Image.new('RGB',(1600,800));q.paste(a.crop((0,0,800,800)),(0,0));q.paste(b.resize((800,800)),(800,0));q.save('/tmp/tx/road.jpg')
