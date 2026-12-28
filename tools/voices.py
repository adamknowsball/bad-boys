"""Speaks every line of src/lines.js with the Slovak Piper voice "lili" (NabuCasa voice-datasets, CC0).
Usage: PYTHONPATH=<sherpa_onnx> python3 tools/voices.py <dir with vits-piper-sk_SK-lili-medium>"""
import sys,os,json,subprocess,numpy as np,sherpa_onnx as so
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');D=sys.argv[1]+'/';OUT=R+'/public/snd/v/';os.makedirs(OUT,exist_ok=True)
j=json.loads(subprocess.check_output(['node','--input-type=module','-e',f"import('{R}/src/lines.js').then(m=>console.log(JSON.stringify([m.VOICE,m.LINES])))"]))
t=so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(vits=so.OfflineTtsVitsModelConfig(model=D+'sk_SK-lili-medium.onnx',tokens=D+'tokens.txt',data_dir=D+'espeak-ng-data',noise_scale=.72,noise_scale_w=.9),num_threads=4)))
for k,(w,s) in j[1].items():
  sp,pi=j[0][w];a=t.generate(s,speed=sp/pi);x=np.array(a.samples);x=x/np.abs(x).max()*.92
  # playing it slower lowers pitch and voice size together, which turns one speaker into a cast
  p=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(int(a.sample_rate*pi)),'-ac','1','-i','-','-af','acompressor=threshold=-18dB:ratio=3:makeup=4,alimiter=limit=.95','-ar','44100','-b:a','64k',OUT+k+'.mp3'],stdin=subprocess.PIPE);p.communicate(x.astype('f4').tobytes());print(k,round(len(x)/a.sample_rate/pi,1),end=' ')
