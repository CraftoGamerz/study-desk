import React,{useState} from 'react';
import {Play,Braces,Network,Calculator,Cpu,CircuitBoard,BookOpen,Database,FlaskConical} from 'lucide-react';
import {videoKey} from './studyFlow.mjs';
const subjects=[
 [/algorithm|structure/i,Network,'indigo'],[/math|statistic/i,Calculator,'slate'],
 [/oop|java|programming|python/i,Braces,'plum'],[/operating|processor|computer/i,Cpu,'ocean'],
 [/electr|circuit/i,CircuitBoard,'copper'],[/database|data mining/i,Database,'indigo'],
 [/lab|workshop/i,FlaskConical,'slate']
];
function Cover({title}){
 const [,Icon,tone]=subjects.find(([test])=>test.test(title))||[null,BookOpen,'slate'];
 return <span className={'lesson-cover cover-'+tone}><Icon strokeWidth={1.15}/><span>{title}</span></span>
}
export default function VideoThumbnail({url,videoId,subject}){
 const id=videoKey(url)||(/^[\w-]{11}$/.test(videoId||'')?videoId:null);
 const [failed,setFailed]=useState(null);
 if(!id)return null;
 return <span className="video-thumbnail" aria-hidden="true">{failed===id?(subject?<Cover title={subject}/>:<Play size={18}/>):<img src={'https://i.ytimg.com/vi/'+id+'/mqdefault.jpg'} alt="" width="80" height="45" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(id)}/>}</span>;
}
