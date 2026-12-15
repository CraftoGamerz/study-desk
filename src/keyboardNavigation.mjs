export function nextByDirection(rects,index,key){
 if(!rects.length)return -1;
 if(index<0)return 0;
 if(key==='Home')return 0;
 if(key==='End')return rects.length-1;
 const from=rects[index],horizontal=key==='ArrowLeft'||key==='ArrowRight',sign=key==='ArrowLeft'||key==='ArrowUp'?-1:1;
 let best=index,score=Infinity;
 rects.forEach((r,i)=>{if(i===index)return;const dx=r.x-from.x,dy=r.y-from.y,forward=(horizontal?dx:dy)*sign,cross=Math.abs(horizontal?dy:dx);if(forward<4)return;const value=forward+cross*5;if(value<score){best=i;score=value;}});
 return best;
}
