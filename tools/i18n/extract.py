import re,glob,json
CYR=re.compile('[А-Яа-яЁё]')
keys={}
def add(t):
  t=t.strip()
  if not CYR.search(t): return
  # strip leading/trailing punctuation-only noise kept as-is
  keys[t]=1
files=sorted(glob.glob('src/*.js'))+['index.html']
for f in files:
  s=open(f).read()
  for m in re.finditer(r"'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`|\"((?:[^\"\\\n]|\\.)*)\"",s):
    t=m.group(1) or m.group(2) or m.group(3)
    if not t or not CYR.search(t): continue
    # template placeholders -> {n}
    n=[0]
    def ph(mm):
      r='{%d}'%n[0]; n[0]+=1; return r
    t2=re.sub(r'\$\{(?:[^{}]|\{[^{}]*\})*\}',ph,t)
    t2=t2.replace("\\'","'").replace('\\"','"').replace('\\n','\n')
    for piece in re.split(r'<[^>]*>|\n',t2):
      # renumber placeholders inside each piece
      k=[0]
      def rn(mm):
        r='{%d}'%k[0]; k[0]+=1; return r
      add(re.sub(r'\{\d+\}',rn,piece))
# html text nodes in index.html (outside JS)
h=open('index.html').read()
for m in re.finditer(r'>([^<>{}]*[А-Яа-яЁё][^<>{}]*)<',h): add(m.group(1))
keys=sorted(keys)
json.dump(keys,open('/home/claude/i18n/keys.json','w'),ensure_ascii=False,indent=0)
print(len(keys), sum(len(k) for k in keys), sum(1 for k in keys if '{0}' in k))
