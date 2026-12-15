import {tasksOf} from './model.mjs';
import {primaryVideo,videoKey} from './studyFlow.mjs';
import {resumePage} from './bookFiles.mjs';
export function resumeResource(item,catalog,state){
 const route=new URLSearchParams(item.url?.startsWith('#')?item.url.slice(1):'');
 const pdf=catalog.pdfs.find(p=>p.id===route.get('pdf'));
 if(pdf){const page=resumePage(pdf,state);return {pdf,page,url:'#view=reader&pdf='+pdf.id+'&page='+page,title:pdf.title,section:pdf.collection,actions:[{label:'Resume page '+page,url:'#view=reader&pdf='+pdf.id+'&page='+page},{label:'Open original',url:'/api/file/'+pdf.id+'#page='+page,external:true},{label:'Collection',url:'#view=library&collection='+encodeURIComponent(pdf.collection)}]};}
 const linked=route.get('view')==='reading'&&catalog.pdfs.find(p=>p.id===state.reading?.[route.get('book')]?.pdfId);
 if(linked)return {title:item.title,pdf:linked,page:1,url:item.url,section:'Linked digital copy · paper checkpoint kept separately',actions:[{label:'Paper checkpoint',url:item.url},{label:'Read digital copy',url:'#view=reader&pdf='+linked.id+'&page='+resumePage(linked,state)},{label:'Change digital copy',url:item.url}]};
 const rows=tasksOf(catalog),key=videoKey(item.url)||(item.id.startsWith('video:')?item.id.slice(6):null);
 const topic=rows.find(t=>t.id===route.get('row'))||(key?rows.find(t=>videoKey(primaryVideo(t))===key):null);
 if(topic){const base='#view=library&book='+topic.bookId+'&sheet='+topic.sheetId,video=primaryVideo(topic);return {title:topic.title,section:topic.collection+' · '+topic.sheetName,video,url:base+'&row='+topic.id,actions:[{label:'Open topic',url:base+'&row='+topic.id},{label:'Open section',url:base},...(video?[{label:'Watch video',url:video,external:true}]:[])]};}
 return {title:item.title,url:item.url,video:videoKey(item.url)?item.url:null,missing:route.get('view')==='reader',actions:[{label:'Resume',url:item.url}, {label:item.kind==='Book'?'Link digital copy':'Library',url:item.kind==='Book'?item.url:'#view=library'}]};
}
