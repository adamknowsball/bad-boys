"""Liveries and tread maps, drawn from the reference photos' layout."""
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import glob,math
O='/tmp/mt/'
def nrm(h,s):
  gy,gx=np.gradient(h);gx=(np.roll(h,-1,1)-np.roll(h,1,1))/2;n=np.dstack([-gx*s,gy*s,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True);return Image.fromarray(((n*.5+.5)*255).astype('u1'))
F=[f for f in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True)]
def font(s,key='BoldOblique'):
  c=[f for f in F if key in f] or [f for f in F if 'Bold' in f] or F;return ImageFont.truetype(sorted(c)[0],s)
# --- knobby scooter tread + road tread
def tread(name,fn,S=256):
  y,x=np.mgrid[0:S,0:S]/S;h=fn(x,y);h=np.asarray(Image.fromarray((h*255).astype('u1')).filter(ImageFilter.GaussianBlur(1.6))).astype(float)/255;nrm(h,7).save(O+name)
def knob(x,y):
  h=np.zeros_like(x);c=(y>.28)&(y<.72)
  z=(y*9+.35*np.sin(x*2*np.pi)*2)%1;h+=np.where(c&(z>.22)&(((x+np.floor(y*9)*.5)%.5)>.09),1,0);h+=np.where(((y<.25)&(y>.12)|(y>.75)&(y<.88))&((x%.5)>.12),1,0);h+=np.where(((y<.1)|(y>.9)),.55,0);return h
def road(x,y):
  h=np.ones_like(x)
  for s in(0,.5):
    v=(x+s+abs(y-.5)*1.6)%1;h-=((v<.09)&(abs(y-.5)<.27)&(abs(y-.5)>.06))*1.
  h-=(abs(y-.5)<.012)*.8;h=np.where((y<.13)|(y>.87),.7+.1*((y*60).astype(int)%2),h);return h.clip(0,1)
tread('knob.png',knob);tread('road.png',road)
# --- beta livery, planar x[-1,1] z[.4,1.3] -> 2048x922
W,H=2048,922
def px(x,z):return((x+1)/2*W,(1.3-z)/.9*H)
im=Image.new('RGB',(W,H),(22,62,214));d=ImageDraw.Draw(im)
red=(222,28,36);dk=(12,26,96);wh=(240,240,244)
def poly(c,*P):d.polygon([px(*p) for p in P],fill=c)
# tail / side panels
poly(red,(-.86,.915),(-.42,.90),(-.30,.80),(-.36,.70),(-.44,.66),(-.60,.80));poly(dk,(-.62,.80),(-.44,.66),(-.40,.66),(-.58,.815))
poly(red,(-.36,.87),(.10,.90),(.14,.87),(-.30,.835));
poly(wh,(-.20,.80),(.02,.86),(.10,.83),(-.06,.70),(-.16,.70))
# shroud blocks
poly(red,(.02,.84),(.36,.885),(.33,.82),(.10,.76));poly(red,(.16,.74),(.27,.77),(.22,.61),(.185,.61))
for i in range(7):poly(red,(.40-.05*i-.03,.94),(.40-.05*i,.94),(.36-.05*i,.90),(.33-.05*i,.90))
for i in range(5):poly(dk,(-.02+.05*i,.80),(.0+.05*i,.80),(-.03+.05*i,.74),(-.05+.05*i,.74))
def text(s,x,z,sz,col,ang=0,out=None):
  f=font(sz);b=f.getbbox(s,stroke_width=6);t=Image.new('RGBA',(b[2]+20,b[3]+20));ImageDraw.Draw(t).text((8,4),s,font=f,fill=col,stroke_width=5 if out else 0,stroke_fill=out);t=t.rotate(ang,expand=True,resample=3);p=px(x,z);
  if MIR:t=t.transpose(Image.FLIP_LEFT_RIGHT)
  im.paste(t,(int(p[0]),int(p[1])),t)

base=im.copy()
for MIR,nm in((False,'beta'),(True,'beta_L')):
  im=base.copy()
  text('RR',.10,.885,92,wh,8,dk);text('RR 50',-.60,.865,54,wh,-22,dk);text('TRACK',-.27,.885,34,wh,6)
  im.save(O+nm+'.png')
# --- fork guard
g=Image.new('RGB',(256,512),(22,62,214));q=ImageDraw.Draw(g);q.polygon([(40,60),(150,40),(210,300),(120,330)],fill=red);q.polygon([(90,340),(200,310),(210,480),(150,490)],fill=dk);g.save(O+'guard.png')
# --- front plate
g=Image.new('RGB',(512,512),(22,62,214));q=ImageDraw.Draw(g);q.polygon([(60,40),(452,40),(400,190),(112,190)],fill=red);q.polygon([(90,60),(422,60),(385,165),(127,165)],fill=(18,48,170));f=font(80);q.text((256,112),'RR',font=f,fill=wh,anchor='mm');g.save(O+'plate.png')
# --- scooter deck side: x[-.27,.22] z[.12,.25] -> 1536x408
W2,H2=1536,408;gr=(74,78,82);orr=(255,110,18)
g=Image.new('RGB',(W2,H2),gr);q=ImageDraw.Draw(g)
def checker(q,x,y,s,n,seed=3,col=orr,flip=1):
  r=np.random.default_rng(seed)
  for i in range(n):
    for j in range(3):
      if r.random()<1.05-i/n*.95 and (i+j)%2==0 or (i<2):
        z=s*(1-.35*i/n);q.rectangle([x+flip*i*s,y+j*s,x+flip*i*s+z*flip if flip>0 else x-i*s,y+j*s+z] if flip>0 else [x-i*s-z,y+j*s,x-i*s,y+j*s+z],fill=col)
q.rounded_rectangle([60,215,330,370],12,fill=orr);q.text((195,292),'G2',font=font(150),fill=gr,anchor='mm');checker(q,330,215,52,11)
q.rounded_rectangle([240,120,390,172],10,fill=(230,120,20));q.rectangle([1080,130,1330,250],fill=(20,20,22))
for i in range(6):q.line([(1095,148+i*17),(1095+[180,220,140,200,170,210][i],148+i*17)],fill=(190,190,190),width=4)
g.save(O+'deckL.png')
g2=Image.new('RGB',(W2,H2),gr);t=g.crop((60,205,960,380));q2=ImageDraw.Draw(g2);q2.rounded_rectangle([W2-330,215,W2-60,370],12,fill=orr);q2.text((W2-195,292),'G2',font=font(150),fill=gr,anchor='mm');checker(q2,W2-330,215,52,11,flip=-1);g2.save(O+'deckR.png')
# stem label (u along stem 0..1)
g=Image.new('RGB',(2048,128),(52,55,58));q=ImageDraw.Draw(g);q.text((1100,64),'KuKirin G2',font=font(96),fill=(255,150,96),anchor='lm');checker(q,90,8,37,14,5,(255,150,96));g.save(O+'stem.png')
g=Image.new('RGB',(512,256),gr);q=ImageDraw.Draw(g);q.rectangle([30,70,220,190],fill=orr);checker(q,220,70,40,7,9);g.save(O+'arm.png')
# grip tape deck
r=np.random.default_rng(1);h=r.random((512,512));y,x=np.mgrid[0:512,0:512];c=((x+y)%64<8)|((x-y)%64<8);a=np.where(c,26,44)+h*14;Image.fromarray(np.dstack([a,a,a*1.02]).astype('u1')).save(O+'grip.png');nrm(np.where(c,0,1)*.7+h*.3,3).save(O+'gripn.png')
