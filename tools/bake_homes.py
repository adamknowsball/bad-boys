"""Finds every family house that can be swapped for the player's home, and where exactly it goes.
Reads public/world, writes public/world/homes.json: [house x, house z, home x, home z, angle, floor height, drive points, removed buildings]"""
import json,math,gzip,collections
import numpy as np
from PIL import Image
from shapely.geometry import Polygon,LineString,Point,box
from shapely.strtree import STRtree
from shapely import affinity
D='public/world/';W=json.load(open(D+'world.json'));X0,Z0,NX,NZ,ST=W['x0'],W['z0'],W['nx'],W['nz'],W['step']
b=np.frombuffer(gzip.decompress(open(D+'height.bin','rb').read()),'u1');n=NX*NZ;d=(b[:n].astype(np.int64)|b[n:].astype(np.int64)<<8).reshape(NZ,NX);d=np.where(d>32767,d-65536,d)
s0=np.cumsum(d[:,0]);d[:,0]=s0;H=(np.cumsum(d,axis=1)&0xffff)/100.
sd=np.asarray(Image.open(D+'sdf.png')).astype(float);m2=np.asarray(Image.open(D+'mask2.png')).astype(float);px=W['sx']/sd.shape[1];dec=lambda v:(v-128)/14
def at(F,x,z):return F[min(F.shape[0]-1,max(0,int((z-Z0)/px))),min(F.shape[1]-1,max(0,int((x-X0)/px)))]
def h(x,z):
  u=(np.asarray(x)-X0)/ST;v=(np.asarray(z)-Z0)/ST;i=np.clip(u.astype(int),0,NX-2);j=np.clip(v.astype(int),0,NZ-2);a=u-i;c=v-j
  return H[j,i]*(1-a)*(1-c)+H[j,i+1]*a*(1-c)+H[j+1,i]*(1-a)*c+H[j+1,i+1]*a*c
def rect(x,z,w,d,a,u0=0,v0=0):
  c,s=math.cos(a),math.sin(a);return Polygon([(x+(u+u0)*c-(v+v0)*s,z+(u+u0)*s+(v+v0)*c) for u,v in((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2))])
vil=lambda b:b['x']>-1520 and -1536<b['z']<1520  # there the houses are drawn as plain rectangles
BL=W['buildings'];P=[Polygon(b['poly']).buffer(0) if b.get('poly') and not vil(b) else rect(b['x'],b['z'],b['w'],b['d'],b['a']) for b in BL];T=STRtree(P)
CAR={'tertiary','unclassified','residential','service','primary','secondary','living_street'}
roads=[(LineString(r['pts']),r) for r in W['roads'] if len(r['pts'])>1];RT=STRtree([r[0] for r in roads]);cars=[r for r in roads if r[1]['c'] in CAR];CT=STRtree([r[0] for r in cars])
rail=[LineString(r) for r in W['rail'] if len(r)>1];piers=[LineString([(p[0],p[1]) for p in m['pts']]).buffer(9) for m in W['motorway'] if len(m['pts'])>1]
HOUSE={None,'house','detached','semidetached_house','presbytery','residential','cabin','yes','terrace','bungalow'}
def family(b):return b.get('c') in HOUSE and not b.get('n') and 62<=b['A']<=330 and (b.get('f') or 1)<=3 and b['w']<30
SMALL=lambda b:b['A']<60 and b.get('c') not in('house','detached') and not b.get('n')
HW,HD=26.0,13.3      # house with eaves
def fits(b,i,x,z,a):
  R=rect(x,z,HW,HD,a);gone=[]
  for k in T.query(R.buffer(.8)):
    if k==i or P[k].distance(R)>.8:continue
    if SMALL(BL[k]):gone.append(int(k));continue
    return None
  g2=rect(x,z,6.5,5.5,a,-9.2,-9.0)
  for k in T.query(g2):
    if k!=i and k not in gone and P[k].intersects(g2):
      if SMALL(BL[k]):gone.append(int(k))
      else:return None
  door=rect(x,z,2.6,3.2,a,-5,-8)
  for k in T.query(door):
    if k!=i and k not in gone and P[k].intersects(door):
      if SMALL(BL[k]):gone.append(int(k))
      else:return None
  if len(gone)>4:return None
  for k in RT.query(R.buffer(4)):
    l,r=roads[k]
    if l.distance(R)<r['w']/2+(1.0 if r['p'] else .4):return None
  if any(l.distance(R)<7 for l in rail) or any(q.intersects(R) for q in piers):return None
  c,s=math.cos(a),math.sin(a);q=[(x+u*c-v*s,z+u*s+v*c) for u in(-13,-6.5,0,6.5,13) for v in(-9.5,-6.5,0,6.5)]
  # keep out of water; only the points in front of the house (every 4th) may touch a street
  if any(dec(at(m2[...,0],*p))<2.5 or dec(at(sd[...,0],*p))<(-9 if k%4==0 else .3) for k,p in enumerate(q)):return None
  y=h(np.array([p[0] for p in q]),np.array([p[1] for p in q]))
  if y.max()-y.min()>4.2:return None
  # drive from the garage door to the closest road
  e0=(x-9.5*c+6.6*s,z-9.5*s-6.6*c);e1=(x-9.5*c+10.6*s,z-9.5*s-10.6*c)
  best=None;pt=Point(e1);keep=[P[k] for k in T.query(pt.buffer(48)) if k!=i and k not in gone]
  for k in CT.query(pt.buffer(48)):
    l,r=cars[k];o=l.interpolate(l.project(pt));L=o.distance(pt)
    if L>45:continue
    ln=LineString([e0,e1,(o.x,o.y)]) if L>.5 else LineString([e0,e1])
    if ln.length<1:continue
    # the drive must leave forwards, not through the house
    if L>2 and LineString([e1,(o.x,o.y)]).intersects(R.buffer(.3)):continue
    cor=ln.buffer(1.7)
    if any(q.intersects(cor) for q in keep):continue
    if any(q.crosses(ln) for q in rail):continue
    m=[ln.interpolate(t) for t in np.linspace(0,ln.length,8)]
    if any(dec(at(m2[...,0],p.x,p.y))<1.6 for p in m):continue
    yy=h(np.array([p.x for p in m]),np.array([p.y for p in m]));
    if abs(np.diff(yy)).max()/(ln.length/7)>.33:continue
    if best is None or ln.length<best[0]:best=(ln.length,ln)
  if best is None:return None
  return gone,best[1],float(np.median(y)),float(y.max()-y.min()),best[0]
out=[];why=collections.Counter()
for i,b in enumerate(BL):
  if not family(b):continue
  why['family']+=1
  if not(X0+60<b['x']<X0+W['sx']-60 and Z0+60<b['z']<Z0+W['sz']-60):continue
  best=None
  c0,s0=math.cos(b['a']),math.sin(b['a'])
  for du,dv in sorted([(u,v) for u in range(-12,13,2) for v in range(-12,13,2)],key=lambda q:q[0]**2+q[1]**2):
    sh=math.hypot(du,dv)
    if best and sh>best[0]:break
    x=b['x']+du*c0-dv*s0;z=b['z']+du*s0+dv*c0
    for k in range(4):
      a=b['a']+k*math.pi/2;f=fits(b,i,x,z,a)
      if f:
        sc=sh+f[4]*.12+len(f[0])*.6+f[3]*.8
        if best is None or sc<best[0]:best=(sc,x,z,a,f)
  if best:
    _,x,z,a,(gone,ln,y,_,_)=best;why['fit']+=1
    out.append([b['x'],b['z'],round(x,2),round(z,2),round(math.atan2(math.sin(a),math.cos(a)),4),round(y,2),[[round(p,2) for p in q] for q in ln.coords],[i]+gone])
  else:out.append([b['x'],b['z']])
json.dump(out,open(D+'homes.json','w'),separators=(',',':'));print(why,sum(len(o)>2 and o[0]>-1520 and o[1]<1520 for o in out),'in Zaskalie of',sum(o[0]>-1520 and o[1]<1520 for o in out))
