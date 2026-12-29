"""Side-view pictures of every bike for the menu and the shop: public/models/pic_<id>.webp"""
import sys,os;sys.path.insert(0,os.path.dirname(__file__));from bl import *
from PIL import Image
for ID in sys.argv[1:] or ['beta','kawa','ktm','kx','scooter','g2max','g3pro','g4max']:
  bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=f'public/models/{ID}.glb');sc=bpy.context.scene
  for o in bpy.data.objects:
    if o.name.startswith('stand') :o.hide_render=True
    if o.name=='steer':o.rotation_mode='XYZ'
  w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background'];b.inputs[0].default_value=(.85,.9,1,1);b.inputs[1].default_value=1.1
  for loc,e,s in(((2,-4,4),420,2),((-3,-3,2),160,3),((0,3,3),120,2)):
    d=bpy.data.lights.new('l','AREA');d.energy=e;d.size=s;o=bpy.data.objects.new('l',d);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(V((0,0,.5))-V(loc)).to_track_quat('-Z','Y').to_euler()
  moto=ID in('beta','kawa','ktm','kx');c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co;c.lens=85;tg=V((0,0,.59));lc=V((1.3,-6.2,1.25));co.location=lc;co.rotation_euler=(tg-lc).to_track_quat('-Z','Y').to_euler()
  sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=24;sc.cycles.use_denoising=True;sc.render.film_transparent=True;sc.render.resolution_x,sc.render.resolution_y=720,480;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.render.filepath=f'/tmp/ref/th_{ID}.png';bpy.ops.render.render(write_still=True)
  im=Image.open(f'/tmp/ref/th_{ID}.png');x0,y0,x1,y1=im.getbbox();w=max(x1-x0,(y1-y0)*1.5)*1.04;cx,cy=(x0+x1)/2,(y0+y1)/2;im=im.crop((int(cx-w/2),int(cy-w/3),int(cx+w/2),int(cy+w/3)));im.resize((540,360),3).save(f'public/models/pic_{ID}.webp',quality=86)
