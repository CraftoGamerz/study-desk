import React,{useState} from 'react';
import {Play} from 'lucide-react';
import {videoKey} from './studyFlow.mjs';
export default function VideoThumbnail({url,videoId}){
 const id=videoKey(url)||(/^[\w-]{11}$/.test(videoId||'')?videoId:null);
 const [failed,setFailed]=useState(null);
 if(!id)return null;
 return <span className="video-thumbnail" aria-hidden="true">{failed===id?<Play size={18}/>:<img src={'https://i.ytimg.com/vi/'+id+'/mqdefault.jpg'} alt="" width="80" height="45" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(id)}/>}</span>;
}
