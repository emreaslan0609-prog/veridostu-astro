"""Translate public rendered copy in resumable batches. Never sends credentials or private files."""
import concurrent.futures,json,re,time,urllib.parse,urllib.request
from pathlib import Path
root=Path(__file__).resolve().parents[2]
source=json.loads((root/'src/data/translation-source.json').read_text())
path=root/'src/data/translations-tr.json'
cache=json.loads(path.read_text()) if path.exists() else {}
pending=[s for s in source if s not in cache]
batches=[];batch=[];length=0
for s in pending:
 if batch and (length+len(s)>3200 or len(batch)>=22):batches.append(batch);batch=[];length=0
 batch.append(s);length+=len(s)+15
if batch:batches.append(batch)
def request(text):
 url='https://translate.googleapis.com/translate_a/single?'+urllib.parse.urlencode({'client':'gtx','sl':'en','tl':'tr','dt':'t','q':text})
 time.sleep(2)
 for attempt in range(5):
  try:
   with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=40) as r:data=json.load(r)
   return ''.join(x[0] for x in data[0] if x[0])
  except Exception:
   if attempt==4:raise
   time.sleep(60 if attempt>0 else 30)
def translate(batch):
 text='\n'.join(f'⟦{i:05d}⟧\n{s}\n' for i,s in enumerate(batch))
 result=request(text)
 parts=re.split(r'⟦\s*(\d+)\s*⟧',result)
 mapped={int(parts[i]):parts[i+1].strip() for i in range(1,len(parts)-1,2)}
 if set(mapped)!=set(range(len(batch))):
  return {s:request(s).strip() for s in batch}
 return {s:mapped[i] for i,s in enumerate(batch)}
print(f'{len(pending)} pending strings in {len(batches)} batches',flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
 futures={pool.submit(translate,b):b for b in batches}
 for count,future in enumerate(concurrent.futures.as_completed(futures),1):
  cache.update(future.result())
  if count%10==0 or count==len(batches):
   path.write_text(json.dumps(cache,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
   print(f'{count}/{len(batches)} batches; {len(cache)}/{len(source)} strings',flush=True)
path.write_text(json.dumps(cache,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
