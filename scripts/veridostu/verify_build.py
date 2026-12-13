"""Check final files, canonical URLs and internal links for root and subpath builds."""
import json,os,sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit,unquote
import xml.etree.ElementTree as ET
root=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
base=os.environ.get('PUBLIC_BASE_PATH','/').rstrip('/')
origin=os.environ.get('PUBLIC_SITE_URL','https://veridostu.com').rstrip('/')
errors=[];checked=0
class Page(HTMLParser):
 def __init__(self):super().__init__();self.links=[];self.canonical=None;self.lang=None;self.robots=None
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='html':self.lang=a.get('lang')
  if tag=='link' and a.get('rel')=='canonical':self.canonical=a.get('href')
  if tag=='meta' and a.get('name')=='robots':self.robots=a.get('content','')
  for key in ['href','src','poster','action']:
   if a.get(key):self.links.append(a[key])
def exists(path):
 p=root/unquote(path).lstrip('/')
 return p.is_file() or (p/'index.html').is_file()
for file in root.rglob('*.html'):
 p=Page();p.feed(file.read_text());checked+=1
 # Preview-only routes can intentionally omit canonical metadata.
 if p.canonical and not p.canonical.startswith(origin+base+'/'):errors.append(f'{file}: wrong canonical {p.canonical}')
 for link in p.links:
  u=urlsplit(link)
  if u.scheme or u.netloc or not u.path.startswith('/'):continue
  if base and not (u.path==base or u.path.startswith(base+'/')):errors.append(f'{file}: missing base: {link}');continue
  path=u.path[len(base):] if base else u.path
  if not exists(path):errors.append(f'{file}: missing local file: {link}')
for loc in ET.parse(root/'sitemap.xml').getroot().iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc'):
 url=loc.text or ''
 if not url.startswith(origin+base+'/'):errors.append('Wrong sitemap base: '+url);continue
 path=urlsplit(url).path[len(base):]
 if not exists(path):errors.append('Missing sitemap page: '+url);continue
 p=Page();p.feed((root/path.lstrip('/')/'index.html').read_text())
 if p.lang!='tr' or 'noindex' in (p.robots or ''):errors.append('Nonindexable sitemap entry: '+url)
 if p.canonical!=url:errors.append(f'Canonical differs from sitemap: {p.canonical} != {url}')
for kind in ['tools','models','prices']:
 cards=json.loads((root/f'data/{kind}-cards.json').read_text())
 if not cards:errors.append('Empty cards: '+kind)
 for card in cards:
  if not card['url'].startswith(('http://','https://',base+'/')):errors.append('Invalid card URL: '+str(card))
if errors:
 print('\n'.join(errors[:35]));print(f'{len(errors)} failures in {checked} HTML files');sys.exit(1)
print(f'PASS: {checked} HTML files, sitemap/canonical URLs, 3 catalogue feeds and local links; base={base or "/"}')
