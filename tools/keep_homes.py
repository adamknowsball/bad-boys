"""After a rebake: houses that could be picked before must stay pickable, because saved games point to them.
usage: keep_homes.py <old world folder>"""
import json,sys
O=sys.argv[1]+'/';D='public/world/';o=json.load(open(O+'homes.json'));n=json.load(open(D+'homes.json'));ob=json.load(open(O+'world.json'))['buildings'];nb=json.load(open(D+'world.json'))['buildings']
ix={(b['x'],b['z']):i for i,b in enumerate(nb)};at={(h[0],h[1]):i for i,h in enumerate(n)};k=0
for h in o:
  if len(h)<3:continue
  i=at.get((h[0],h[1]))
  if i is not None and len(n[i])>2:continue
  g=[ix[(ob[j]['x'],ob[j]['z'])] for j in h[7] if (ob[j]['x'],ob[j]['z']) in ix];e=h[:7]+[g];k+=1
  if i is None:n.append(e)
  else:n[i]=e
json.dump(n,open(D+'homes.json','w'),separators=(',',':'));print('kept',k)
