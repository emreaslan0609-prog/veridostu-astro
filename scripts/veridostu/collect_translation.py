"""Collect rendered reader-facing strings; leave code, IDs, brands and URLs intact."""
import json,re
from pathlib import Path
from html.parser import HTMLParser
root=Path(__file__).resolve().parents[2]
brands=set()
for f in (root/'src/content/tools').glob('*/en.yml'):
 # Brand names are read from rendered tool metadata below, plus the imported catalogue.
 for line in f.read_text().splitlines():
  if line.startswith('name: '):brands.add(line[6:].strip().strip('"\''))
brands.update(t['name'] for t in json.loads((root/'src/data/catalogue.json').read_text()))
brands.update(['VeriDostu','veridostu','aigotools','AIGOTOOLS','Google','OpenAI','Anthropic','Microsoft','GitHub','OpenRouter','AGIPicks','API','USD','EUR','TL','MIT','CC BY 4.0'])
strings=set()
def add(s):
 s=re.sub(r'\s+',' ',s).strip()
 if not s or s in brands or not re.search('[a-zA-Z]{2}',s):return
 if re.fullmatch(r'[\d\W]+',s):return
 if re.match(r'^(?:https?://|mailto:|/[a-zA-Z]|[\w.+-]+@[\w.-]+\.)',s):return
 # Existing Turkish prose needs no round-trip translation.
 if re.search('[çğıöşüÇĞİÖŞÜ]',s):return
 strings.add(s)
class Collect(HTMLParser):
 def __init__(self):super().__init__();self.skip=0
 def handle_starttag(self,tag,attrs):
  if tag in ['script','style','code','pre']:self.skip+=1
  for k,v in attrs:
   if v and k in ['title','alt','placeholder','aria-label']:add(v)
   if tag=='meta' and dict(attrs).get('name')=='description' and k=='content':add(v)
 def handle_endtag(self,tag):
  if tag in ['script','style','code','pre']:self.skip=max(0,self.skip-1)
 def handle_data(self,data):
  if not self.skip:add(data)
for f in (root/'dist').rglob('*.html'):
 Collect().feed(f.read_text())
# Include lazy-loaded cards, and shared strings that appear through client interactions.
for f in (root/'dist/data').glob('*.json'):
 def visit(x,key=''):
  if isinstance(x,dict):
   for k,v in x.items():visit(v,k)
  elif isinstance(x,list):
   for v in x:visit(v,key)
  elif isinstance(x,str) and key in ['description','label','category','tag']:add(x)
 visit(json.loads(f.read_text()))
(root/'src/data/translation-source.json').write_text(json.dumps(sorted(strings),ensure_ascii=False,indent=2)+'\n')
(root/'src/data/brand-names.json').write_text(json.dumps(sorted(brands),ensure_ascii=False)+'\n')
print(f'{len(strings)} strings; {sum(len(s) for s in strings):,} characters; {len(brands)} preserved brand names')
