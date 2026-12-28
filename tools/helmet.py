"""Motocross helmet with goggles and peak, modelled as a signed distance field and polygonised to public/models/helmet.glb.
Space: metres, +z forward, +y up, origin near the ears. Shape follows a modern MX race helmet (long ridged peak, pointed vented chin bar)."""
import numpy as np,json,struct,os,bpy
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates
H=.0017;ax=[np.arange(-.150,.150,H),np.arange(-.165,.185,H),np.arange(-.185,.275,H)];X,Y,Z=np.meshgrid(*ax,indexing='ij');X=X.astype('f4');Y=Y.astype('f4');Z=Z.astype('f4');A=np.abs(X)
def ell(c,r):
  x,y,z=(X-c[0])/r[0],(Y-c[1])/r[1],(Z-c[2])/r[2];k=np.sqrt(x*x+y*y+z*z);g=np.sqrt((x/r[0])**2+(y/r[1])**2+(z/r[2])**2)+1e-9;return k*(k-1)/g
su=lambda a,b,k:(lambda h:np.minimum(a,b)-h*h/(4*k))(np.maximum(k-np.abs(a-b),0))
ss=lambda a,b,k:-su(-a,b,k)
def rbox(c,h,r,rx=0,ry=0,rz=0,sym=True):
  x=(A if sym else X)-c[0];y=Y-c[1];z=Z-c[2]
  if rx:y,z=np.cos(rx)*y+np.sin(rx)*z,-np.sin(rx)*y+np.cos(rx)*z
  if ry:x,z=np.cos(ry)*x-np.sin(ry)*z,np.sin(ry)*x+np.cos(ry)*z
  if rz:x,y=np.cos(rz)*x+np.sin(rz)*y,-np.sin(rz)*x+np.cos(rz)*y
  q=[np.abs(x)-h[0]+r,np.abs(y)-h[1]+r,np.abs(z)-h[2]+r];return np.sqrt(sum(np.maximum(v,0)**2 for v in q))+np.minimum(np.maximum.reduce(q),0)-r
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
crown=ell((0,.012,-.004),(.130,.140,.157))
# sculpted ridges and a swept rear edge
crown=crown-.0055*np.exp(-((A-.047-.10*np.clip(-Z,0,.2))/.011)**2)*sm(.02,.08,Y)*sm(.13,.05,Z)-.007*np.exp(-((Y-.018+.32*(Z+.10))/.013)**2)*sm(.0,-.07,Z)*sm(.02,.06,A)
jaw=ell((0,-.060,-.012),(.119,.088,.128));shell=su(crown,jaw,.05)
# chin bar: wedge that narrows to a point
zz=Z+A*.42;q=np.sqrt(((Y+.069)/.045)**2+((zz-.110)/.112)**2+(X/.118)**2);chin=(q-1)*.045;chin=su(chin,rbox((.0,-.071,.150),(.034,.035,.060),.016,rx=.10),.030)
S=su(shell,chin,.028)
S=np.maximum(S,-(Y+.128-.10*np.clip(Z,-.1,.12)-.006))           # neck opening
inner=su(ell((0,.008,-.004),(.112,.122,.139)),ell((0,-.075,.0),(.099,.12,.118)),.03);S=ss(S,inner,.006)
mouth=ell((0,-.070,.085),(.082,.040,.095));S=ss(S,mouth,.006)
port=np.maximum(rbox((0,.003,.17),(.109,.047,.135),.030,sym=False),-(Z-.022-.30*np.abs(Y-.003)));port=su(port,rbox((.060,-.034,.17),(.032,.020,.13),.014,rz=.45),.012)
E=port.copy();S=ss(S,port,.005)
V=np.minimum.reduce([rbox((.036,.112,.105),(.011,.022,.030),.007,ry=.30,rx=.75),rbox((.026,-.070,.200),(.017,.0085,.05),.005,ry=-.40,rz=.10),rbox((.064,-.077,.135),(.022,.0065,.03),.004,ry=-1.0,rz=.12),rbox((.064,-.057,.140),(.018,.0045,.03),.003,ry=-1.0,rz=.12),rbox((.085,-.045,-.095),(.03,.007,.024),.005,ry=.7,rz=-.2),rbox((.045,.088,-.125),(.010,.018,.03),.006,ry=-.3,rx=-.8)]);S=ss(S,V,.003)
# recessed mesh behind the vents and the comfort liner
liner=np.maximum(np.maximum(su(ell((0,.010,-.004),(.119,.129,.146)),su(ell((0,-.070,-.006),(.107,.090,.121)),(q-1)*.045+.010,.028),.03),-su(ell((0,.008,-.004),(.106,.116,.132)),su(ell((0,-.075,.0),(.093,.12,.112)),mouth+.004,.01),.02)),-(port-.004));liner=np.maximum(liner,-(Y+.122-.10*np.clip(Z,-.1,.12)))
# peak
t=np.clip((Z-.055)/.172,0,1);w=.080-.020*t-.010*t**3;top=.139-.02*(1-t)+.012*t-.9*np.maximum(0,.09-Z)**2*3
f=top-1.9*A*A-.020*sm(.72,1.0,A/w)+.0075*np.exp(-(A/.010)**2)+.0045*np.exp(-((A-.034)/.006)**2)*sm(.0,.3,t)-.0
P=np.maximum.reduce([np.abs(Y-f)*.80-.0021,A-w,Z-(.226-1.6*A*A),.050-Z+.3*A]);P=np.maximum(P,-np.maximum(np.abs(A-.050+.03*t)-.0085,np.abs(Z-.138)-.026+.4*np.abs(A-.05)))
screw=np.sqrt((Y-.098)**2+(Z-.062)**2)-.010;screw=np.maximum(screw,np.abs(A-.104)-.008)
stay=rbox((.088,.112,.080),(.004,.014,.034),.004,ry=.25,rx=.10);P=su(P,np.minimum(stay,screw),.004)
# goggles
face=ell((0,-.002,-.004),(.112,.128,.143));lz=np.maximum(np.abs(face)-.0016,np.maximum(rbox((0,.004,.14),(.083,.036,.12),.026,sym=False),-(np.sqrt((X/.021)**2+((Y+.045)/.030)**2)-1)*.02));lens=np.maximum(lz,.02-Z)
o=np.maximum(rbox((0,.004,.14),(.093,.045,.12),.032,sym=False),-(np.sqrt((X/.017)**2+((Y+.052)/.028)**2)-1)*.02);inn=np.maximum(rbox((0,.004,.14),(.0815,.0345,.12),.025,sym=False),-(np.sqrt((X/.0225)**2+((Y+.045)/.032)**2)-1)*.02);frame=np.maximum(np.maximum(np.abs(face)-.0075,o),-inn);frame=np.maximum(frame,.015-Z)
base=su(crown,jaw,.05);strap=np.maximum(np.maximum(np.abs(base-.001)-.0022,np.abs(Y-.008-.10*np.clip(-Z,-.1,.2))-.0205),Z-.070)
def poly(D,tris):
  v,f,n,_=marching_cubes(D,0,spacing=(H,)*3);me=bpy.data.meshes.new('m');me.from_pydata(v.tolist(),[],f.tolist());ob=bpy.data.objects.new('m',me);bpy.context.scene.collection.objects.link(ob);m=ob.modifiers.new('d','DECIMATE');m.ratio=min(1,tris/len(f));g=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();g.calc_loop_triangles()
  p=np.array([q.co for q in g.vertices]);t=np.array([q.vertices for q in g.loop_triangles]);bpy.data.objects.remove(ob);c=p.T/H
  gr=np.stack([map_coordinates(D,c+np.eye(3)[[i]].T*.8,order=1,mode='nearest')-map_coordinates(D,c-np.eye(3)[[i]].T*.8,order=1,mode='nearest') for i in range(3)],1);gr/=np.linalg.norm(gr,axis=1,keepdims=True)+1e-9
  a,b,d=p[t[:,0]],p[t[:,1]],p[t[:,2]];fl=(np.cross(b-a,d-a)*gr[t].sum(1)).sum(1)<0;t[fl]=t[fl][:,::-1];return p+[ax[0][0],ax[1][0],ax[2][0]],gr,t,c
bpy.ops.wm.read_factory_settings(use_empty=True)
parts=[]
# the paint scheme lives in the game shader; vertices only carry how close they are to the eye port (r) and to a vent (g)
def add(name,D,tris):
  p,n,t,c=poly(D,tris);k=lambda F:np.clip(map_coordinates(F,c,order=1)/.02+.5,0,1);parts.append((name,p,n,t,np.stack([k(E),k(V),np.zeros(len(p))],1)));print(name,len(p),len(t))
add('shell',S,13000);add('peak',P,5200);add('liner',liner,3000);add('lens',lens,1500);add('frame',frame,3400);add('strap',strap,1600)
b=b'';bv=[];ac=[];ms=[];nd=[]
def buf(a,ct,ty,tg,mm=False):
  global b
  bv.append(dict(buffer=0,byteOffset=len(b),byteLength=a.nbytes,target=tg));d=dict(bufferView=len(bv)-1,componentType=ct,count=len(a) if ty!='SCALAR' else a.size,type=ty)
  if mm:d.update(min=a.min(0).tolist(),max=a.max(0).tolist())
  ac.append(d);b+=a.tobytes();b+=b'\0'*(-len(b)%4);return len(ac)-1
for i,(n,p,nn,t,c) in enumerate(parts):
  ms.append(dict(name=n,primitives=[dict(attributes=dict(POSITION=buf(p.astype('<f4'),5126,'VEC3',34962,True),NORMAL=buf(nn.astype('<f4'),5126,'VEC3',34962),COLOR_0=buf(c.astype('<f4'),5126,'VEC3',34962)),indices=buf(t.astype('<u2').ravel(),5123,'SCALAR',34963),material=0)]));nd.append(dict(name=n,mesh=i))
j=json.dumps(dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=list(range(len(nd))))],nodes=nd,meshes=ms,materials=[dict(name='paint')],accessors=ac,bufferViews=bv,buffers=[dict(byteLength=len(b))])).encode();j+=b' '*(-len(j)%4)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../public/models/helmet.glb'),'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(b))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(b),b'BIN\0')+b)
