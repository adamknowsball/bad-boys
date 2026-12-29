"""Speaks every variant of src/lines.js with Supertonic 3 (ten voices, Slovak, 44.1 kHz) and acts it out:
the WORLD vocoder moves pitch, melody, voice size and loudness of the high part, so one text can be shouted, whispered or cried.
A speech recogniser listens to each take; the clearest one is kept. Writes public/snd/v/<id>_<n>.mp3 and src/linelen.json.
Usage: python3 tools/voices.py <supertonic dir> <whisper-turbo dir> [id ...]      needs: sherpa_onnx numpy scipy pyworld ffmpeg"""
import sys,os,json,re,subprocess,difflib,numpy as np,pyworld as pw,sherpa_onnx as so
from scipy.signal import resample_poly
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');D,A=sys.argv[1]+'/',sys.argv[2]+'/';OUT=R+'/public/snd/v/';os.makedirs(OUT,exist_ok=True);only=sys.argv[3:]
LINES=json.loads(subprocess.check_output(['node','--input-type=module','-e',f"import('{R}/src/lines.js').then(m=>console.log(JSON.stringify(m.LINES)))"]))
# who: voice number (0-4 women, 5-9 men), pitch, voice size (over 1 = smaller, younger), speed
CAST=dict(mum=(3,1,1,0.99),kov=(4,.97,.97,0.97),suseda=(1,1.04,.95,1.00),nina=(2,1.14,1.05,1.02),vedu=(0,.96,.98,0.99),ziacka=(0,1.22,1.09,1.02),dievca=(2,1.22,1.09,1.01),
 you=(5,1.14,1.06,1.01),tel=(7,.96,.95,1.0),matus=(8,1.14,1.05,1.02),hud=(9,1.05,.98,0.96),jano=(6,1.12,.98,0.92),sused=(7,1.12,1,1.00),vodic=(8,.98,.97,1.03),policajt=(9,.98,.95,0.99),skolnik=(6,1,.95,0.97),pizza=(5,.98,.97,1.02),pekar=(9,1.16,1.02,0.98),umyv=(7,1,.96,0.98),mech=(5,.90,.95,0.99),maso=(6,1.06,1,0.99),zak=(8,1.04,1,0.99),ziak=(5,1.34,1.11,1.02),chlapec=(8,1.36,1.12,1.03))
# mood: speed, pitch, melody, push on loud syllables, tremble, tilt in dB, loudness in dB
MOOD=dict(n=(1,1,1.08,.03,0,0,0),h=(1.0,1.09,1.35,.08,0,2,.5),a=(1.0,1.07,1.3,.16,0,5,1.5),s=(.98,1.26,1.4,.24,0,8,2.5),f=(1.05,1.25,1.35,.14,.03,4,1),w=(.92,1,1,0,0,2,-2),d=(.88,.94,.85,0,0,-2,-1),l=(1.0,1.12,1.45,.14,.015,3,.5),t=(.97,1.03,1.45,.06,0,1,0),p=(.95,1.2,1.35,.2,.035,4,1))
T=so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(supertonic=so.OfflineTtsSupertonicModelConfig(**{k:D+k+'.int8.onnx' for k in('duration_predictor','text_encoder','vector_estimator','vocoder')},tts_json=D+'tts.json',unicode_indexer=D+'unicode_indexer.bin',voice_style=D+'voice.bin'),num_threads=4)))
E=so.OfflineRecognizer.from_whisper(encoder=A+'turbo-encoder.int8.onnx',decoder=A+'turbo-decoder.int8.onnx',tokens=A+'turbo-tokens.txt',language='sk',task='transcribe',num_threads=4,tail_paddings=800)
def hear(x,sr):x=np.concatenate([np.zeros(sr//5),x,np.zeros(sr)]);s=E.create_stream();s.accept_waveform(16000,resample_poly(x,160,441).astype('f4'));E.decode_stream(s);return s.result.text
N=lambda t:' '.join(re.sub(r'[^\w ]','',t.lower()).split());score=lambda a,b:difflib.SequenceMatcher(None,N(a),N(b)).ratio()
def say(t,sid,speed):
  g=so.GenerationConfig();g.sid=sid;g.speed=speed;g.num_steps=16;g.extra={'lang':'sk'};a=T.generate(t,g);x=np.array(a.samples,dtype=np.float64);k=np.where(np.abs(x)>.004)[0];return x[max(0,k[0]-1500):k[-1]+2200],a.sample_rate
def act(x,sr,who,m):
  _,fp,fs,_=CAST[who];_,mp,mr,push,trem,tilt,_=MOOD[m]
  f0,t=pw.harvest(x,sr,f0_floor=60,f0_ceil=520);sp=pw.cheaptrick(x,f0,t,sr);ap=pw.d4c(x,f0,t,sr);v=f0>0;n=sp.shape[1];fr=np.arange(n)*sr/2/(n-1)
  if fs!=1:   # voice size: stretch the spectral envelope, not the melody
    q=np.clip(np.arange(n)/fs,0,n-1);i=q.astype(int);j=np.minimum(i+1,n-1);k=q-i;sp=np.exp(np.log(sp[:,i])*(1-k)+np.log(sp[:,j])*k);ap=ap[:,i]*(1-k)+ap[:,j]*k
  if v.any():
    med=np.median(f0[v]);e=np.sqrt(sp.sum(1));e=np.convolve(e,np.ones(15)/15,'same');e=np.clip(e/np.percentile(e[v],85),0,1.3)
    g=med*fp*mp*(np.maximum(f0,1)/med)**mr*(1+push*(e-.55));tr=np.arange(len(f0))*.005;tb=trem+(.012 if who=='jano' else 0);g*=1+tb*np.sin(2*np.pi*6.3*tr+np.sin(tr*3));f0=np.where(v,np.clip(g,60,620),0)
  sp=sp*10**(tilt*np.interp(fr,[0,250,900,2500,4500,9000,22050],[-.7,-.6,.1,1,.9,.3,0])/10)
  if m=='w':f0=np.zeros_like(f0);ap=np.ones_like(ap);sp=sp*10**(np.interp(fr,[0,300,900,3000,22050],[-22,-14,-3,3,0])/10)
  return pw.synthesize(f0,np.ascontiguousarray(sp),np.ascontiguousarray(np.clip(ap,0,1)),sr)
P=R+'/src/linelen.json';L=json.load(open(P)) if os.path.exists(P) else {};bad=[]
for k,(w,*V) in LINES.items():
  if only and k not in only:continue
  for i,q in enumerate(V):
    m,s=q[0],q[2:];best=(-1,)
    for take in range(4):
      x,sr=say(s,CAST[w][0],CAST[w][3]*MOOD[m][0]);y=act(x,sr,w,m);y/=np.abs(y).max();h=hear(y,sr);c=score(s,h)
      if c>best[0]:best=(c,y,h)
      if c>.9:break
    c,y,h=best;n=int(.02*sr);r=np.sqrt((y[:len(y)//n*n].reshape(-1,n)**2).mean(1));y=y*(.16/np.sqrt((r[r>r.max()*.12]**2).mean()))*10**(MOOD[m][6]/20)
    p=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af','highpass=f=95,equalizer=f=280:t=q:w=1:g=-2,equalizer=f=3000:t=q:w=.9:g=3,acompressor=threshold=-20dB:ratio=3.5:attack=4:release=90:makeup=3,alimiter=limit=.93:level=false','-ar','44100','-ac','1','-b:a','80k',f'{OUT}{k}_{i}.mp3'],stdin=subprocess.PIPE);p.communicate(y.astype('f4').tobytes())
    L[f'{k}_{i}']=round(len(y)/sr,2);print(k,i,m,round(c,2),L[f'{k}_{i}'],'' if c>.85 else 'HEARD: '+h+' | '+s,flush=True)
if not only:L={k:v for k,v in L.items() if k.rsplit('_',1)[0] in LINES}
json.dump(L,open(P,'w'),separators=(',',':'))
