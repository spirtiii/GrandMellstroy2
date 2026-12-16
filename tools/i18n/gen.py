# rebuild src/p00_i18n.js dictionary from tools/i18n/tr.json (run extract.py, then tr.py, then this)
import json,re,os
D=os.path.dirname(os.path.abspath(__file__)); tr=json.load(open(os.path.join(D,'tr.json')))
fix={'ВЫЛЕЗТИ':('GET OUT','RAUS'),'ВЫЙТИ':('EXIT','RAUS'),'ВОЙТИ':('ENTER','BETRETEN'),'Мелстрой':('Mellstroy','Mellstroy'),'Звук':('Sound','Ton'),'Руль':('Steering','Lenkung')}
EN,DE={},{}
for k,v in tr.items():
  en,de=fix.get(k,(v['en'],v['de']))
  L=re.sub('[^А-Яа-яЁё]','',k)
  if len(L)>1 and L.isupper(): en,de=en.upper(),de.upper()
  EN[k]=en.replace('Melstroy','Mellstroy'); DE[k]=de.replace('Melstroy','Mellstroy')
keys=list(tr)
blob=json.dumps({'k':keys,'en':[EN[k] for k in keys],'de':[DE[k] for k in keys]},ensure_ascii=False,separators=(',',':'))
p=os.path.join(D,'..','..','src','p00_i18n.js'); s=open(p).read()
s=re.sub(r'const I18N = \{.*?\};\n','const I18N = '+blob.replace('\\','\\\\')+';\n',s,count=1,flags=re.S)
open(p,'w').write(s); print(len(keys))
