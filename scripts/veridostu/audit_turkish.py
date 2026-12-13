"""Find reader-facing strings left outside the Turkish build dictionary."""
import json,re,sys
from pathlib import Path
from html.parser import HTMLParser
root=Path(__file__).resolve().parents[2];site=root/(sys.argv[1] if len(sys.argv)>1 else 'dist')
d=json.loads((root/'src/data/translations-tr.json').read_text());translated=set(d.values())
brands=set(json.loads((root/'src/data/brand-names.json').read_text()));brands.update(v for m in json.loads((root/'src/data/models.json').read_text())['models'] for v in [m['name'],m['provider']])
left={}
def add(text,file):
 s=re.sub(r'\s+',' ',text).strip()
 if not s or s in translated or s in brands or not re.search('[a-zA-Z]{2}',s):return
 if re.search('[çğıöşüÇĞİÖŞÜâÂ]',s):return
 if re.match(r'^(?:https?://|mailto:|[\w.-]+@[\w.-]+\.)',s):return
 if re.fullmatch(r'[a-zA-Z0-9_.+~/-]+',s) and not re.search(r'(?i)^(?:about|home|tools|features|pricing|contact|search|free|limits|scenario|writing)$',s):return
 left.setdefault(s,str(file.relative_to(site)))
class Audit(HTMLParser):
 def __init__(self,file):super().__init__();self.skip=0;self.file=file
 def handle_starttag(self,tag,attrs):
  if tag in ['script','style','code','pre','svg','math']:self.skip+=1
  a=dict(attrs)
  for k in ['alt','title','placeholder','aria-label']:
   if k in a:add(a[k],self.file)
  if tag=='meta' and a.get('name')=='description':add(a.get('content',''),self.file)
 def handle_endtag(self,tag):
  if tag in ['script','style','code','pre','svg','math']:self.skip=max(0,self.skip-1)
 def handle_data(self,s):
  if not self.skip:add(s,self.file)
for file in site.rglob('*.html'):
 if 'preview' not in file.parts:Audit(file).feed(file.read_text())
(root/'.local-review/untranslated.json').write_text(json.dumps(left,ensure_ascii=False,indent=2)+'\n')
print(f'{len(left)} strings to inspect: .local-review/untranslated.json')
for text,file in list(left.items())[:90]:print(file+': '+text)
