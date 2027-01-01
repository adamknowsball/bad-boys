"""Bakes real map data (Overture/OSM vectors + terrain tiles in /tmp/geo) into public/world.
One map: Zaskalie in the east, the gorge, Povazska Tepla and Povazska Bystrica in the west, Udica in the north-west.
Origin is Zaskalie, x east, z south, metres. West of TX is the town zone."""
import json,math,gzip,sys
import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import map_coordinates,gaussian_filter,distance_transform_edt,gaussian_filter1d,zoom
from scipy.spatial import cKDTree
from shapely.geometry import shape,Polygon,LineString,Point,box
from shapely.ops import unary_union
G='/tmp/geo/';OUT='public/world/'
X0,Z0,SX,SZ=-9216.,-4224.,10752.,12192.;STEP=2.;NX,NZ=int(SX/STEP)+1,int(SZ/STEP)+1;MW,MH=5376,6096;PX=SX/MW;TX=-2500.
LON0,LAT0=18.5140,49.1360;KX=111320*math.cos(math.radians(LAT0))*1.0015;KY=111210.
rng=np.random.default_rng(7)
def ll(lon,lat):return (lon-LON0)*KX,-(lat-LAT0)*KY
def inv(x,z):return LON0+np.asarray(x)/KX,LAT0-np.asarray(z)/KY
def tr(g):
  t,c=g['type'],g['coordinates']
  f=lambda r:[ll(*q[:2]) for q in r]
  if t=='Point':return shape({'type':t,'coordinates':ll(*c[:2])})
  if t=='LineString':return LineString(f(c))
  if t=='Polygon':return Polygon(f(c[0]),[f(r) for r in c[1:]]).buffer(0)
  if t=='MultiPolygon':return unary_union([Polygon(f(p[0]),[f(r) for r in p[1:]]).buffer(0) for p in c])
  return shape({'type':t,'coordinates':[f(r) for r in c]})
_c={}
def L(n):
  # four downloads that overlap: keep every feature once
  if n not in _c:
    o=[];seen=set()
    for d in('','pov/','ext/','udi/','sov/'):
      for f in json.load(open(G+d+n+'.json')):
        k=json.dumps(f['geom'])
        if k not in seen:seen.add(k);o.append((tr(f['geom']),f['p']))
    _c[n]=o
  return _c[n]
B=box(X0,Z0,X0+SX,Z0+SZ)
# ---------- height
H0=np.load(G+'big2/h.npy').astype(float)
axx=np.linspace(X0,X0+SX,NX);axz=np.linspace(Z0,Z0+SZ,NZ)
def tilepx(lon,lat,z,x0,y0):
  n=2**z;return((lon+180)/360*n-x0)*256,((1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n-y0)*256
X,Z=np.meshgrid(axx,axz)
lon,lat=inv(X,Z);px,py=tilepx(lon,lat,15,18056,11225)
H=map_coordinates(gaussian_filter(H0,3.0),[py-.5,px-.5],order=3,mode='nearest')
BASE=float(np.floor(H.min()))-20
def lines(g):
  return [l for l in (g.geoms if hasattr(g,'geoms') else [g]) if l.geom_type=='LineString' and l.length>1]
def smp(F,x,z):return map_coordinates(F,[(np.asarray(z)-Z0)/STEP,(np.asarray(x)-X0)/STEP],order=1,mode='nearest')
W={'primary':7.4,'primary_link':5.5,'trunk':7.4,'trunk_link':5.5,'secondary_link':5.,'tertiary_link':5.,'living_street':4.2,'pedestrian':4.5,'cycleway':2.2,'tertiary':5.6,'secondary':6.5,'unclassified':4.5,'residential':4.0,'service':3.2,'track':2.7,'path':1.1,'footway':1.4,'steps':1.4,'unknown':2.5}
roads=[]
for g,p in L('segment'):
  c=p.get('class')
  if c not in W: continue
  fl=[v for f in (p.get('road_flags') or []) for v in f['values']]
  if 'is_tunnel' in fl: continue
  for l in lines(g.intersection(B.buffer(30))):
    paved=c in('tertiary','secondary','unclassified','residential','primary','primary_link','trunk','trunk_link','secondary_link','tertiary_link','living_street','pedestrian','cycleway') or (c=='service')
    roads.append(dict(c=c,l=l,w=W[c],paved=paved,name=(p.get('names')or{}).get('primary')))
# ---------- game additions: home (fictional plot) and school (fictional) are placed on open land
waters=[l for g,p in L('water') if p.get('class') in('stream','canal') and not(g.centroid.x<TX and p.get('class')=='canal') for l in lines(g.intersection(B.buffer(30)))]
lakes=[g.intersection(B.buffer(20)) for g,p in L('water') if g.geom_type.endswith('Polygon') and g.area>600 and g.intersects(B) and g.centroid.x<TX]
bld=[(g,p) for g,p in L('building') if g.within(B.buffer(-20)) and g.area>9]
gorge_main=[r for r in roads if r['c']=='tertiary']
SITES=json.load(open('tools/sites.json'))
# extra roads for sites
for s in SITES['drives']:roads.append(dict(c='service',l=LineString(s['pts']),w=s['w'],paved=True,name=None))
for s in SITES.get('trails',[]):roads.append(dict(c='path',l=LineString(s['pts']),w=1.6,paved=False,name=s.get('name')))
def pad(x,z,w,d,a):
  c,s=math.cos(a),math.sin(a);return Polygon([(x+u*c-v*s,z+u*s+v*c) for u,v in((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2))])
pads=[(pad(*q['r']),q['name']) for q in SITES['pads']]
clear=unary_union([p.buffer(3) for p,_ in pads])
bld=[(g,p) for g,p in bld if not g.intersects(clear)]
# ---------- motocross track in Sverepec: our own line inside the real grounds, closed Catmull-Rom curve through mxtrack.json
def mxline():
  C=np.array(json.load(open('tools/mxtrack.json')),float);n=len(C);O=[]
  for i in range(n):
    p0,p1,p2,p3=C[i-1],C[i],C[(i+1)%n],C[(i+2)%n]
    for t in np.arange(0,1,.05):O.append(.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3))
  O=np.array(O+[O[0]]);s=np.r_[0,np.cumsum(np.hypot(*np.diff(O,axis=0).T))];m=int(round(s[-1]));d=np.linspace(0,s[-1],m,endpoint=False);return np.c_[np.interp(d,s,O[:,0]),np.interp(d,s,O[:,1])],s[-1]
NKC=next(g for g,p in L('land_use') if 'motocross' in json.dumps(p));MX,MXL=mxline();MXA=LineString(np.r_[MX,MX[:1]]);print('track',MXL)
# ---------- densify + smooth road profiles
def dens(l,st=2.0):
  n=max(2,int(l.length/st));d=np.linspace(0,l.length,n);return np.array([l.interpolate(t).coords[0] for t in d]),d
def smline(l):  # chaikin
  p=np.array(l.coords)
  for _ in range(2):
    if len(p)<3:break
    q=np.empty((2*len(p)-2,2));q[0]=p[0];q[-1]=p[-1];a,b=p[:-1],p[1:]
    q[1:-1:2]=(a*.25+b*.75)[:-1] ;q[2:-1:2]=(a*.75+b*.25)[1:]
    p=q
  return LineString(p)
for r in roads:r['l']=smline(r['l'])
print('roads',len(roads),'water',len(waters),'bld',len(bld))
order={'primary':0,'trunk':0,'primary_link':1,'trunk_link':1,'secondary_link':1,'tertiary_link':1,'living_street':1,'pedestrian':2,'cycleway':3,'tertiary':0,'secondary':0,'unclassified':1,'residential':1,'service':2,'track':3,'path':4,'footway':4,'steps':4,'unknown':4}
# gorge cliffs: rock follows real OSM cliff lines / bare_rock areas; walls rise next to road in both gorges
land=L('land')
rockpoly=[g for g,p in land if p.get('class') in('bare_rock','scree','rock') and g.geom_type.endswith('Polygon')]
cliffs=[l for g,p in land if p.get('class')=='cliff' for l in (lines(g) if not g.geom_type.endswith('Polygon') else [])]
NN=(NX,NZ);MM=(MW,MH)
def raster(gs,n,fill=1,w=None):
  im=Image.new('L',n);d=ImageDraw.Draw(im);k=n[0]/SX
  for g in gs:
    for q in (g.geoms if hasattr(g,'geoms') else [g]):
      if q.is_empty:continue
      if q.geom_type=='Polygon':
        d.polygon([((x-X0)*k,(z-Z0)*k) for x,z in q.exterior.coords],fill=fill)
        for i in q.interiors:d.polygon([((x-X0)*k,(z-Z0)*k) for x,z in i.coords],fill=0)
      elif q.geom_type=='LineString':d.line([((x-X0)*k,(z-Z0)*k) for x,z in q.coords],fill=fill,width=int(w or 1))
  return np.asarray(im)
# gorge walls -------------------------------------------------
tert=[r['l'] for r in roads if r['c'] in('tertiary','secondary')]
pts=np.concatenate([dens(l,1.)[0] for l in tert]);tree=cKDTree(pts)
def near(t,r,pts,k=1):  # nearest points, only asked where something is close
  m=np.zeros((NZ,NX),bool);j=((pts-[X0,Z0])/STEP).round().astype(int);j=j[(j[:,0]>=0)&(j[:,0]<NX)&(j[:,1]>=0)&(j[:,1]<NZ)];m[j[:,1],j[:,0]]=True
  m=(distance_transform_edt(~m)*STEP<r+3).ravel();q=np.nonzero(m)[0];d,i=t.query(np.c_[X.ravel()[q],Z.ravel()[q]],k=k,distance_upper_bound=r,workers=-1);return q,d,i
q_,d_,i_=near(tree,90,pts);dr=np.full(X.size,np.inf);ir=np.zeros(X.size,int);dr[q_]=d_;ir[q_]=i_
ok=np.isfinite(dr);roadh=np.full(X.size,0.);
Hs=gaussian_filter(H,6);ph=smp(Hs,pts[:,0],pts[:,1]);roadh[ok]=ph[ir[ok]]
dr=np.where(ok,dr,90).reshape(X.shape);roadh=roadh.reshape(X.shape)
def noise(scale,seed,oct=4):
  r=np.random.default_rng(seed);o=np.zeros((NZ,NX));a=1
  for k in range(oct):
    m=[max(4,int(q/scale*2**k)) for q in(SZ,SX)];g=r.normal(size=(min(m[0],NZ)+3,min(m[1],NX)+3))
    o+=a*map_coordinates(g,np.meshgrid(np.linspace(1,g.shape[0]-2,NZ),np.linspace(1,g.shape[1]-2,NX),indexing='ij'),order=3);a*=.5
  return o
n1=noise(40,1);n2=noise(12,2,3)
gmask=np.zeros_like(H)
for seg in SITES['gorges'].values():
  p0=np.array(seg['a']);p1=np.array(seg['b']);v=p1-p0;t=np.clip(((X-p0[0])*v[0]+(Z-p0[1])*v[1])/(v@v),0,1)
  d=np.hypot(X-p0[0]-t*v[0],Z-p0[1]-t*v[1]);gmask=np.maximum(gmask,seg['h']*np.clip((seg['r']-d)/(seg['r']*.45),0,1)*np.clip(np.minimum(t,1-t)*7+.12,0,1))
edge=8.5+3.2*n1.clip(-1.4,1.8)+1.2*n2
wall=1-np.exp(-np.clip(dr-edge,0,None)/7.0)
fall=np.exp(-np.clip(dr-34,0,None)/30)
Hwall=H+gmask*wall*fall*(1+.28*n1+.10*n2)
H=np.where(gmask>0,np.maximum(H,Hwall),H)
rockm=np.clip(gmask/18,0,1)*np.clip((dr-7)/4,0,1)*np.clip((62-dr)/18,0,1)
# natural detail
rp=gaussian_filter(raster(rockpoly,NN).astype(float),2)
if cliffs:
  cl=raster(cliffs,NN,w=5).astype(float);rp=np.maximum(rp,gaussian_filter(cl,2.2)*1.2)
rockm=np.maximum(rockm,rp.clip(0,1))
H+=rockm*(n2*1.3+n1*1.0)*np.clip((dr-7)/6,0,1)+n1*.35*np.clip((dr-6)/10,0,1)
# streams --------------------------------------------------
hw=np.zeros_like(H);dw=np.full(H.shape,60.)
wp=[];wh=[]
for l in waters:
  p,_=dens(l,1.5);y=gaussian_filter1d(smp(H,p[:,0],p[:,1]),10,mode='nearest')
  y=np.minimum.accumulate(y) if y[0]>=y[-1] else np.minimum.accumulate(y[::-1])[::-1]
  wp.append(p);wh.append(y)
WP=np.concatenate(wp);WY=np.concatenate(wh);q_,d_,i_=near(cKDTree(WP),60,WP);d=np.full(X.size,np.inf);i=np.zeros(X.size,int);d[q_]=d_;i[q_]=i_
f=np.isfinite(d);hw.ravel()[f]=WY[i[f]];dw=np.where(f,d,60).reshape(H.shape)
# river, canal and reservoir: flat water level per body, cut 2.6 m deep with sloped banks
LK=[]
for g in lakes:
  for q in (g.geoms if hasattr(g,'geoms') else [g]):
    if q.geom_type!='Polygon' or q.area<400:continue
    c=np.array(q.exterior.coords);LK.append(q)
if LK:
  lm=raster(LK,NN)>0;di=distance_transform_edt(lm)*STEP;do=distance_transform_edt(~lm)*STEP
  # water height: local minimum of the banks, heavily smoothed along the river
  from scipy.ndimage import minimum_filter
  lv=minimum_filter(gaussian_filter(H,2),25);nn=distance_transform_edt(~lm,return_distances=False,return_indices=True)
  v=np.where(lm,lv,0);wt=gaussian_filter(lm.astype(float),40);LV=gaussian_filter(v,40)/np.maximum(wt,1e-4);LV=LV[nn[0],nn[1]]
  H=np.where(lm,np.minimum(H,LV-np.clip(di/3,0,1)*2.6-.1),H);t=np.clip(do/14,0,1);t=t*t*(3-2*t);H=np.where(~lm&(do<14),np.maximum(H*t+(LV+.5)*(1-t),LV+.45*np.clip(do/3,0,1)),H)
bank=np.clip((dw-1.5)/4.5,0,1);bank=bank*bank*(3-2*bank)
H=np.where(dw<6.,(hw-1.25)*(1-bank)+H*bank,H)
# roads: each class carved from least to most important ----------
for lev in (4,3,2,1,0):
  rs=[r for r in roads if order[r['c']]==lev]
  if not rs:continue
  RP=[];RY=[];RW=[]
  for r in rs:
    p,_=dens(r['l'],1.5);sg={0:16,1:9,2:6,3:7,4:4}[lev]
    y=smp(gaussian_filter(H,2) if lev<2 and r is rs[0] else H,p[:,0],p[:,1])
    if LK and len(p)>3:   # bridges over the river keep the height of the banks
      il=smp(do,p[:,0],p[:,1])<9;
      if il.any() and not il.all():
        ix=np.arange(len(p));y=y.copy();y[il]=np.interp(ix[il],ix[~il],y[~il])+.6
    y=gaussian_filter1d(y,sg,mode='nearest');RP.append(p);RY.append(y+(.12 if lev<2 else 0));RW.append(np.full(len(p),r['w']/2))
  RP=np.concatenate(RP);RY=np.concatenate(RY);RW=np.concatenate(RW)
  Q_,dd,ii=near(cKDTree(RP),16,RP,4)
  g=np.isfinite(dd);w=np.where(g,1/(np.where(g,dd,1)+.05)**2,0);s=w.sum(1);m=s>0
  iy=np.where(g,ii,0);y=np.zeros(len(Q_));y[m]=((RY[iy]*w).sum(1)[m]/s[m]);half=RW[iy[:,0]]
  d0=np.where(m,dd[:,0],99);sh={0:1.4,1:1.0,2:.8,3:.5,4:.2}[lev];bl={0:6,1:4.5,2:3.5,3:3,4:1.5}[lev]
  bl=np.where(do.ravel()[Q_]<9,.6,bl) if LK else bl
  t=np.clip((d0-half-sh)/bl,0,1);t=t*t*(3-2*t)
  hh=H.ravel().copy();hh[Q_]=np.where(m,y*(1-t)+hh[Q_]*t,hh[Q_]);H=hh.reshape(H.shape)
# the motocross track gets its own smooth bed; the game lays the shaped dirt with the jumps on top of it
my=smp(gaussian_filter(H,2),MX[:,0],MX[:,1]);my=gaussian_filter1d(my,9,mode='wrap');Q_,dd,ii=near(cKDTree(MX),36,MX,3);g=np.isfinite(dd);w=np.where(g,1/(np.where(g,dd,1)+.1)**2,0);s=w.sum(1);m=s>0;y=np.zeros(len(Q_));y[m]=(my[np.where(g,ii,0)]*w).sum(1)[m]/s[m]
t=np.clip((np.where(m,dd[:,0],99)-7.5)/24,0,1);t=t*t*(3-2*t);hh=H.ravel().copy();hh[Q_]=np.where(m,(y-.35)*(1-t)+hh[Q_]*t,hh[Q_]);H=hh.reshape(H.shape)
for q in SITES.get('jumps',[]):  # dirt jumps: kicker, gap, landing (direction a, atan2(dz,dx))
  c,sn=math.cos(q['a']),math.sin(q['a']);u=(X-q['x'])*c+(Z-q['z'])*sn;v=-(X-q['x'])*sn+(Z-q['z'])*c;h=q['h'];L1=h*3.6;gap=2.6+h*1.6;L2=h*4.6
  up=np.where((u>-L1)&(u<=0),((u+L1)/L1)**1.5,0)+np.where((u>0)&(u<1.8),1-u/1.8,0)
  dn=np.where((u>gap-2)&(u<=gap),(u-gap+2)/2,0)+np.where((u>gap)&(u<gap+L2),(1+np.cos((u-gap)/L2*math.pi))/2,0)
  H+=h*np.maximum(up,dn*.85)*np.clip((2.6+h*.25-np.abs(v))/1.6,0,1)
# building pads -----------------------------------------------
OUTB=[]
allpads=[(g,None) for g,p in bld]+[(p,n) for p,n in pads]
padh={}
Hc=H.copy()
for k,(g,nm) in enumerate(allpads):
  a,b,c,d=g.bounds;r={'school':14,'home':7}.get(nm,3.2)
  i0,i1=int((a-r-X0)/STEP),int((c+r-X0)/STEP)+2;j0,j1=int((b-r-Z0)/STEP),int((d+r-Z0)/STEP)+2
  xs,zs=axx[i0:i1],axz[j0:j1];import shapely
  XX,ZZ=np.meshgrid(xs,zs);ds=shapely.distance(g,shapely.points(XX,ZZ))
  ins=ds<=1.5
  y=float(np.median(Hc[j0:j1,i0:i1][ins])) if ins.any() else float(smp(Hc,*g.centroid.coords[0]))
  if nm and nm in SITES.get('padh',{}):y=SITES['padh'][nm]
  padh[k]=y;t=np.clip((ds-1.2)/(r-1.2),0,1);t=t*t*(3-2*t)
  H[j0:j1,i0:i1]=y*(1-t)+H[j0:j1,i0:i1]*t
# ---------- masks (2048)
for v in 'X Z lon lat px py dr ir ok roadh Hs Hwall wall fall gmask edge n1 n2 hw dw d i f bank rockm_ lv nn v wt di hh up dn Hc dd ii w g t u rp cl'.split():
  if v in globals() and v!='rockm':del globals()[v]
import gc;gc.collect()
print('masks')
def sdf(rs,maxd=9.):
  if not rs:return np.full((MH,MW),maxd)
  x,z=np.meshgrid(X0+(np.arange(MW)+.5)*PX,Z0+(np.arange(MH)+.5)*PX);q=np.c_[x.ravel(),z.ravel()];out=np.full(MW*MH,99.)
  for w in sorted({r['w'] for r in rs}):
    P=np.concatenate([dens(r['l'],.6)[0] for r in rs if r['w']==w]);d,_=cKDTree(P).query(q,distance_upper_bound=16,workers=-1);out=np.minimum(out,np.where(np.isfinite(d),d,99)-w/2)
  return out.reshape(MH,MW)
enc=lambda d:np.clip(128+d*14,0,255).astype('u1')   # +-9 m
pav=sdf([r for r in roads if r['paved']]);trk=sdf([r for r in roads if r['c']=='track']);pth=sdf([r for r in roads if not r['paved'] and r['c']!='track'])
wat=sdf([dict(l=l,w=2.6) for l in waters])
if LK:
  m=raster(LK,MM);wat=np.minimum(wat,(distance_transform_edt(m==0)-distance_transform_edt(m))*PX)
hardpads=[p for p,n in pads if n in SITES['paved_pads']]
if 1:
  hardpads+=[g.buffer(0) for g,p in L('infrastructure') if p.get('class')=='parking' and g.geom_type.endswith('Polygon') and g.intersects(B) and g.centroid.x<TX]+[g for g,p in L('land_use') if p.get('class')=='pedestrian' and g.geom_type.endswith('Polygon') and g.intersects(B) and g.centroid.x<TX]
  hardpads=[g.difference(unary_union([b.buffer(.3) for b,_ in bld if b.intersects(g)])) for g in hardpads]
if hardpads:
  m=raster(hardpads,MM);sd=(distance_transform_edt(m==0)-distance_transform_edt(m))*PX;pav=np.minimum(pav,sd)
forest=[g for g,p in land if p.get('subtype')=='forest'];scrub=[g for g,p in land if p.get('class')=='scrub']
FR=raster(forest,MM).astype(float)
ld=[(g,p) for g,p in L('land_use')]
farm=raster([g for g,p in ld if p.get('class')=='farmland'],MM).astype(float);yard=raster([g for g,p in ld if p.get('class') in('residential','farmyard')],MM).astype(float)
bm=raster([g for g,n in allpads if n!='school'],MM);bd=distance_transform_edt(bm==0)*PX
yard=np.maximum(yard,(bd<14)*1.)
FR*=(bd>7)
fit=lambda F:np.asarray(Image.fromarray(F.astype('f4')).resize(MM,Image.BILINEAR))
rk=fit(rockm)
hz=fit(H);gy,gx_=np.gradient(gaussian_filter(hz,1),PX);slope=np.hypot(gx_,gy)
rk=np.maximum(rk*np.clip((slope-.35)/.5,0,1),np.clip((slope-1.05)/.35,0,1))
sf=lambda a,s=1.2:(gaussian_filter(a.astype(float),s).clip(0,1)*255).astype('u1')
Image.fromarray(np.dstack([enc(pav),enc(trk),enc(pth)])).save(OUT+'sdf.png')
Image.fromarray(np.dstack([sf(FR,1.5),sf(rk,.8),sf(farm,2)])).save(OUT+'mask.png')
Image.fromarray(np.dstack([enc(wat),sf(yard,4),sf(bd<.6,.7)])).save(OUT+'mask2.png')
# ---------- heights: delta coded uint16 cm*2
q=np.round((H-BASE)*100).clip(0,65535).astype(np.int32)
dl=np.diff(q,axis=1,prepend=0);dl[:,0]=np.diff(q[:,0],prepend=0)
u=(dl&0xffff).astype('<u2').tobytes();b=np.frombuffer(u,'u1');open(OUT+'height.bin','wb').write(gzip.compress(np.concatenate([b[0::2],b[1::2]]).tobytes(),9))
hN=lambda x,z:float(smp(H,[x],[z])[0])
# ---------- trees
print('trees')
f2=gaussian_filter(FR,1);trees=[]
cell=6.4;TS=5;tx,tz=np.meshgrid(np.arange(X0+4,X0+SX-4,cell),np.arange(Z0+4,Z0+SZ-4,cell));tx=tx+rng.uniform(-2.7,2.7,tx.shape);tz=tz+rng.uniform(-2.7,2.7,tz.shape);tx=tx.ravel().clip(X0+3,X0+SX-3);tz=tz.ravel().clip(Z0+3,Z0+SZ-3)
I=((tz-Z0)/PX).astype(int);J=((tx-X0)/PX).astype(int)
allr=np.minimum(np.minimum(pav,trk+.4),pth+.9)
pr=f2[I,J]*np.where(rk[I,J]>.35,.10,1)*np.where(tx<TX,.75,1)
# the empty hills between the villages in the north get fewer trees
pr=pr*np.where((tz<-1536)&(allr[I,J]>8.5)&(yard[I,J]<.5),.62,1)
keep=(rng.random(tx.size)<pr)&(allr[I,J]>1.9)&(wat[I,J]>.6)&(bd[I,J]>5)
con=noise(260,11,2);ci=(np.round((tz-Z0)/STEP).astype(int),np.round((tx-X0)/STEP).astype(int));alt=H[ci];conif=con[ci]+ (alt-520)/160
kind=np.where(conif+rng.normal(0,.45,tx.size)>.35,1,0)   # 1 spruce, 0 broadleaf (beech)
kind=np.where((kind==0)&(rng.random(tx.size)<.10),2,kind)     # 2 birch-like
for a in np.nonzero(keep)[0]:trees.append((tx[a],tz[a],kind[a],rng.uniform(.75,1.3)))
nf=len(trees)
# hedgerow / orchard / streamside / scrub trees outside forest
op=(FR[I,J]<.5)&(allr[I,J]>2.0)&(bd[I,J]>4.5)&(farm[I,J]<.5)
sc=raster(scrub,MM)[I,J]
pp=np.where(sc>0,.35,0)+np.where((wat[I,J]>.8)&(wat[I,J]<5),.38,0)+np.where((yard[I,J]>.5),.10,0)+.0035
for a in np.nonzero(op&(rng.random(tx.size)<pp))[0]:
  y=yard[I[a],J[a]]>.5;k=3 if y or rng.random()<.5 else int(rng.choice([0,2,4]));trees.append((tx[a],tz[a],k,rng.uniform(.6,1.1) if k!=4 else rng.uniform(.7,1.2)))
print('trees',nf,len(trees))
T=np.array(trees);T=T[shapely.distance(MXA,shapely.points(T[:,:2]))>9+T[:,3]*2];T=T[~shapely.contains_xy(clear.buffer(2),T[:,0],T[:,1])]
tb=np.zeros(len(T),dtype=[('x','<i2'),('z','<i2'),('k','u1'),('s','u1')]);tb['x']=np.round((T[:,0]-X0-SX/2)*TS);tb['z']=np.round((T[:,1]-Z0-SZ/2)*TS);tb['k']=T[:,2];tb['s']=T[:,3]*100
open(OUT+'trees.bin','wb').write(gzip.compress(tb.tobytes(),9))
# ---------- buildings
MRR=[]
roads_f=[q for q in roads if q['paved'] and q['c'] not in('cycleway','pedestrian')]
from shapely.strtree import STRtree
rt=STRtree([q['l'] for q in roads_f])
for k,(g,p) in enumerate(bld):
  g=max(g.geoms,key=lambda q:q.area) if hasattr(g,'geoms') else g
  g=g.simplify(.35);r=g.minimum_rotated_rectangle;c=np.array(r.exterior.coords)[:4];e0,e1=c[1]-c[0],c[2]-c[1];w,d=np.hypot(*e0),np.hypot(*e1);a=math.atan2(e0[1],e0[0])
  if d>w:w,d=d,w;a=math.atan2(e1[1],e1[0])
  cx,cz=r.centroid.coords[0]
  # nearest road direction -> front side
  pt=Point(cx,cz);best=roads_f[rt.nearest(pt)]
  n=best['l'].interpolate(best['l'].project(pt))
  o=dict(x=round(cx,2),z=round(cz,2),w=round(w,2),d=round(d,2),a=round(a,4),y=round(padh[k]-BASE,2),A=round(g.area),fx=round(n.x,1),fz=round(n.y,1))
  if g.area/(w*d)<.9:o['poly']=[[round(u,2),round(v,2)] for u,v in list(g.exterior.coords)[:-1]]
  if p.get('class'):o['c']=p['class']
  if NKC.contains(Point(cx,cz)):o['f']=1;o['c']='service' if g.area>90 else 'shed'
  if p.get('num_floors'):o['f']=p['num_floors']
  if p.get('names'):o['n']=p['names'].get('primary')
  MRR.append(o)
inf=[]
for g,p in L('infrastructure'):
  c=p.get('class')
  if c in('bus_stop','bench','information','viewpoint','gate') and g.geom_type=='Point' and B.contains(g):inf.append(dict(c=c,x=round(g.x,1),z=round(g.y,1)))
rd=[dict(c=r['c'],w=r['w'],p=1 if r['paved'] else 0,pts=[[round(a,1),round(b,1)] for a,b in np.array(r['l'].simplify(.25).coords)]) for r in roads]
ws=[]
for p,y in zip(wp,wh):
  run=[]
  for a,b in list(p[::2])+[(None,None)]:   # the stream runs through a pipe under the track
    if a is None or MXA.distance(Point(a,b))<7.5:
      if len(run)>1:ws.append(dict(pts=run))
      run=[]
    else:run.append([round(a,1),round(hN(a,b)-BASE+.38,2),round(b,1)])
ex={}
if 1:
  # motorway viaduct, railway, pitches, lakes
  br=[]
  for g,p in L('segment'):
    c=p.get('class')
    if c=='motorway' and g.intersects(B):
      sp=[f['between'] or [0,1] for f in (p.get('road_flags') or []) if 'is_bridge' in f['values']]
      link=any('is_link' in f['values'] for f in (p.get('road_flags') or []))
      l0=0;co=g if g.geom_type=='LineString' else None
      if co is None:continue
      for l in lines(co.intersection(B.buffer(30))):
        q,_=dens(l,12);on=[];
        for a in q:
          f=co.project(Point(a))/co.length;on.append(1 if any(s0-.002<=f<=s1+.002 for s0,s1 in sp) else 0)
        br.append(dict(link=link,name=(p.get('names')or{}).get('primary'),pts=[[round(a,1),round(b_,1),round(hN(a,b_)-BASE,1),o_] for (a,b_),o_ in zip(q,on)]))
  rail=[[[round(a,1),round(b_,1)] for a,b_ in np.array(l.simplify(.3).coords)] for g,p in L('segment') if p.get('class')=='standard_gauge' for l in lines(g.intersection(B))]
  po=lambda g:[[round(a,1),round(b_,1)] for a,b_ in g.simplify(.3).exterior.coords]
  pit=[po(g) for g,p in ld if p.get('class')=='pitch' and g.geom_type=='Polygon' and B.contains(g) and 'motocross' not in json.dumps(p)]
  sq=[po(g) for g,p in ld if p.get('class')=='pedestrian' and g.geom_type=='Polygon' and B.contains(g)]
  par=[po(g) for g,p in L('infrastructure') if p.get('class')=='parking' and g.geom_type=='Polygon' and B.contains(g)]
  lk=[]
  for q in LK:
    q=q.simplify(1.2)
    if q.geom_type!='Polygon':continue
    c=np.array(q.exterior.coords);j=((c-[X0,Z0])/STEP).round().astype(int).clip(0,[NX-1,NZ-1]);lk.append(dict(o=[[round(a,1),round(float(LV[jj[1],jj[0]])-BASE,2),round(b_,1)] for (a,b_),jj in zip(c,j)],h=[[[round(a,1),round(b_,1)] for a,b_ in i.coords] for i in q.interiors if Polygon(i).area>60]))
  pl=[]
  for g,p in L('place'):
    if g.geom_type=='Point' and B.contains(g) and (p.get('confidence') or 0)>.6 and p.get('names'):pl.append([p['names']['primary'],round(g.x,1),round(g.y,1)])
  ex=dict(motorway=br,rail=rail,pitch=pit,square=sq,parking=par,lakes=lk,places=pl,ts=TS,mx=dict(w=8,pts=[[round(a,2),round(b_,2),round(c_-BASE,2)] for (a,b_),c_ in zip(MX,my)]))
fe=[g for g,p in ld if p.get('class') in('residential','cemetery')]
json.dump(dict(x0=X0,z0=Z0,sx=SX,sz=SZ,nx=NX,nz=NZ,step=STEP,tx=TX,base=BASE,buildings=MRR,roads=rd,water=ws,infra=inf,cem=[[ [round(a,1),round(b,1)] for a,b in g.exterior.coords] for g,p in ld if p.get('class')=='cemetery' and g.geom_type=='Polygon' and B.contains(g)],pads=[dict(name=n,y=round(padh[len(bld)+i]-BASE,2),r=SITES['pads'][i]['r']) for i,(p,n) in enumerate(pads)],sites=SITES,**ex),open(OUT+'world.json','w'),separators=(',',':'),ensure_ascii=False)
# ---------- horizon 24 km
S=Image.new('RGB',(7*256,7*256))
for x in range(7):
  for y in range(7):S.paste(Image.open('/tmp/geo/'+f'dem12/{2255+x}_{1401+y}.png').convert('RGB'),(x*256,y*256))
a=np.asarray(S).astype(float);h12=a[...,0]*256+a[...,1]+a[...,2]/256-32768
K=161;R=14000;b=np.linspace(-R,R,K);XX,ZZ=np.meshgrid(b+X0+SX/2,b+Z0+SZ/2);lo,la=inv(XX,ZZ);u,v=tilepx(lo,la,12,2255,1401)
hh=map_coordinates(gaussian_filter(h12,2),[v,u],order=1,mode='nearest');print('far',hh.min(),hh.max(),u.min(),u.max(),v.min(),v.max())
open(OUT+'far.bin','wb').write(gzip.compress(np.round((hh-BASE)*10).astype('<i2').tobytes(),9))
# preview
sh=np.clip(140+(gx_+gy)*-90,0,255);im=np.dstack([sh*.8+ (rk*80),sh*.9+FR*0,sh*.6]).clip(0,255);im[pav<0]=(60,60,60);im[(trk<0)]=(170,130,80);im[wat<0]=(40,90,220);im[bm>0]=(230,40,40);im[FR>.5]=im[FR>.5]*[.5,.75,.5]
im=Image.fromarray(im.astype('u1'));dr_=ImageDraw.Draw(im)
for g,n in pads:dr_.polygon([((x-X0)/PX,(z-Z0)/PX) for x,z in g.exterior.coords],outline=(255,255,0))
im.save('/tmp/ref/bake.png');np.save('/tmp/geo/H.npy',H)
print('range',H.min(),H.max(),'BASE',BASE)
