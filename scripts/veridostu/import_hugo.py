"""Copy Hugo snapshots into the Astro catalogue without changing the source project."""
import hashlib,json,re,sys,unicodedata
from pathlib import Path
root=Path(__file__).resolve().parents[2]
source=Path(sys.argv[1]) if len(sys.argv)>1 else Path('/Users/mac/Desktop/veridostu/veridostu-hugo')
def write(name,data):
 text=json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n'
 (root/'src/data'/name).write_text(text)
def slug(title,url):
 text=unicodedata.normalize('NFKD',title.replace('ı','i')).encode('ascii','ignore').decode().lower()
 return (re.sub('[^a-z0-9]+','-',text).strip('-') or 'arac')+'-'+hashlib.sha256(url.encode()).hexdigest()[:8]
translations=json.loads((source/'datasets/translations-tr.json').read_text())
tools=[];seen=set()
for group in json.loads((source/'datasets/ai-toolbox.json').read_text()):
 for term in group['list']:
  for t in term['links']:
   if t['url'] in seen: raise ValueError('Duplicate URL '+t['url'])
   seen.add(t['url'])
   if t['url'] not in translations: raise ValueError('Missing Turkish description '+t['url'])
   tools.append(dict(id=slug(t['title'],t['url']),name=t['title'],url=t['url'],category=group['taxonomy'],description=translations[t['url']],pricing=t.get('price_tr','Belirtilmemiş'),source=t.get('source','AI Toolbox')))
write('catalogue.json',tools)
for name in ['models.json','prices.json']:
 write(name,json.loads((source/'exampleSite/data'/name).read_text()))
(root/'src/data/ai-toolbox-license.md').write_text((source/'datasets/ai-toolbox-license.md').read_text())
print(f'{len(tools)} Turkish tools imported; model/price timestamps preserved.')
