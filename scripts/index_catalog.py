"""Read originals only. Generate a portable catalog with stable source-location IDs."""
from pathlib import Path
from urllib.parse import unquote,urlparse
from datetime import datetime,date
import json,hashlib,re,argparse,os
import openpyxl
from openpyxl.utils.cell import range_boundaries,get_column_letter
from pypdf import PdfReader

APP=Path(__file__).resolve().parents[1];ROOT=APP.parent
parser=argparse.ArgumentParser();parser.add_argument('--source');parser.add_argument('--output');args=parser.parse_args()
source=json.loads(Path(args.source).read_text(encoding='utf8')) if args.source else None
scan_warnings=[]
if source:
 ROOT=Path(source['path']).resolve();found=[]
 allowed={'.pdf','.xlsx','.docx','.pptx','.txt','.md','.csv','.png','.jpg','.jpeg','.webp','.zip','.py','.ipynb','.java','.c','.cpp','.js','.ts','.sql'}
 for directory,dirs,names in os.walk(ROOT,followlinks=False):
  depth=len(Path(directory).relative_to(ROOT).parts)
  dirs[:]=[d for d in dirs if source.get('recursive') and depth<8 and not d.startswith('.') and d not in ['node_modules','user-data','dist','__pycache__'] and not (Path(directory)/d).is_symlink()]
  for name in names:
   p=Path(directory)/name
   if name.startswith(('.', '~$')) or p.is_symlink() or p.suffix.lower() not in allowed:continue
   if not p.resolve().is_relative_to(ROOT):continue
   if len(found)>=1000:scan_warnings.append('Scan limited to 1000 supported files. Narrow the folder.');dirs[:]=[];break
   found.append(p.relative_to(ROOT).as_posix())
  if len(found)>=1000:break
 registry=[dict(id=hashlib.sha256((source['id']+'|'+p).encode()).hexdigest()[:16],file=p) for p in found if p.lower().endswith('.xlsx')]
 manifest={'files':[{'path':p} for p in found]}
else:
 raise ValueError('A connected folder is required.')
files={};by_path={};active=set();warnings=[]
def key(s):return hashlib.sha256(((source['id']+'|') if source else '').encode()+s.encode()).hexdigest()[:16]
def group(p):
 if source:return source['collection']
 for n in range(4,8):
  if f'Semester-{n}/' in p:return f'Semester {n}'
 if 'Internal-1' in p or 'exam-prep-' in p:return 'Internal 1'
 if 'Academic Journey' in p:return 'Personal growth'
 return 'Semester 3'
def register(p):
 p=p.resolve()
 if not p.is_relative_to(ROOT) or not p.is_file():return None
 if not source and (p.suffix.lower() not in ['.pdf','.xlsx'] or re.search(r'Internal-1|exam-prep-',p.as_posix(),re.I)):return None
 if source and p.suffix.lower() not in allowed:return None
 rel=p.relative_to(ROOT).as_posix()
 if rel not in by_path:
  fid=key(rel);by_path[rel]=fid;files[fid]={'path':rel,'mime':'application/pdf' if p.suffix.lower()=='.pdf' else 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' if p.suffix.lower()=='.xlsx' else 'application/octet-stream'}
  if source:files[fid]['sourceId']=source['id']
 return by_path[rel]
for item in manifest['files']:register(ROOT/item['path'])
def link(target,book):
 if not target:return None
 target=str(target)
 if target.startswith('#'):return {'type':'sheet','target':target[1:]}
 if re.match(r'^https?://',target,re.I):return {'type':'web','url':target}
 if re.match(r'^[a-z]+:',target,re.I) and not re.match(r'^[A-Za-z]:[\\/]',target):return None
 raw,_,fragment=target.partition('#');p=Path(unquote(raw).replace('\\','/'))
 if not p.is_absolute():p=book.parent/p
 fid=register(p)
 if fid:
  active.add(fid);page=re.search(r'page=(\d+)',fragment)
  return {'type':'file','id':fid,'page':int(page.group(1)) if page else 1}
 return None
def value(v):
 if v is None:return ''
 if isinstance(v,(datetime,date)):return v.isoformat()[:10]
 return str(v) if not isinstance(v,(int,float,bool)) else v
books=[];tasks=0
for spec in registry:
 path=ROOT/spec['file']
 try:
  if source and path.stat().st_size>50*1024*1024:raise ValueError('Workbook exceeds 50 MiB indexing limit; download remains available.')
  w=openpyxl.load_workbook(path,data_only=True);form=openpyxl.load_workbook(path,data_only=False)
 except Exception as e:
  warnings.append(spec['file']+': '+str(e));continue
 b={'id':spec['id'],'fileId':register(path),'path':spec['file'],'title':path.stem.replace('_',' '),'collection':group(spec['file']),'sheets':[]}
 for ws in w:
  sid=key(spec['file']+'|'+ws.title);rows=[];header_map={};task_ranges=[];headers={}
  for table in ws.tables.values():
   a,start,c,end=range_boundaries(table.ref)
   h={get_column_letter(col):str(ws.cell(start,col).value or '') for col in range(a,c+1)}
   headers.update(h)
   for rn in range(start+1,end+1):header_map[rn]=h
   if ws.title not in ['Resource updates','Video library','Reading tracker','Session log','Vocabulary','Practice summary','Start here']:
    task_ranges.extend(range(start+1,end+1))
  # Some internal files have no native Excel table. Detect a populated header row.
  if not header_map:
   for rn in range(1,min(ws.max_row,12)+1):
    vals=[str(c.value or '') for c in ws[rn]]
    if sum(bool(v) for v in vals)>=(1 if source else 4) and any(re.fullmatch(r'(syllabus )?topic( group)?|module|chapter|task|title|book title',v.strip(),re.I) for v in vals):
     headers={get_column_letter(i+1):v for i,v in enumerate(vals)}
     for n in range(rn+1,ws.max_row+1):header_map[n]=headers
     if source and ws.title not in ['Resource updates','Video library','Reading tracker','Session log','Vocabulary','Practice summary','Start here']:task_ranges.extend(range(rn+1,ws.max_row+1))
     break
  for cells in ws:
   out=[];rn=cells[0].row
   for c in cells:
    f=form[ws.title][c.coordinate]
    if c.value is None and f.data_type!='f':continue
    v=value(c.value)
    if v=='' and f.data_type=='f':v=''
    item={'column':c.column_letter,'value':v}
    if f.data_type=='f':item['formula']=f.value
    target=c.hyperlink.target or ('#'+c.hyperlink.location if c.hyperlink.location else '') if c.hyperlink else ''
    l=link(target,path)
    if not l and isinstance(v,str) and re.match(r'^https?://\S+$',v):l=link(v,path)
    if l:item['link']=l
    out.append(item)
   if not out:continue
   h=header_map.get(rn,{})
   fields={h.get(c['column'],''):c['value'] for c in out}
   title=next((str(v) for k,v in fields.items() if re.search(r'^(syllabus topic group|topic|chapter|book|title|question id|project|milestone|focus)',k,re.I) and v),'')
   if not title:title=' · '.join(str(c['value']) for c in out if c['value']!='')[:150]
   task=rn in task_ranges and any(c['value']!='' for c in out)
   row={'id':key(spec['file']+'|'+ws.title+'|'+str(rn)),'number':rn,'cells':out,'title':title,'task':task}
   if h:row['headers']=h
   row['module']=str(next((v for k,v in fields.items() if re.search(r'^(module|unit|track|stage)',k,re.I)),''))
   maximum=next((v for k,v in fields.items() if k.lower()=='max marks'),None)
   if isinstance(maximum,(int,float)):row['maxMarks']=maximum
   answer=next((v for k,v in fields.items() if k.lower()=='answer page'),None)
   if isinstance(answer,(int,float)):
    for c in out:
     if c.get('link',{}).get('type')=='file' and files[c['link']['id']]['mime']=='application/pdf':c['link']['page']=int(answer)
   tasks+=int(task);rows.append(row)
  b['sheets'].append({'id':sid,'name':ws.title,'headers':headers,'rows':rows,'taskCount':sum(r['task'] for r in rows)})
 books.append(b);print(spec['id'],len(b['sheets']),'sheets')
section_maps={}
for x in []:
 fid=register(Path(x['file']))
 if fid:
  active.add(fid)
  section_maps[fid]=[{'title':{'start':'Revision guide','mock':'Mock paper','challenge':'Transfer challenge','key':'Worked answers','challenge-key':'Challenge solution'}.get(k,k),'page':v} for k,v in x['locations'].items() if k in ['start','mock','challenge','key','challenge-key']]
pdfs=[];previous_pdfs={}
if source and args.output:
 try:
  previous=json.loads((Path(args.output).parent/(source['id']+'.json')).read_text(encoding='utf8'))
  previous_pdfs={p['id']:p for p in previous.get('pdfs',[])}
 except (OSError,ValueError):pass
for fid,entry in list(files.items()):
 if entry['mime']!='application/pdf':continue
 p=ROOT/entry['path']
 try:
  if source and p.stat().st_size>50*1024*1024:raise ValueError('PDF exceeds 50 MiB indexing limit; download remains available.')
  fingerprint=str(p.stat().st_size)+':'+str(p.stat().st_mtime_ns)
  old=previous_pdfs.get(fid)
  if source and old and old.get('fingerprint')==fingerprint:
   pdfs.append({**old,'collection':group(entry['path'])});continue
  reader=PdfReader(p);pages=[]
  for n,page in enumerate(reader.pages,1):
   text=page.extract_text() or '';lines=[s.strip() for s in text.splitlines() if s.strip() and not re.fullmatch(r'\d+',s.strip())]
   page_links=[]
   for ref in page.get('/Annots',[]):
    annotation=ref.get_object();action=annotation.get('/A',{});action=action.get_object() if hasattr(action,'get_object') else action;uri=action.get('/URI')
    if uri and re.match(r'^https?://',str(uri),re.I) and str(uri) not in page_links:page_links.append(str(uri))
   pages.append({'number':n,'title':' · '.join(lines[:2])[:130] or f'Page {n}','text':text,'links':page_links})
  title=p.stem.replace('_',' ')
  sections=section_maps.get(fid,[])
  for s in sections:assert 1<=s['page']<=len(pages)
  pdfs.append({'id':fid,'path':entry['path'],'title':title,'collection':group(entry['path']),'pageCount':len(pages),'pages':pages,'sections':sections,'historical':False if source else fid not in active,**({'fingerprint':fingerprint} if source else {})})
 except Exception as e:warnings.append(entry['path']+': '+str(e))
catalog={'schemaVersion':1,'generatedAt':datetime.now().isoformat(timespec='seconds'),'workbooks':books,'pdfs':pdfs,'files':files,'warnings':scan_warnings+warnings}
(APP/'data').mkdir(exist_ok=True)
Path(args.output or APP/'data/catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,separators=(',',':')),encoding='utf8')
if not source:
 hashes={v['path']:hashlib.sha256((ROOT/v['path']).read_bytes()).hexdigest() for v in files.values()}
 (APP/'data/source-hashes.json').write_text(json.dumps(hashes,indent=2),encoding='utf8')
print(f'Indexed {len(books)} books, {len(pdfs)} PDFs, {tasks} task rows. Warnings: {warnings}')

