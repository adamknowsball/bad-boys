"""Cuts the real recordings used by the game out of ESC-50 clips (all chosen clips are CC0 on freesound.org).
Usage: python3 tools/sounds.py <cache dir>   writes public/snd/*.mp3 and public/snd/CREDITS.txt"""
import numpy as np,sys,os,re,wave,subprocess,urllib.request
C=sys.argv[1];OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../public/snd/');os.makedirs(OUT,exist_ok=True);os.makedirs(C+'/a',exist_ok=True)
RAW='https://raw.githubusercontent.com/karolpiczak/ESC-50/master/'
def get(p,q):
  if not os.path.exists(q):urllib.request.urlretrieve(RAW+p,q)
  return q
lic=open(get('LICENSE',C+'/LICENSE'),encoding='utf8',errors='replace').read();meta=open(get('meta/esc50.csv',C+'/m.csv')).read()
def load(k):
  n=re.search(re.escape(k)+r'-\d+\.wav',meta)[0];w=wave.open(get('audio/'+n,C+'/a/'+n));return np.frombuffer(w.readframes(-1),'<i2').astype(float)/32768
SR=44100;cred={}
def save(name,x,rate=80,peak=.9,fi=.002,fo=.04):
  x=x-x.mean();n=int(fi*SR);m=int(fo*SR);x=x.copy();x[:n]*=np.linspace(0,1,n);x[-m:]*=np.linspace(1,0,m);x*=peak/np.abs(x).max()
  p=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-b:a',f'{rate}k',OUT+name+'.mp3'],stdin=subprocess.PIPE);p.communicate((x*32767).astype('<i2').tobytes())
def onsets(x,gap=.22,th=.30):
  n=SR//200;e=np.abs(x[:len(x)//n*n]).reshape(-1,n).max(1);o=[];last=-9;pv=0
  for i,v in enumerate(e):
    if v>th*e.max() and v>pv*1.6 and i/200-last>gap:o.append((v,i/200));last=i/200
    pv=max(v,pv*.86)
  return o
def note(k,name):
  m=re.search(r'\['+k+r'\.ogg\]: clip derived from (.*?) \((http[^)]*)\) by (.*?) \[([^\]]*)\]',lic);assert m[4]=='CC0',(k,m[4]);cred.setdefault(k,(m[1].strip(),m[3],m[2],[]))[3].append(name)
def cut(name,k,a,b,**o):note(k,name);x=load(k);save(name,x[int(a*SR):int(b*SR)],**o)
def hits(name,k,n,L,**o):
  note(k,name+'0..');x=load(k);q=sorted(onsets(x),reverse=True)[:n]
  for i,(v,t) in enumerate(q):s=max(0,int((t-.012)*SR));save(f'{name}{i}',x[s:s+int(L*SR)],fo=L*.45,**o)
  print(name,len(q))
# loops (cross-faded in the game)
for a in[('eng_idle','3-119455-A',.3,3.6),('eng_mid','1-47250-A',1.0,3.0),('eng_high','1-116765-A',1.85,2.75),('motor','3-152020-A',.8,4.2),('car','3-154758-A',.3,3.5),('wind','1-29532-A',.2,4.8),('birds','4-187769-A',0,5),('birds2','4-223127-A',0,5),('crickets','4-202749-A',0,5),('fire','4-181563-A',0,5),('stream','1-54958-A',0,5),('siren','2-70936-A',0,4.9),('typing','5-234923-A',0,1.6)]:
  try:cut(*a,rate=96)
  except Exception as e:print('SKIP',a,repr(e))
hits('bang_s','2-117617-A',3,.55);cut('bang_m','5-160614-A',3.78,4.9,fo=.5);cut('bang_l','1-160563-A',2.42,4.9,fo=1.2);cut('bang_xl','2-117616-A',0,1.75,fo=.6)
hits('step_road','3-94343-A',4,.28);hits('step_gravel','3-94344-A',4,.30);hits('step_wood','4-117630-A',4,.30);hits('step_floor','5-244310-A',4,.26)
cut('laugh0','4-164243-A',.05,1.3);cut('laugh1','1-33658-A',3.0,3.9);cut('laugh2','5-244526-A',0,1.05);cut('laugh3','3-119459-A',0,1.1);cut('laugh4','5-263775-A',0,.75)
hits('bark','3-144028-A',2,.4);cut('rooster','3-149189-A',1.65,3.45);cut('cow','4-181955-A',0,1.7,fo=.4);cut('sheep','5-200329-A',.9,2.0,fo=.2);cut('bells','4-156827-A',0,5,fo=2.0)
cut('horn','5-179860-A',0,.55);cut('hornbike','1-17124-A',0,.6);cut('alarm','5-223176-A',.17,.52);cut('bell','2-102435-A',.1,2.3);cut('door','2-118624-A',0,1.0,fo=.2)
hits('knock','2-114254-A',2,.22);cut('pour','5-207781-A',.05,2.3);cut('splash','3-164592-A',0,.6,fo=.2);cut('glass','2-173559-A',.08,1.3,fo=.4);hits('click','4-204612-A',2,.09);cut('can','3-166546-A',1.05,1.6,fo=.2);cut('cheer','5-221567-A',0,4.6,fo=1.2)
open(OUT+'CREDITS.txt','w').write('Recordings from freesound.org, all CC0, taken from the ESC-50 collection by Karol J. Piczak.\n\n'+'\n'.join(f'{", ".join(n)}: "{t}" by {b}, {u}' for t,b,u,n in cred.values())+'\n')
