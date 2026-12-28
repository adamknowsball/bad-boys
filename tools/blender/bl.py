import bpy,bmesh,math,numpy as np
from mathutils import Vector as V,Matrix,Euler
MATS={}
def reset():
  bpy.ops.wm.read_factory_settings(use_empty=True);MATS.clear()
def mat(n,col=(.5,.5,.5),m=0.,r=.5,coat=0.,tex=None,nrm=None,ns=1.,emit=None,alpha=1.,es=1.):
  if n in MATS:return MATS[n]
  a=bpy.data.materials.new(n);
  try:a.use_nodes=True
  except Exception:pass
  t=a.node_tree;b=next(q for q in t.nodes if q.type=='BSDF_PRINCIPLED')
  b.inputs['Base Color'].default_value=(*[c**2.2 for c in col],1);b.inputs['Metallic'].default_value=m;b.inputs['Roughness'].default_value=r;b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.08
  if emit:b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=es
  if tex:
    i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(tex);t.links.new(i.outputs[0],b.inputs['Base Color'])
  if nrm:
    i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(nrm);i.image.colorspace_settings.name='Non-Color';k=t.nodes.new('ShaderNodeNormalMap');k.inputs[0].default_value=ns;t.links.new(i.outputs[0],k.inputs[1]);t.links.new(k.outputs[0],b.inputs['Normal'])
  if alpha<1:b.inputs['Alpha'].default_value=alpha
  a.use_backface_culling=False;MATS[n]=a;return a
def empty(n,loc=(0,0,0),par=None):
  o=bpy.data.objects.new(n,None);bpy.context.scene.collection.objects.link(o);W[n]=V(loc)
  o.location=V(loc)-(W[par.name] if par else V((0,0,0)));o.parent=par;return o
W={}
class Part:
  """collects geometry in world space, then becomes one mesh per material under an empty"""
  def __init__(s,emp):s.e=emp;s.g={}
  def add(s,m,v,f,uv=None,smooth=40,mirror=False):
    v=[V(p) for p in v]
    s.g.setdefault(m.name,[]).append((v,f,uv,smooth))
    if mirror:s.g[m.name].append(([V((p.x,-p.y,p.z)) for p in v],[tuple(reversed(q)) for q in f],([list(reversed(q)) for q in uv] if uv else None),smooth))
  def build(s):
    o0=W[s.e.name]
    for mn,L in s.g.items():
      vs=[];fs=[];uvs=[];anyuv=any(l[2] for l in L)
      for v,f,uv,sm in L:
        b=len(vs);vs+=[p-o0 for p in v];fs+=[tuple(b+i for i in q) for q in f];uvs+=uv if uv else [[(0,0)]*len(q) for q in f]
      me=bpy.data.meshes.new(s.e.name+'_'+mn);me.from_pydata(vs,[],fs)
      if anyuv:
        l=me.uv_layers.new(name='UVMap');k=0
        for q in uvs:
          for c in q:l.data[k].uv=c;k+=1
      me.materials.append(MATS[mn]);me.validate();me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.set_sharp_from_angle(angle=math.radians(38));me.update()
      o=bpy.data.objects.new(me.name,me);bpy.context.scene.collection.objects.link(o);o.parent=s.e
def bm_out(bm):
  bm.verts.index_update();r=[v.co.copy() for v in bm.verts],[tuple(v.index for v in f.verts) for f in bm.faces];bm.free();return r
def frame(d,up=(0,0,1)):
  d=V(d).normalized();u=V(up)
  if abs(d.dot(u))>.98:u=V((1,0,0))
  s=d.cross(u).normalized();return d,s,s.cross(d)
def box(p,m,c,s,rot=(0,0,0),bev=.004,mirror=False,seg=2,taper=None):
  bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
  for v in bm.verts:
    v.co=V((v.co.x*s[0],v.co.y*s[1],v.co.z*s[2]))
    if taper and v.co.z>0:v.co.x*=taper[0];v.co.y*=taper[1]
  if bev:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=seg,affect='EDGES',profile=.6)
  M=Matrix.Translation(V(c))@Euler(rot).to_matrix().to_4x4();bm.transform(M);p.add(m,*bm_out(bm),mirror=mirror)
def lathe(p,m,prof,c=(0,0,0),axis=(0,1,0),n=32,mirror=False,uvs=None,closed=False):
  """prof: list of (radius, along-axis)"""
  a,s,t=frame(axis);c=V(c);v=[];f=[];uv=[];k=len(prof)
  for i in range(n):
    q=2*math.pi*i/n
    for r,h in prof:v.append(c+a*h+(s*math.cos(q)+t*math.sin(q))*r)
  for i in range(n):
    for j in range(k if closed else k-1):
      j2=(j+1)%k;f.append((i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+j2,i*k+j2))
      if uvs:
        U,Vv=uvs;uv.append([(U*i/n,Vv[j]),(U*(i+1)/n,Vv[j]),(U*(i+1)/n,Vv[j+1]),(U*i/n,Vv[j+1])])
  p.add(m,v,f,uv or None,mirror=mirror)
def cyl(p,m,a,b,r,r2=None,n=16,mirror=False,cap=True):
  a,b=V(a),V(b);L=(b-a).length;r2=r if r2 is None else r2;e=min(.0015,r*.2)
  pr=([(0,0)] if cap else [])+[(r-e,0),(r,e),(r2,L-e),(r2-e,L)]+([(0,L)] if cap else []);lathe(p,m,pr,a,b-a,n,mirror)
def cr(P,n,closed=False):
  P=[V(q) for q in P];o=[];N=len(P);R=range(N if closed else N-1)
  for i in R:
    g=lambda j:P[j%N] if closed else P[max(0,min(N-1,j))]
    a,b,c,d=g(i-1),g(i),g(i+1),g(i+2)
    for k in range(n):
      t=k/n;o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
  if not closed:o.append(P[-1])
  return o
def tube(p,m,P,r,n=12,sub=6,mirror=False,sq=None,cap=True):
  """swept tube; r number or list per control point; sq=(w,h) for flattened box-like section"""
  Q=cr(P,sub) if sub>1 else [V(q) for q in P];K=len(Q)
  rr=[r]*K if not hasattr(r,'__len__') else np.interp(np.linspace(0,len(r)-1,K),range(len(r)),r)
  v=[];f=[];up=None
  for i,q in enumerate(Q):
    d=(Q[min(K-1,i+1)]-Q[max(0,i-1)]).normalized()
    if up is None:_,s,up=frame(d)
    else:s=d.cross(up).normalized();up=s.cross(d)
    for j in range(n):
      a=2*math.pi*j/n;ca,sa=math.cos(a),math.sin(a)
      if sq:
        e=.45;ca=math.copysign(abs(ca)**e,ca)*sq[0];sa=math.copysign(abs(sa)**e,sa)*sq[1]
      v.append(q+(s*ca+up*sa)*rr[i])
  for i in range(K-1):
    for j in range(n):f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
  if cap:f+= [tuple(range(n))[::-1],tuple((K-1)*n+j for j in range(n))]
  p.add(m,v,f,mirror=mirror)
def patch(p,m,G,nu=5,nv=5,th=.003,uvf=None,mirror=False):
  """smooth surface through a grid of control points, given thickness"""
  R=[cr(r,nu) for r in G];C=[cr([r[i] for r in R],nv) for i in range(len(R[0]))];A=len(C);B=len(C[0]);v=[C[i][j] for i in range(A) for j in range(B)]
  nr=[]
  for i in range(A):
    for j in range(B):
      a=C[min(A-1,i+1)][j]-C[max(0,i-1)][j];b=C[i][min(B-1,j+1)]-C[i][max(0,j-1)];nr.append(a.cross(b).normalized())
  T=A*B;v2=v+[q-k*th for q,k in zip(v,nr)];f=[];ix=lambda i,j:i*B+j
  for i in range(A-1):
    for j in range(B-1):
      q=(ix(i,j),ix(i+1,j),ix(i+1,j+1),ix(i,j+1));f.append(q);f.append(tuple(T+k for k in reversed(q)))
  ed=[ix(i,0) for i in range(A)]+[ix(A-1,j) for j in range(1,B)]+[ix(i,B-1) for i in range(A-2,-1,-1)]+[ix(0,j) for j in range(B-2,0,-1)]
  for a,b in zip(ed,ed[1:]+ed[:1]):f.append((b,a,T+a,T+b))
  p.add(m,v2,f,[[uvf(v2[k]) for k in q] for q in f] if uvf else None,mirror=mirror)
def plate(p,m,P,y0,y1,bev=.002,uvf=None,mirror=False,holes=None):
  """flat xz outline extruded in y"""
  bm=bmesh.new();a=[bm.verts.new((x,y0,z)) for x,z in P];fc=bm.faces.new(a);r=bmesh.ops.extrude_face_region(bm,geom=[fc])
  for q in r['geom']:
    if isinstance(q,bmesh.types.BMVert):q.co.y=y1
  bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
  if bev:bmesh.ops.bevel(bm,geom=[e for e in bm.edges if abs(e.verts[0].co.y-e.verts[1].co.y)<1e-6],offset=bev,segments=2,affect='EDGES')
  bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4]);v,f=bm_out(bm)
  p.add(m,v,f,[[uvf(v[k]) for k in q] for q in f] if uvf else None,mirror=mirror)
def spring(p,m,a,b,R,r,turns=7,n=10):
  a,b=V(a),V(b);d,s,t=frame(b-a);L=(b-a).length;tube(p,m,[a+d*L*i/(turns*n)+(s*math.cos(2*math.pi*i/n)+t*math.sin(2*math.pi*i/n))*R for i in range(turns*n+1)],r,6,1)
def tyre(p,m,c,R,w,h,n=64,reps=24,sq=.75):
  prof=[];K=18
  for i in range(K+1):
    a=math.pi*(i/K)*1.24-math.pi*.12;ca,sa=math.cos(a),math.sin(a)
    prof.append((R-h+h*max(-.05,math.copysign(abs(sa)**sq,sa)),-w/2*math.copysign(abs(ca)**sq,ca)))
  prof.append(prof[0]);lathe(p,m,prof[::-1],c,(0,1,0),n,uvs=(reps,[i/(K+1) for i in range(K+2)]))
def disc(p,m,c,r0,r1,th,holes=24,wave=0,n=72,rows=4):
  """brake disc with real drilled holes: ring of quads skipping cells"""
  v=[];f=[];rs=np.linspace(r0,r1,rows+1)
  for s in(-1,1):
    for i in range(n):
      a=2*math.pi*i/n
      for k,r in enumerate(rs):
        q=r+(wave*math.cos(a*10) if k in(0,rows) else 0);v.append(V(c)+V((math.cos(a)*q,s*th/2,math.sin(a)*q)))
  R=rows+1;F=n*R
  def cell(i,k):return not(0<k<rows-1 and i%3==(k)%3)
  for i in range(n):
    for k in range(rows):
      if not cell(i,k):continue
      a,b,c1,d=i*R+k,((i+1)%n)*R+k,((i+1)%n)*R+k+1,i*R+k+1;f.append((a,b,c1,d));f.append((F+d,F+c1,F+b,F+a))
      for (x,y,nb) in((a,b,k==0 or not cell(i,k-1)),(b,c1,not cell((i+1)%n,k)),(c1,d,k==rows-1 or not cell(i,k+1)),(d,a,not cell((i-1)%n,k))):
        if nb:f.append((y,x,F+x,F+y))
  p.add(m,v,f)
def export(path):
  bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',export_yup=True,export_apply=True,export_image_format='WEBP',export_image_quality=88,export_animations=False)
def render(path,views,res=(900,640),samples=24,target=(0,0,.55),wall=True):
  sc=bpy.context.scene
  w=bpy.data.worlds.new('w');sc.world=w
  try:w.use_nodes=True
  except Exception:pass
  w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.82,.95,1);w.node_tree.nodes['Background'].inputs[1].default_value=.8
  for l,(loc,e,s) in enumerate([((3,-4,4),350,2),((-3,-2,3),120,3),((0,4,3),150,2)]):
    d=bpy.data.lights.new(f'l{l}','AREA');d.energy=e;d.size=s;o=bpy.data.objects.new(f'l{l}',d);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(V(target)-V(loc)).to_track_quat('-Z','Y').to_euler()
  me=bpy.data.meshes.new('fl');me.from_pydata([(-9,-9,0),(9,-9,0),(9,9,0),(-9,9,0)],[],[(0,1,2,3)]);o=bpy.data.objects.new('fl',me);sc.collection.objects.link(o);me.materials.append(mat('floor',(.55,.55,.55),0,.8))
  c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co
  sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=samples;sc.cycles.use_denoising=True;sc.render.resolution_x,sc.render.resolution_y=res;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
  for i,(loc,tg,lens) in enumerate(views):
    c.lens=lens;co.location=loc;co.rotation_euler=(V(tg)-V(loc)).to_track_quat('-Z','Y').to_euler();sc.render.filepath=f'{path}{i}.png';bpy.ops.render.render(write_still=True)
