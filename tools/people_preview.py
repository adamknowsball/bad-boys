import sys,os,json,gzip,numpy as np;sys.path.insert(0,'tools/blender');from bl import *
reset();J=json.load(open('public/models/people.json'));B=gzip.decompress(open('public/models/people.bin','rb').read());S=sys.argv[1].split(',');hx=lambda h:tuple(int(h[i:i+2],16)/255 for i in(1,3,5))
for k,o in enumerate([q for q in J if q['name'] in S]):
  for s in o['slots']:
    P=np.frombuffer(B,'<i2',s['nv']*3,s['p']).reshape(-1,3)/10000;I=np.frombuffer(B,'<u4' if s['i32'] else '<u2',s['ni'],s['i']).reshape(-1,3);C=np.frombuffer(B,'u1',s['nv']*4,s['c']).reshape(-1,4)/255;T=np.frombuffer(B,'<f4',s['nv']*2,s['t']).reshape(-1,2)
    me=bpy.data.meshes.new('m');me.from_pydata([(p[0]+k*1.0,-p[2],p[1]) for p in P],[],[tuple(int(a) for a in q) for q in I]);u=me.uv_layers.new();u.data.foreach_set('uv',T[I.ravel()].ravel().astype('f4'));me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if s['slot']=='skin':m=mat('skin'+o['name'],(1,1,1),0,.5,tex=os.path.abspath(f"public/models/skin_{o['name']}.webp"))
    else:
      m=mat(s['slot']+o['name'],hx(o['colors'].get(s['slot'],'#ffffff')),0,.8)
      if s['slot'] in('shoes','eyes'):
        ca=me.color_attributes.new('c','FLOAT_COLOR','POINT');ca.data.foreach_set('color',np.c_[C[:,:3]**2.2,C[:,3:]].ravel().astype('f4'));t=m.node_tree;n=t.nodes.new('ShaderNodeVertexColor');n.layer_name='c';t.links.new(n.outputs[0],next(q for q in t.nodes if q.type=='BSDF_PRINCIPLED').inputs['Base Color'])
    me.materials.append(m);ob=bpy.data.objects.new('m',me);bpy.context.scene.collection.objects.link(ob)
n=len(S);c=(n-1)/2
V=[((c+.8,-4.6,1.3),(c,0,.95),50 if n<4 else 38)]
if n==1:V+=[((.25,-.75,1.68),(0,0,1.62),50),((-2,2.6,1.5),(0,0,.95),50)]
render('/tmp/ref/pp',V,res=(1000,900) if n>1 else (600,800),samples=12,target=(c,0,1))
