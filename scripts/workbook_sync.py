"""Saved-file synchronization. Patch only selected OOXML cells; preserve other ZIP parts."""
import sys,json,re,zipfile,os,shutil,hashlib,time
from pathlib import Path
from datetime import datetime,date
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape,quoteattr
import openpyxl
from openpyxl.utils.datetime import to_excel
NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
def value(v):
 if isinstance(v,(date,datetime)):return v.isoformat()[:10]
 return '' if v is None else v
def snapshot(p):
 w=openpyxl.load_workbook(p,data_only=False);cached=openpyxl.load_workbook(p,data_only=True)
 result={}
 for sh in w:
  cells={}
  for row in sh:
   for c in row:
    if c.value is None:continue
    item={'value':value(cached[sh.title][c.coordinate].value if c.data_type=='f' else c.value)}
    if c.data_type=='f':item['formula']=c.value
    if c.hyperlink and c.hyperlink.target:item['url']=c.hyperlink.target
    cells[c.coordinate]=item
  result[sh.title]={'cells':cells,'maxRow':sh.max_row}
 return {'sheets':result,'hash':hashlib.sha256(p.read_bytes()).hexdigest()}
def write(p,changes,backup):
 if (p.parent/('~$'+p.name)).exists():raise ValueError('LOCKED: Save and close this workbook in Excel, then retry sync.')
 original=p.read_bytes();w=openpyxl.load_workbook(p,data_only=False)
 z=zipfile.ZipFile(p);parts={n:z.read(n) for n in z.namelist()};infos=z.infolist();z.close()
 rels={x.attrib['Id']:x.attrib['Target'] for x in ET.fromstring(parts['xl/_rels/workbook.xml.rels'])}
 sheetPaths={x.attrib['name']:'xl/'+rels[x.attrib['{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id']].lstrip('/') for x in ET.fromstring(parts['xl/workbook.xml']).find('{'+NS+'}sheets')}
 sheetPaths={k:v.replace('xl/xl/','xl/') for k,v in sheetPaths.items()}
 for ch in changes:
  sh=w[ch['sheet']];coord=ch['cell'];c=sh[coord];old=value(c.value)
  if c.data_type=='f':raise ValueError('FORMULA: Calculated cells are read-only.')
  if old!=ch.get('expected',''):raise ValueError('CONFLICT: '+ch['sheet']+'!'+coord+' changed in Excel. Refresh before editing it again.')
  if any(coord in merged for merged in sh.merged_cells.ranges):raise ValueError('MERGED: Edit merged headings in Excel.')
  v=ch['value']
  if not isinstance(v,(str,int,float,bool)) or isinstance(v,str) and len(v)>10000:raise ValueError('Invalid cell value.')
  for dv in sh.data_validations.dataValidation:
   if coord in dv.sqref and dv.type=='list' and dv.formula1 and dv.formula1.startswith('"') and v!='' and str(v) not in dv.formula1.strip('"').split(','):raise ValueError('VALIDATION: Choose one of '+dv.formula1)
  file=sheetPaths[ch['sheet']];xml=parts[file].decode('utf8');pat=r'<(?:\w+:)?c\b[^>]*\br="'+re.escape(coord)+r'"[^>]*(?:/>|>.*?</(?:\w+:)?c>)';m=re.search(pat,xml,re.S)
  attrs=m.group(0).split('>')[0].rstrip('/')[2:] if m else ' r="'+coord+'"'
  attrs=re.sub(r'\s+t="[^"]*"','',attrs)
  if ch.get('date') and v:
   v=to_excel(datetime.fromisoformat(v),w.epoch)
   if not c.is_date:
    # Preserve column's existing date style when present; otherwise store an ISO string.
    v=ch['value']
  if isinstance(v,bool):cell='<c'+attrs+' t="b"><v>'+str(int(v))+'</v></c>'
  elif isinstance(v,(int,float)):cell='<c'+attrs+'><v>'+str(v)+'</v></c>'
  else:cell='<c'+attrs+' t="inlineStr"><is><t xml:space="preserve">'+escape(v)+'</t></is></c>'
  if m:xml=xml[:m.start()]+cell+xml[m.end():]
  else:
   rowpat=r'(<row\b[^>]*\br="'+str(c.row)+r'"[^>]*>)(.*?)(</row>)';rm=re.search(rowpat,xml,re.S)
   if not rm:raise ValueError('STRUCTURE: Row moved or no longer exists. Refresh the workbook.')
   # Insert in numeric column order for Excel compatibility.
   from openpyxl.utils.cell import column_index_from_string
   content=rm.group(2);insert=len(content)
   for cm in re.finditer(r'<c\b[^>]*\br="([A-Z]+)\d+"',content):
    if column_index_from_string(cm.group(1))>c.column:insert=cm.start();break
   content=content[:insert]+cell+content[insert:];xml=xml[:rm.start(2)]+content+xml[rm.end(2):]
  parts[file]=xml.encode('utf8')
  if c.hyperlink and c.hyperlink.id and isinstance(ch['value'],str) and re.match('^https?://',ch['value']):
   relfile=str(Path(file).parent/'_rels'/(Path(file).name+'.rels')).replace('\\','/')
   if relfile in parts:
    relxml=parts[relfile].decode('utf8')
    def target(match):
     tag=match.group(0)
     return re.sub(r'Target="[^"]*"','Target='+quoteattr(ch['value']),tag) if re.search(r'\bId="'+re.escape(c.hyperlink.id)+'"',tag) else tag
    parts[relfile]=re.sub(r'<(?:\w+:)?Relationship\b[^>]*/>',target,relxml).encode('utf8')
  c.value=ch['value']
 # Request recalculation in Excel, preserving formula XML and existing caches until native recalculation.
 wb=parts['xl/workbook.xml'].decode('utf8')
 wb=re.sub(r'<(?:\w+:)?calcPr\b[^>]*/>', '<calcPr calcId="191029" fullCalcOnLoad="1" forceFullCalc="1"/>',wb)
 parts['xl/workbook.xml']=wb.encode('utf8')
 backup=Path(backup);backup.mkdir(parents=True,exist_ok=True);shutil.copy2(p,backup/(str(time.time_ns())+'-'+p.name))
 tmp=p.with_name(p.stem+'.study-desk-'+str(time.time_ns())+'.xlsx')
 try:
  with zipfile.ZipFile(tmp,'w') as out:
   for info in infos:out.writestr(info,parts[info.filename])
  openpyxl.load_workbook(tmp,read_only=True).close()
  if p.read_bytes()!=original:raise ValueError('CONFLICT: Workbook changed while saving; original was not overwritten.')
  os.replace(tmp,p)
 finally:
  if tmp.exists():tmp.unlink()
 return snapshot(p)
if __name__=='__main__':
 try:
  request=json.loads(sys.stdin.read());p=Path(request['path']);result=write(p,request['changes'],request['backup']) if request.get('changes') else snapshot(p);print(json.dumps(result,ensure_ascii=False,default=str))
 except Exception as e:print(json.dumps({'error':str(e)},ensure_ascii=False));sys.exit(1)
