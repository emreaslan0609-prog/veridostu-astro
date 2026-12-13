"""Refresh provider snapshots. No DB or API key. Preserve old files if either download fails."""
import json, urllib.request
from datetime import datetime,timezone
from pathlib import Path
root=Path(__file__).resolve().parents[2]/'src/data'
def fetch(url):
 req=urllib.request.Request(url,headers={'User-Agent':'VeriDostu/1.0 (+https://veridostu.com)'})
 with urllib.request.urlopen(req,timeout=60) as r:return json.load(r)
raw=fetch('https://openrouter.ai/api/v1/models')
models=[]
for item in raw['data']:
 pricing=item.get('pricing',{});architecture=item.get('architecture',{})
 # Never silently turn missing provider pricing into a zero-cost model.
 if pricing.get('prompt') is None or pricing.get('completion') is None:continue
 models.append(dict(id=item['id'],name=item['name'],provider=item['id'].split('/')[0],context=item['context_length'],input_price=float(pricing['prompt'])*1_000_000,output_price=float(pricing['completion'])*1_000_000,free=item['id'].endswith(':free') and float(pricing['prompt'])==0 and float(pricing['completion'])==0,inputs=architecture.get('input_modalities',[]),outputs=architecture.get('output_modalities',[])))
prices=fetch('https://agipicks.com/data/tools.json')
if not models or prices.get('license')!='CC-BY-4.0' or not prices.get('tools'):raise ValueError('Empty or unsupported source data')
labels={'free':'Ücretsiz','freemium':'Ücretsiz plan','paid':'Ücretli','contact':'İletişime geçin','usage-based':'Kullanıma göre'}
for tool in prices['tools']:
 if not tool.get('currency') or not tool.get('url','').startswith('https://'):raise ValueError('Invalid price record')
 tool['pricingModelTr']=labels.get(tool.get('pricingModel'),'Diğer')
 for plan in tool['plans']:
  plan['nameTr']=plan['name'];plan['unitTr']=plan.get('unit','')
  for key in ['monthly','annualPerMonth']:
   if plan.get(key) is not None and (not isinstance(plan[key],(int,float)) or plan[key]<0):raise ValueError('Invalid amount')
now=datetime.now(timezone.utc).isoformat()
prices['attribution']='Data: AGIPicks (https://agipicks.com/data/), CC BY 4.0'
for name,data in [('models.json',{'updated':now,'models':models}),('prices.json',prices)]:
 temp=root/(name+'.tmp');temp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n');temp.replace(root/name)
print(f'Updated {len(models)} models and {len(prices["tools"])} tools. Rebuild to publish snapshots.')
