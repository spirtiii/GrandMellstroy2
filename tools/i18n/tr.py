import json,urllib.request,urllib.parse,sys,time
keys=json.load(open('keys.json')); out={}
try: out=json.load(open('tr.json'))
except: pass
def gt(text,tl):
  data=urllib.parse.urlencode({'q':text}).encode()
  url='https://translate.googleapis.com/translate_a/single?client=gtx&sl=ru&tl=%s&dt=t'%tl
  for a in range(4):
    try:
      r=urllib.request.urlopen(urllib.request.Request(url,data=data,headers={'User-Agent':'Mozilla/5.0'}),timeout=30).read()
      j=json.loads(r); return ''.join(x[0] for x in j[0] if x[0])
    except Exception as e: time.sleep(2+a*3)
  return None
for tl in ['en','de']:
  todo=[k for k in keys if k not in out or tl not in out[k]]
  i=0
  while i<len(todo):
    batch=[]; L=0
    while i<len(todo) and L<3000 and len(batch)<60: batch.append(todo[i]); L+=len(todo[i])+12; i+=1
    src='\n'.join('§%d§ %s'%(n,b.replace('\n',' ')) for n,b in enumerate(batch))
    res=gt(src,tl); got={}
    if res:
      for line in res.split('\n'):
        line=line.strip()
        import re
        m=re.match(r'§\s*(\d+)\s*§\s*(.*)',line)
        if m: got[int(m.group(1))]=m.group(2).strip()
    for n,b in enumerate(batch):
      t=got.get(n)
      if t is None: t=gt(b,tl)
      if t is not None: out.setdefault(b,{})[tl]=t
    json.dump(out,open('tr.json','w'),ensure_ascii=False)
    print(tl,i,len(todo),flush=True)
