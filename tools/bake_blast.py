"""Simulates one exploding fireball in 3D and bakes it to the flipbook sheets that src/blast.js draws.
Usage: python3 tools/bake_blast.py [grid]   writes public/fx/blast_*.webp
Every sheet is 6 x 6 frames. blast_a: light from the right, left, top. blast_b: from below, front, behind.
blast_c: opacity, heat. The three pictures inside a sheet lie below each other, in grey, so that WebP keeps them sharp."""
import numpy as np,sys,os
from scipy import fft,ndimage as nd
from PIL import Image
N=int(sys.argv[1]) if len(sys.argv)>1 else 112;F=6;S=256;OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../public/fx/');os.makedirs(OUT,exist_ok=True)
r=np.random.default_rng(5);f4=np.float32
ax=(np.arange(N,dtype=f4)+.5)/N-.5;X,Y,Z=np.meshgrid(ax,ax,ax,indexing='ij')  # y is up
I=np.stack(np.meshgrid(*[np.arange(N,dtype=f4)]*3,indexing='ij'))
def noise(fr,o=4):
  s=np.zeros((N,)*3,f4);a=1
  for _ in range(o):
    n=int(fr)+3;g=r.standard_normal((n,)*3).astype(f4);s+=a*nd.map_coordinates(g,I*(n-3)/N+1,order=3,mode='nearest');fr*=2;a*=.55
    if fr>N/2:break
  return s/s.std()
k=np.meshgrid(fft.fftfreq(N)*N,fft.fftfreq(N)*N,fft.rfftfreq(N)*N,indexing='ij');k=[(2*np.pi*q).astype(f4) for q in k];k2=sum(q*q for q in k);k2[0,0,0]=1
def project(v,div):
  h=[fft.rfftn(q,workers=4) for q in v];d=sum(1j*a*b for a,b in zip(k,h))-fft.rfftn(div,workers=4);p=d/-k2
  return [fft.irfftn(b-1j*a*p,s=(N,)*3,workers=4).astype(f4) for a,b in zip(k,h)]
def adv(q,v,dt):return nd.map_coordinates(q,I-dt*N*np.stack(v),order=1,mode='constant')
def mac(q,v,dt):
  a=adv(q,v,dt);b=adv(a,v,-dt);c=a+.5*(q-b);lo=nd.minimum_filter(q,3);hi=nd.maximum_filter(q,3);P=I-dt*N*np.stack(v)
  return np.clip(c,nd.map_coordinates(lo,P,order=0,mode='constant'),nd.map_coordinates(hi,P,order=0,mode='constant'))
gr=lambda q:[np.gradient(q,1/N,axis=i).astype(f4) for i in range(3)]
y0=-.06;R=np.sqrt(X**2+(Y-y0)**2+Z**2);n1,n2=noise(5),noise(9);rad=.060*(1+.30*n1+.13*noise(16))
D=np.clip((rad-R)/.02+.5,0,1).astype(f4);T=D*(1+.40*n2).clip(.3).astype(f4)
dirn=np.stack([X,Y-y0,Z])/(R+1e-3);v=[(dirn[i]*2.1*np.exp(-(R/.12)**2)*(1+.55*n1)).astype(f4) for i in range(3)]
CONF=14;turb=[noise(b) for b in(10,10,10,18,18,18)];turb=[turb[a]+.8*turb[a+3] for a in range(3)]
n=F*F;times=np.array([.018+1.25*(i/(n-1))**1.55 for i in range(n)]);t=0;src=D.copy();ch=[np.zeros((F*S,F*S),f4) for _ in range(8)];K=S/N
def bake(i):
  # soft edge at the walls of the box, so that no frame is ever cut
  e=np.clip((.5-np.maximum(np.maximum(abs(X),abs(Y)),abs(Z)))/.07,0,1);q=D*e;dx=1/N;sg=34 if i>3 else 60;tau=q*sg*dx
  L=lambda a,rv:(lambda c:.62*np.exp(-c*1.0)+.38*np.exp(-c*.22))((np.flip(np.cumsum(np.flip(tau,a),a),a) if rv else np.cumsum(tau,a))-tau*.5)
  cz=np.flip(np.cumsum(np.flip(tau,2),2),2);w=np.exp(-(cz-tau))*(1-np.exp(-tau));A=w.sum(2);sh=[L(0,1),L(0,0),L(1,1),L(1,0),L(2,1),L(2,0)]
  im=[(w*s).sum(2) for s in sh]+[A,(w*np.clip(T*1.15,0,1)**1.3).sum(2)]
  m=nd.gaussian_filter(A,3)+1e-4
  for c,g in enumerate(im):
    if c!=6:g=np.where(A>.03,g/np.maximum(A,.03),nd.gaussian_filter(g,3)/m)
    g=nd.zoom(g,K,order=3,mode='nearest',grid_mode=True)[:S,:S];x0,yy=(i%F)*S,(i//F)*S;ch[c][yy:yy+S,x0:x0+S]=np.clip(g.T[::-1],0,1)
i=0;st=0
while i<n:
  dt=min(.012,times[i]-t);
  if dt>1e-6:
    vm=max(abs(q).max() for q in v);dt=min(dt,4.5/N/max(vm,1e-3));
    w=[gr(q) for q in v];o=[w[2][1]-w[1][2],w[0][2]-w[2][0],w[1][0]-w[0][1]];om=np.sqrt(sum(q*q for q in o))+1e-5;g=gr(om);gl=np.sqrt(sum(q*q for q in g))+1e-3;g=[q/gl for q in g];e=CONF/N*np.exp(-t*.7)
    c=[g[1]*o[2]-g[2]*o[1],g[2]*o[0]-g[0]*o[2],g[0]*o[1]-g[1]*o[0]]
    for a in range(3):v[a]=(v[a]+dt*e*c[a]*(D>.004))*np.exp(-dt*(1.1 if t>.1 else 3.0)).astype(f4)
    v[1]=v[1]+dt*(1.7*T+.20*D)
    if t<.7:
      for a in range(3):v[a]=v[a]+dt*(14*np.exp(-t/.07)+1.0)*turb[a]*np.clip(D*2,0,1)
      if st%6==0:turb=[adv(q,v,dt*6) for q in turb]
    v=project(v,(np.clip(D,0,1)*38*np.exp(-t/.062)*(1+.45*n1).clip(.1)).astype(f4));q=[adv(a,v,dt) for a in v];D=mac(D,v,dt);T=mac(T,v,dt);v=q
    T*=np.exp(-dt*(1.7+2.6*(1-np.clip(T,0,1))));D*=np.exp(-dt*(.25+1.1*t));t+=dt;st+=1
  if times[i]-t<1e-6:bake(i);print(i,round(t,3),st,'D',round(float(D.max()),2),'T',round(float(T.max()),2),'A',round(float(ch[6][(i//F)*S:(i//F+1)*S,(i%F)*S:(i%F+1)*S].mean()),3),flush=True);i+=1
for nm,cs in(('a',(0,1,2)),('b',(3,4,5)),('c',(6,7))):
  im=np.concatenate([ch[c] for c in cs]);Image.fromarray((im*255+.5).astype('u1')).convert('RGB').save(f'{OUT}blast_{nm}.webp',quality=76,method=6)
np.save('/tmp/bl/ch.npy',np.stack(ch))
