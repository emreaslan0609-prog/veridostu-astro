"""One-time translation helper for public provider billing-unit notes."""
import json,re,time,urllib.request,urllib.parse
from pathlib import Path
root=Path(__file__).resolve().parents[2]
prices=json.loads((root/'src/data/prices.json').read_text())
source=sorted({p.get('unitTr',p.get('unit','')) for tool in prices['tools'] for p in tool['plans'] if re.search(r'\b(per |billed|month|year|credits|from |custom |users|seat|Free |contact |price)',p.get('unitTr',p.get('unit','')),re.I)})
output=root/'src/data/price-units-tr.json'
cache=json.loads(output.read_text()) if output.exists() else {}
pending=[x for x in source if x not in cache]
for offset in range(0,len(pending),45):
 batch=pending[offset:offset+45];text='\n'.join(f'⟦{i:05d}⟧\n{s}\n' for i,s in enumerate(batch))
 url='https://translate.googleapis.com/translate_a/single?'+urllib.parse.urlencode({'client':'gtx','sl':'en','tl':'tr','dt':'t','q':text})
 for attempt in range(3):
  try:
   with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=30) as r:data=json.load(r)
   break
  except Exception:
   if attempt==2:raise
   time.sleep(15)
 result=''.join(x[0] for x in data[0] if x[0]);parts=re.split(r'⟦\s*(\d+)\s*⟧',result);mapped={int(parts[i]):parts[i+1].strip() for i in range(1,len(parts)-1,2)}
 if set(mapped)!=set(range(len(batch))):raise ValueError('Incomplete translation batch')
 cache.update({s:mapped[i] for i,s in enumerate(batch)})
 output.write_text(json.dumps(cache,ensure_ascii=False,sort_keys=True,indent=2)+'\n');print(f'{len(cache)}/{len(source)} billing notes',flush=True);time.sleep(2)
