"""Builds clothed, rigged people from the CC0 MakeHuman base mesh -> public/models/people.bin + json"""
import numpy as np,json,re,gzip,struct,io
from PIL import Image,ImageFilter
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
D='/tmp/ext/mh/makehuman/data/'
Vb=[];VT=[];G={};g=None
for l in open(D+'3dobjs/base.obj'):
  a=l.split()
  if not a:continue
  if a[0]=='v':Vb.append([float(q) for q in a[1:4]])
  elif a[0]=='vt':VT.append([float(q) for q in a[1:3]])
  elif a[0]=='g':g=a[1]
  elif a[0]=='f':G.setdefault(g,[]).append([[int(k)-1 for k in q.split('/')[:2]] for q in a[1:]])
Vb=np.array(Vb);VT=np.array(VT)
def tg(n):
  o=np.zeros_like(Vb)
  for l in open(D+'targets/macrodetails/'+n+'.target'):
    if l[0]=='#' or not l.strip():continue
    a=l.split();o[int(a[0])]=[float(q) for q in a[1:4]]
  return o
rig=json.load(open(D+'rigs/default.mhskel'));wt=json.load(open(D+'rigs/default_weights.mhw'))['weights']
BN=['hips','spine','chest','neck','head','clavL','armL','foreL','handL','clavR','armR','foreR','handR','legL','shinL','footL','toeL','legR','shinR','footR','toeR','jaw']
PAR=[-1,0,1,2,3,2,5,6,7,2,9,10,11,0,13,14,15,0,17,18,19,4]
HEAD={'hips':'root','spine':'spine04','chest':'spine02','neck':'neck01','head':'head','jaw':'jaw'}
for s in'LR':HEAD.update({'clav'+s:'clavicle.'+s,'arm'+s:'upperarm01.'+s,'fore'+s:'lowerarm01.'+s,'hand'+s:'wrist.'+s,'leg'+s:'upperleg01.'+s,'shin'+s:'lowerleg01.'+s,'foot'+s:'foot.'+s,'toe'+s:'toe2-1.'+s})
inv={v:k for k,v in HEAD.items()}
def owner(b):
  while b:
    if b in inv:return inv[b]
    if b.startswith('shoulder01'):return 'clav'+b[-1]
    b=rig['bones'][b]['parent']
  return 'hips'
nV=len(Vb);WM=np.zeros((nV,len(BN)));FW={}
for b,l in wt.items():
  k=BN.index(owner(b))
  for v,w in l:WM[v,k]+=w
  if b.startswith('finger') or b.startswith('metacarpal'):FW[b]=l
def joint(V,b,e='head'):return V[rig['joints'][rig['bones'][b][e]]].mean(0)
def rotm(ax,a):
  ax=ax/np.linalg.norm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def curl(V,amt):
  """bend the fingers into a loose fist, weights then collapse to the hand bone"""
  M={}
  for s in'LR':
    for f in range(1,6):
      T=np.eye(4)
      for k in(1,2,3):
        b=f'finger{f}-{k}.{s}'
        h,t=joint(V,b),joint(V,b,'tail');d=t-h
        a=joint(V,f'finger2-1.{s}');c=joint(V,f'finger5-1.{s}');ax=(c-a)*(-1 if s=='L' else 1)
        if f==1:ax=np.cross(d,joint(V,f'finger3-1.{s}')-h)*1.;an=amt*(.25,.35,.45)[k-1]
        else:an=amt*(.8,1.15,.8)[k-1]
        if f>1:
          # rotate towards the palm: palm normal test
          pn=np.cross(c-a,joint(V,f'finger3-1.{s}')-joint(V,f'wrist.{s}'))*(1 if s=='L' else -1)
          R1=rotm(ax,an)@d
          if (R1-d)@pn<0:ax=-ax
        R=np.eye(4);R[:3,:3]=rotm(ax,an);R[:3,3]=h-R[:3,:3]@h;T=T@R;M[b]=T.copy()
  O=V.copy();acc=np.zeros_like(V);sw=np.zeros(len(V))
  for b,l in FW.items():
    if b not in M:continue
    i=np.array([q[0] for q in l]);w=np.array([q[1] for q in l]);p=np.c_[V[i],np.ones(len(i))]@M[b].T;acc[i]+=p[:,:3]*w[:,None];sw[i]+=w
  return O*(1-sw)[:,None]+acc
def normals(V,F):
  n=np.zeros_like(V)
  for a,b,c in((0,1,2),(0,2,3)):
    q=np.cross(V[F[:,b]]-V[F[:,a]],V[F[:,c]]-V[F[:,a]])
    for k in(a,b,c):np.add.at(n,F[:,k],q)
  l=np.linalg.norm(n,axis=1,keepdims=True);return n/np.where(l<1e-9,1,l)
def quads(n):return np.array([[k[0] for k in f] for f in G[n]]),np.array([[k[1] for k in f] for f in G[n]])
BF,BT=quads('body');TF,TT=quads('helper-tights');SF,ST_=quads('helper-skirt');HF,HT=quads('helper-hair')
def adj(F,n):
  E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]);E=np.unique(np.sort(E,1),axis=0);return E
def smooth(V,F,it,lam=.5,keep=None):
  E=adj(F,len(V));dg=np.bincount(E.ravel(),minlength=len(V))[:,None].clip(1);V=V.copy()
  for _ in range(it):
    a=np.zeros_like(V);np.add.at(a,E[:,0],V[E[:,1]]);np.add.at(a,E[:,1],V[E[:,0]]);d=a/dg-V
    if keep is not None:d*=(1-keep)[:,None]
    V+=lam*d
  return V
def border(F):
  E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]);k=np.sort(E,1);_,i,c=np.unique(k,axis=0,return_index=True,return_counts=True);return E[i[c==1]]
def vnoise(P,f,seed):
  r=np.random.default_rng(seed);o=np.zeros(len(P))
  for k in range(10):
    d=r.normal(size=3);d/=np.linalg.norm(d);o+=np.sin(P@d*f*(1+.13*k)+r.uniform(0,6))
  return o/4
def subdiv(V,W,F,U=None):
  """one Catmull-ish linear split"""
  E=adj(F,len(V));em={tuple(e):i for i,e in enumerate(E)};n=len(V)
  V2=np.concatenate([V,V[E].mean(1),V[F].mean(1)]);W2=np.concatenate([W,W[E].mean(1),W[F].mean(1)]);e=lambda a,b:n+em[(a,b) if a<b else (b,a)];o=[]
  for k,(a,b,c,d) in enumerate(F):
    m=n+len(E)+k;p,q,r,s=e(a,b),e(b,c),e(c,d),e(d,a);o+=[(a,p,m,s),(p,b,q,m),(m,q,c,r),(s,m,r,d)]
  return V2,W2,np.array(o)
class Mesh:
  def __init__(s):s.p=[]
  def add(s,slot,V,F,W,col=None,uv=None,flat=False):
    """uv: per-corner (F.shape,2) or per-vertex"""
    s.p.append((slot,V,F,W,col,uv))
def garment(V,W,src,sel,off,it,wr=0,wf=9,seed=0,lip=True,post=None):
  F=src[sel];u,iv=np.unique(F,return_inverse=True);F=iv.reshape(F.shape);v=V[u];w=W[u]
  v=smooth(v,F,it);
  if SUB:v,w,F=subdiv(v,w,F);v=smooth(v,F,2)
  n=normals(v,F);o=off(v) if callable(off) else off;v=v+n*np.asarray(o).reshape(-1,1)
  if wr:
    b=vnoise(v*np.array([1,1.0,1]),wf,seed);v=v+n*(wr*(1-np.abs(b).clip(0,1))**1.0*np.where(np.isscalar(wr),1,1))[:,None]
  if post:v=post(v)
  if lip:
    B=border(F);nv=len(v);idx=np.unique(B);mp={a:nv+i for i,a in enumerate(idx)};n=normals(v,F);v=np.concatenate([v,v[idx]-n[idx]*.12]);w=np.concatenate([w,w[idx]]);F=np.concatenate([F,np.array([(a,mp[a],mp[b],b) for a,b in B])])[:,:]
  return v,F,w
def skin_tex(V,tone,kind,S=1024):
  """paint skin through a UV->3D position map"""
  P=np.zeros((S,S,3));H=np.zeros((S,S),bool);tri=[]
  for a,b,c in((0,1,2),(0,2,3)):
    vi=BF[:,[a,b,c]];ti=BT[:,[a,b,c]]
    for v,t in zip(vi,ti):
      q=VT[t]*[S,S];q=np.c_[q[:,0],S-q[:,1]];x0,y0=np.floor(q.min(0)).astype(int)-1;x1,y1=np.ceil(q.max(0)).astype(int)+1;x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,S-1),min(y1,S-1)
      X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
      if abs(d)<1e-9:continue
      l0=((q[1,1]-q[2,1])*(X-q[2,0])+(q[2,0]-q[1,0])*(Y-q[2,1]))/d;l1=((q[2,1]-q[0,1])*(X-q[2,0])+(q[0,0]-q[2,0])*(Y-q[2,1]))/d;l2=1-l0-l1;m=(l0>-.12)&(l1>-.12)&(l2>-.12)
      p=l0[...,None]*V[v[0]]+l1[...,None]*V[v[1]]+l2[...,None]*V[v[2]];sy=slice(y0,y1+1);sx=slice(x0,x1+1);P[sy,sx][m]=p[m];H[sy,sx]|=m
  r=np.random.default_rng(3);nz=sum(gaussian_filter(r.normal(size=(S,S)),s)*s*k for s,k in((1,1.2),(4,1.2),(16,1.5),(50,1.5)))
  C=np.ones((S,S,3))*np.array(tone);C*=(1+nz*.02)[...,None]
  eyL,eyR=joint(V,'eye.L'),joint(V,'eye.R');hd=(eyL+eyR)/2;x,y,z=[P[...,i]-hd[i] for i in range(3)];ex=eyL[0]-hd[0];front=np.clip((z+.6)*1.2,0,1)
  def blob(cx,cy,rx,ry,p=2):return np.exp(-((np.abs(np.abs(x)-cx)/rx)**p+(np.abs(y-cy)/ry)**p))*front*(np.abs(y)<3)
  C+=blob(ex*1.25,-.62,.30,.28)[...,None]*np.array([.055,-.03,-.03]);nose=np.exp(-((x/.16)**2+((y+.50)/.2)**2))*front;C+=nose[...,None]*np.array([.05,-.03,-.03])
  C+=-blob(ex,-.02,.30,.20)[...,None]*np.array([.07,.08,.07])
  # lips from the mouth bones' vertices
  lipv=np.unique([v for b in wt if b.startswith('oris') for v,w in wt[b] if w>.55]);ly=V[lipv][:,1]-hd[1]
  mc=joint(V,'oris05','tail');mu=joint(V,'oris01','tail');my=((mc+mu)/2)[1]-hd[1]
  li=np.exp(-((np.abs(x)/.245)**4+((y-my)/(.085*(1-.35*(np.abs(x)/.26).clip(0,1))))**4))*front
  L=np.array([.68,.36,.33]) if kind!='f' else np.array([.70,.25,.27]);C=C*(1-li[...,None]*.75)+L*li[...,None]*.75
  ln=np.exp(-((np.abs(x)/.24)**6+((y-my)/.012)**2))*front;C*=(1-.5*ln)[...,None]
  # brows
  bx=np.abs(x);by=.235+.05*np.sin((bx-ex*.45)/(ex*1.2)*np.pi).clip(-1,1)-(bx-ex)*.06;st=.6+.4*np.sin(bx*160+y*90+nz*3)
  br=np.exp(-(((bx-ex*1.02)/(ex*.62))**6+((y-by)/(.05 if kind!='f' else .032))**2))*front*st;hc=np.array({'old':(.62,.60,.57)}.get(kind,(.17,.11,.075)));C=C*(1-br[...,None]*.85)+hc*br[...,None]*.85
  if kind in('m','old'):  # stubble
    be=np.exp(-((x/.62)**6+((y+1.0)/.38)**4))*front*(1-li)*(.6+.4*r.random((S,S)));C=C*(1-.17*be[...,None])+np.array([.35,.34,.34])*.17*be[...,None]
  if kind=='old':
    w=np.sin((y+.12*np.cos(x*3))*46)*np.exp(-((y-.62)/.24)**2)*front*(np.abs(x)<.55);C*=(1-.07*np.clip(w,0,1))[...,None]
    w=np.exp(-((np.abs(np.abs(x)-.33-(-.45-y).clip(0,.6)*.25)/.02)**2))*((y<-.45)&(y>-.9))*front;C*=(1-.16*w)[...,None]
  C[~H]=np.array(tone);return Image.fromarray((C.clip(0,1)*255).astype('u1'))
def sphere(c,r,n=20,m=14):
  v=[];f=[]
  for i in range(m+1):
    t=np.pi*i/m
    for j in range(n):p=2*np.pi*j/n;v.append([r*np.sin(t)*np.cos(p),r*np.sin(t)*np.sin(p),r*np.cos(t)])
  for i in range(m):
    for j in range(n):f.append((i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n))
  return np.array(v)+c,np.array(f),np.array(v)/r
SUB=True
def person(name,sex,age,weight,muscle,o):
  """age: dict of macro weights child/young/old"""
  V=Vb.copy();s='male' if sex=='m' else 'female'
  for a,k in age.items():
    V+=tg(f'caucasian-{s}-{a}')*k
    for wn,ww in weight.items():
      for mn,mw in muscle.items():
        if ww*mw:V+=tg(f'universal-{s}-{a}-{mn}muscle-{wn}weight')*k*ww*mw
  V=curl(V,1.0);J={b:joint(V,HEAD[b]) for b in BN};W=WM;M=Mesh();H=lambda b:J[b]
  y=lambda b:J[b][1];ank=J['footL'][1];waist=y('spine')*.55+y('hips')*.45;foot0=V[np.unique(BF)][:,1].min()
  tc=V[TF].mean(1);tb=WM[TF].mean(1);ix=lambda *b:tb[:,[BN.index(q) for q in b]].sum(1)
  arm=ix('armL','foreL','handL','armR','foreR','handR');leg=ix('legL','shinL','footL','toeL','legR','shinR','footR','toeR');neck=ix('neck','head','jaw')
  sleeve=o.get('sleeve','long');wrist=lambda c:np.minimum(np.linalg.norm(c-J['handL'],axis=1),np.linalg.norm(c-J['handR'],axis=1))
  hand=ix('handL','handR');fore=ix('foreL','foreR')
  # bottoms ---------------------------------------------------
  hem_top=o.get('hem',waist-.55)
  if o['bottom']=='skirt':
    fc=V[SF].mean(1);kn=y('shinL')-.25;sel=fc[:,1]>kn
    v,F,w=garment(V,WM,SF,sel,.05,2,.05,5,4);w=np.zeros((len(v),len(BN)));t=((waist-v[:,1])/(waist-kn)).clip(0,1)*.8;sx=(v[:,0]/1.0).clip(-1,1)*.5+.5;w[:,0]=1-t;w[:,BN.index('legL')]=t*sx;w[:,BN.index('legR')]=t*(1-sx);M.add('bottom',v,F,w)
  else:
    sel=(tc[:,1]<waist+.35)&(arm<.3)&(tc[:,1]>(ank+.02 if o['bottom']!='shorts' else y('shinL')+.2))
    bag=o.get('bag',.16)
    def off(v):
      k=np.clip((y('hips')-v[:,1])/2.5,0,1);kn=np.exp(-((v[:,1]-y('shinL'))/.7)**2);return .09+bag*(.5+.6*k)-.03*kn
    v,F,w=garment(V,WM,TF,sel,off,7,.075,6.,2);M.add('bottom',v,F,w)
  # top ------------------------------------------------------
  lim={'long':.12,'short':0}[sleeve];sel=(tc[:,1]>hem_top)&(leg<.62)&(neck<.55)&((hand<.35) if sleeve=='long' else ((fore<.25)&(hand<.2)))
  tb_=o.get('topbag',.2)
  def offt(v):
    d=np.clip((v[:,1]-hem_top)/1.2,0,1);return .11+tb_*(1-.35*np.exp(-((v[:,1]-hem_top)/.35)**2))
  v,F,w=garment(V,WM,TF,sel,offt,9 if sex=='m' else 8,.10,5.,5)
  M.add('top',v,F,w)
  if o.get('hood'):
    c=J['neck']+np.array([0,.15,-.55]);v=[];f=[];n=26;m=9
    for i in range(m):
      t=i/(m-1)
      for j in range(n):
        a=2*np.pi*j/n;rr=1.02+.12*np.sin(t*np.pi);d=np.sin(t*np.pi);bk=(-np.sin(a)*.5+.5)
        v.append([np.cos(a)*(.80+.28*d),(-.42+.62*t-.12*(t>.85))+bk*(.16+.45*np.sin(t*np.pi*.8))-.38*(1-bk),np.sin(a)*(.66+.25*d)-bk*.38*d+.40])
    for i in range(m-1):
      for j in range(n):f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j)[::-1])
    v=np.array(v)+c;f=np.array(f);v,ww,f=subdiv(v,np.zeros((len(v),1)),f);v=smooth(v,f,3);v+=normals(v,f)*vnoise(v,6,3)[:,None]*.05;w=np.zeros((len(v),len(BN)));w[:,BN.index('chest')]=.75;w[:,BN.index('neck')]=.25;M.add('top',v,f,w)
  if o.get('collar'):
    c=J['neck'];n=28;v=[];f=[]
    for t in(0,.33,.66,1):
      for j in range(n):a=2*np.pi*j/n;v.append([np.cos(a)*(.62+.10*(1-t)),-.05+.42*t-.22*np.sin(a)*(1),np.sin(a)*(.60+.08*(1-t))+.02])
    for i in range(3):
      for j in range(n):f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j)[::-1])
    w=np.zeros((len(v),len(BN)));w[:,BN.index('neck')]=1;M.add(o['collar'],np.array(v)+c+[0,.1,-.02],np.array(f),w)
  # shoes ----------------------------------------------------
  bb=WM[BF].mean(1);bix=lambda *b:bb[:,[BN.index(q) for q in b]].sum(1);bc=V[BF].mean(1)
  for sd in'LR':
    sel=(bix('foot'+sd,'toe'+sd,'shin'+sd)>.5)&(bc[:,1]<ank+.28)
    F0=BF[sel];u,iv=np.unique(F0,return_inverse=True);v=V[u];F=iv.reshape(F0.shape);w=WM[u]
    v=smooth(v,F,44,.5);n=normals(v,F);v=v+n*.16;lo=foot0;zc=J['foot'+sd];tz=v[:,2].max()
    top=.42+.75*np.clip((zc[2]+1.15-v[:,2])/1.3,0,1);v[:,1]=np.minimum(v[:,1],lo+np.maximum(top,0)+.35)
    v[:,1]=np.where(v[:,1]<lo+.13,lo-.22,v[:,1]);v,w,F=subdiv(v,w,F);v=smooth(v,F,2);v[:,1]=np.maximum(v[:,1],lo-.24)
    col=np.where((v[:,1]<lo+.10)[:,None],np.array(o.get('sole',(.92,.92,.9))),np.array(o['shoe']));w2=np.zeros_like(w);w2[:]=w;M.add('shoes',v,F,w2,col)
  # body skin visible: head, neck, hands (+forearms / shins) -----
  vis=(bix('head','jaw','neck')>.35)|(bix('handL','handR')>.30)
  if sleeve=='short':vis|=bix('foreL','foreR')+bix('handL','handR')+ (bix('armL','armR')>.9)*(bix('foreL','foreR')>.02)>.12
  if o['bottom'] in('skirt','shorts'):vis|=(bix('shinL','shinR')>.3)|((bix('legL','legR')>.8)&(bc[:,1]<y('shinL')+1.3))
  vis&=~((bc[:,1]<ank+.05)&(bix('footL','footR','toeL','toeR')>.4))
  F=BF[vis];M.add('skin',V,F,WM,None,VT[BT[vis]])
  # eyes ----------------------------------------------------------
  for sd in'LR':
    e=np.unique(quads('helper-'+sd.lower()+'-eye')[0]);p=V[e];c=(p.max(0)+p.min(0))/2;r=(p.max(0)-p.min(0)).max()/2*.985;v,F,n=sphere(c,r);a=np.degrees(np.arccos(n[:,2].clip(-1,1)))
    v,F,n=sphere(c,r,24,30);a=np.degrees(np.arccos(n[:,2].clip(-1,1)));ir=np.array(o.get('iris',(.28,.18,.10)));col=np.where((a<9)[:,None],[.01,.01,.01],np.where((a<25)[:,None],ir,[.86,.84,.82]));w=np.zeros((len(v),len(BN)));w[:,BN.index('head')]=1;M.add('eyes',v,F,w,col)
  # hair -----------------------------------------------------------
  ey=(joint(V,'eye.L')+joint(V,'eye.R'))/2;hw=bix('head');q=bc-ey;hr=o['hair']
  # scalp region: above a hairline that drops towards the back
  line=np.where(q[:,2]>-.35,.80,np.where(q[:,2]>-1.05,.80-(-.35-q[:,2])*1.35,-.15-(-1.05-q[:,2])*.55));
  earz=(np.abs(q[:,0])>.62)&(q[:,1]<.18)&(q[:,2]>-1.25)
  if hr=='bald':line=np.where(q[:,2]>-.9,9,np.where(q[:,1]>.75,9,line))
  sel=(hw>.5)&(q[:,1]>line)&~earz
  if hr!='none' and sel.any():
    F0=BF[sel];u,iv=np.unique(F0,return_inverse=True);v=V[u];F=iv.reshape(F0.shape);w=WM[u]
    for _ in range(2 if hr=='mess' else 1):v,w,F=subdiv(v,w,F)
    B=np.unique(border(F));n=normals(v,F);ds,_=cKDTree(v[B]).query(v);ed=np.clip(ds/.35,0,1)**.7;rel=v-ey
    if hr=='mess':
      # tousled fringe: directional clumps
      cl=np.abs(np.sin(rel[:,0]*9+rel[:,2]*3.5+vnoise(v,4,1)*2.2));cl2=np.abs(np.sin(rel[:,0]*4-rel[:,2]*8+vnoise(v,3,2)*2));h=.10+.26*cl**1.5+.16*cl2;fr=np.clip((rel[:,2]+.2)/.5,0,1)*np.clip((rel[:,1]-.6)/.4,0,1);v=v+n*(h*ed+.03)[:,None]+np.c_[np.zeros(len(v)),-.05*fr,.24*fr]*ed[:,None]
    elif hr=='bob':
      h=.16+.05*np.sin(rel[:,0]*22+rel[:,2]*6);v=v+n*(h*ed+.04)[:,None]
    else:v=v+n*((.055+.035*np.abs(vnoise(v,16,1)))*ed+.012)[:,None]
    shade=.78+.35*np.abs(np.sin(rel[:,0]*31+vnoise(v,9,4)*4));M.add('hair',v,F,w,np.outer(shade,np.ones(3)))
  if hr=='bob':  # bun
    v,F,n=sphere(ey+np.array([0,.55,-2.05]),.42,20,14);v+=n*(.05*np.sin(n[:,0]*14+n[:,1]*9))[:,None];w=np.zeros((len(v),len(BN)));w[:,4]=1;M.add('hair',v,F,w,np.outer(.8+.3*np.abs(np.sin(n[:,0]*17+n[:,1]*11)),np.ones(3)))
  if o.get('cap'):
    top=V[BF[hw>.5]].reshape(-1,3)[:,1].max();c=np.array([0,ey[1]+.60,ey[2]-.90]);v=[];f=[];n=32;m=9
    for i in range(m):
      t=i/(m-1)*np.pi/2
      for j in range(n):a=2*np.pi*j/n;v.append(c+[np.cos(a)*.93*np.cos(t)**.5,(top-c[1]+.22)*np.sin(t),np.sin(a)*1.16*np.cos(t)**.5])
    for i in range(m-1):
      for j in range(n):f.append((i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n))
    k=len(v)
    for i in range(5):
      for j in range(13):
        a=np.pi*(.14+.72*j/12);r=1+.62*i/4*np.sin(np.pi*j/12)**.6;v.append(c+[np.cos(a)*.93*r**.35,.03-.16*(i/4)-.05*np.cos((j-6)/6*1.4)*0+.05*np.sin(np.pi*j/12),np.sin(a)*1.16*r])
    for i in range(4):
      for j in range(12):q0=k+i*13+j;f.append((q0,q0+1,q0+14,q0+13));f.append((q0+13,q0+14,q0+1,q0))
    w=np.zeros((len(v),len(BN)));w[:,4]=1;M.add('extra',np.array(v),np.array(f),w)
  if o.get('glasses'):
    for sx in(1,-1):
      c=np.array([sx*(joint(V,'eye.L')[0]-ey[0])*1.05,ey[1]-.03,ey[2]+.42]);n=24;k=6;v=[];f=[]
      for i in range(n):
        a=2*np.pi*i/n
        for j in range(k):b=2*np.pi*j/k;r=.225+.018*np.cos(b);v.append(c+[np.cos(a)*r*1.12,np.sin(a)*r*.85,.018*np.sin(b)])
      for i in range(n):
        for j in range(k):f.append((i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+(j+1)%k,i*k+(j+1)%k))
      def bar(a,b,r=.018):
        a,b=np.array(a),np.array(b);d=b-a;s_=np.cross(d,[0,1,.01]);s_/=np.linalg.norm(s_);u_=np.cross(s_,d);u_/=np.linalg.norm(u_);K=len(v)
        for p in(a,b):
          for j in range(4):t=j*np.pi/2;v.append(p+(s_*np.cos(t)+u_*np.sin(t))*r)
        for j in range(4):f.append((K+j,K+(j+1)%4,K+4+(j+1)%4,K+4+j))
      bar(c+[sx*.25,.03,0],[sx*.80,ey[1]+.02,ey[2]-.95]);bar(c+[-sx*.24,.03,0],[0,ey[1]+.02,c[2]+.03])
      w=np.zeros((len(v),len(BN)));w[:,4]=1;M.add('metal',np.array(v),np.array(f),w)
  if o.get('pack'):
    c=J['chest']+np.array([0,.25,-1.62]);sz=np.array([1.35,1.95,.78]);n=22;v,F,nn=sphere(np.zeros(3),1,n,18);v=np.sign(nn)*np.abs(nn)**.42*sz;v[:,2]*=1-.18*(v[:,1]>0)*(v[:,1]/2);v2=v+c;w=np.zeros((len(v),len(BN)));w[:,2]=.8;w[:,1]=.2;M.add('pack',v2,F,w)
    v3=v*[.8,.48,.35]+c+[0,-.85,-.72];M.add('pack',v3,F,w)
    for sx in(1,-1):
      P=[c+[sx*.72,1.55,.5]]+[np.array(q) for q in([sx*1.02,J['neck'][1]-.28,-.35],[sx*1.06,J['neck'][1]-.45,.55],[sx*1.08,J['chest'][1]+.45,1.18],[sx*1.12,J['chest'][1]-.55,1.10],[sx*1.42,J['spine'][1]+.9,.2])]+[c+[sx*1.05,-1.4,.45]]
      P=np.array(P);t=np.linspace(0,len(P)-1,34);Q=np.c_[[np.interp(t,range(len(P)),P[:,i]) for i in range(3)]].T
      for _ in range(3):Q[1:-1]=(Q[:-2]+Q[2:]+2*Q[1:-1])/4
      v=[];f=[];ctr=np.array([0,J['chest'][1],-.2])
      for i,q in enumerate(Q):
        nr=q-ctr;nr[1]*=.2;nr/=np.linalg.norm(nr);td=Q[min(33,i+1)]-Q[max(0,i-1)];sd_=np.cross(td,nr);sd_/=np.linalg.norm(sd_)
        for a,b in((-.2,0),(.2,0),(.2,.09),(-.2,.09)):v.append(q+sd_*a+nr*(b+.10))
      for i in range(33):
        for j in range(4):f.append((i*4+j,i*4+(j+1)%4,i*4+4+(j+1)%4,i*4+4+j))
      w=np.zeros((len(v),len(BN)));w[:,2]=1;M.add('pack',np.array(v),np.array(f),w)
  tex=skin_tex(V,o['tone'],{'m':'m','f':'f'}[sex] if o.get('kind') is None else o['kind'],o.get('ts',1024))
  return dict(name=name,M=M,J=J,foot=foot0-.22,tex=tex,colors=o['colors'])
def pack(ch,B,out):
  sc=.1;y0=ch['foot'];slots={}
  for slot,V,F,W,col,uv in ch['M'].p:
    pc=F.reshape(-1)
    if uv is not None:
      key=np.concatenate([pc[:,None],np.round(uv.reshape(-1,2)*8192).astype(int)],1);u,first,iv=np.unique(key,axis=0,return_index=True,return_inverse=True);iv=iv.ravel();vid=u[:,0];T=uv.reshape(-1,2)[first];Fq=iv.reshape(F.shape)
    else:vid,iv=np.unique(pc,return_inverse=True);T=None;Fq=iv.reshape(F.shape)
    n=normals(V,F)[vid];v=V[vid];w=W[vid]
    if T is None:
      T=np.c_[np.arctan2(v[:,0],v[:,2])*1.2+v[:,2]*.0,v[:,1]*.42]
      big=np.abs(v[:,0])>1.7;T=np.where(big[:,None],np.c_[v[:,2]*.42+v[:,1]*.2,np.abs(v[:,0])*.42],T)
    top=np.argsort(-w,1)[:,:4];tw=np.take_along_axis(w,top,1);tw/=tw.sum(1,keepdims=True).clip(1e-6);c=col[vid] if col is not None else np.ones((len(vid),3))
    s=slots.setdefault(slot,dict(p=[],n=[],t=[],j=[],w=[],c=[],i=[],k=0));s['p'].append((v-[0,y0,0])*sc);s['n'].append(n);s['t'].append(T);s['j'].append(top);s['w'].append(tw);s['c'].append(c);s['i'].append(np.concatenate([Fq[:,[0,1,2]],Fq[:,[0,2,3]]]).ravel()+s['k']);s['k']+=len(vid)
  o=dict(name=ch['name'],bones=[[b,PAR[i],*[round(float(q),4) for q in (ch['J'][b]-[0,y0,0])*sc]] for i,b in enumerate(BN)],colors=ch['colors'],slots=[]);t=0
  for k,s in slots.items():
    def put(a,ty):
      b=a.astype(ty).tobytes();off=len(B);B.extend(b+b'\0'*(-len(b)%4));return off
    P=np.concatenate(s['p']);I=np.concatenate(s['i']);t+=len(I)//3;W=np.concatenate(s['w']);Wq=np.round(W*255).astype(int);Wq[:,0]+=255-Wq.sum(1)
    o['slots'].append(dict(slot=k,nv=len(P),ni=len(I),p=put(np.round(P*10000),'<i2'),n=put(np.c_[np.round(np.concatenate(s['n'])*127),np.zeros(len(P))],'i1'),t=put(np.concatenate(s['t']),'<f4'),j=put(np.concatenate(s['j']),'u1'),w=put(Wq,'u1'),c=put(np.c_[np.round(np.concatenate(s['c']).clip(0,1)*255),np.full(len(P),255)],'u1'),i=put(I,'<u2' if len(P)<65536 else '<u4'),i32=len(P)>=65536))
  print(ch['name'],'tris',t);ch['tex'].save(f"public/models/skin_{ch['name']}.webp",quality=88);out.append(o)
avg={'average':1.};
PEOPLE=[
 ('teen','m',{'child':.22,'young':.78},{'average':.6,'min':.4},avg,dict(bottom='jeans',bag=.15,hood=1,shoe=(.93,.93,.94),hair='mess',pack=1,tone=(.86,.665,.565),kind='t',iris=(.25,.36,.42),colors=dict(top='#17181b',bottom='#2c3a52',hair='#3a2616',pack='#232528'))),
 ('teacherF','f',{'young':.45,'old':.55},{'average':.6,'max':.4},avg,dict(bottom='skirt',topbag=.14,collar='top',shoe=(.10,.08,.08),sole=(.07,.06,.06),hair='bob',glasses=1,tone=(.86,.67,.58),ts=512,colors=dict(top='#7a2f3d',bottom='#2b2d38',hair='#5a3020'))),
 ('teacherM','m',{'young':.3,'old':.7},{'average':.3,'max':.7},avg,dict(bottom='trousers',bag=.18,topbag=.2,collar='extra',shoe=(.14,.09,.06),sole=(.06,.05,.05),hair='bald',glasses=1,kind='old',tone=(.85,.645,.545),ts=512,colors=dict(top='#4d5a48',bottom='#4a4238',hair='#8d8a85',extra='#d8d9dc'))),
 ('boy','m',{'child':.3,'young':.7},avg,avg,dict(bottom='jeans',sleeve='short',topbag=.22,shoe=(.12,.12,.13),hair='short',kind='t',tone=(.85,.65,.55),ts=512,colors=dict(top='#c8cdd2',bottom='#26303f',hair='#6b4a2b'))),
 ('girl','f',{'child':.3,'young':.7},avg,avg,dict(bottom='jeans',bag=.08,topbag=.17,shoe=(.9,.88,.88),hair='bob',tone=(.89,.70,.61),ts=512,colors=dict(top='#5b7fa6',bottom='#1d1f26',hair='#8a5a30'))),
 ('dedo','m',{'old':1.},{'average':.5,'max':.5},avg,dict(bottom='trousers',bag=.26,topbag=.25,shoe=(.16,.13,.10),sole=(.08,.07,.06),hair='short',cap=1,kind='old',tone=(.83,.61,.51),ts=512,colors=dict(top='#33475c',bottom='#3d3c34',hair='#b9b6b0',extra='#4a4a40'))),
 ('cop','m',{'young':.8,'old':.2},{'average':.5,'max':.5},{'average':.4,'max':.6},dict(bottom='trousers',bag=.16,topbag=.16,collar='top',shoe=(.05,.05,.05),sole=(.05,.05,.05),hair='short',cap=1,kind='m',tone=(.85,.65,.55),ts=512,colors=dict(top='#1c2a44',bottom='#141a26',hair='#2b1d12',extra='#141f36'))),
]
if __name__=='__main__':
  import sys
  B=bytearray();out=[]
  for p in PEOPLE:
    globals()['SUB']=p[0]=='teen'
    pack(person(*p),B,out)
  open('public/models/people.bin','wb').write(gzip.compress(bytes(B),9));json.dump(out,open('public/models/people.json','w'),separators=(',',':'));import os;print(os.path.getsize('public/models/people.bin')/1e6,'MB')
