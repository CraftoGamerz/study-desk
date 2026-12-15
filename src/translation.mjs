export function bengaliTranslationUrl(text){
 const value=String(text||'').trim().slice(0,5000);
 return value?'https://translate.google.com/?langpair=en%7Cbn&sl=en&tl=bn&text='+encodeURIComponent(value)+'&op=translate':null;
}
export function cropPixels(rect,width,height){
 if(!rect||![rect.x,rect.y,rect.w,rect.h,width,height].every(Number.isFinite)||rect.w<=0||rect.h<=0||width<=0||height<=0)throw Error('Select an image area first.');
 const x=Math.max(0,Math.min(width-1,Math.floor(rect.x*width))),y=Math.max(0,Math.min(height-1,Math.floor(rect.y*height)));
 return {x,y,width:Math.max(1,Math.min(width-x,Math.ceil(rect.w*width))),height:Math.max(1,Math.min(height-y,Math.ceil(rect.h*height)))};
}
export function cropPdfCanvas(canvas,rect){
 if(!canvas?.width||!canvas?.height)throw Error('Wait for this page to finish rendering.');
 const r=cropPixels(rect,canvas.width,canvas.height),scale=Math.min(1,1800/Math.max(r.width,r.height));
 const output=document.createElement('canvas');output.width=Math.max(1,Math.round(r.width*scale));output.height=Math.max(1,Math.round(r.height*scale));
 const ctx=output.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,output.width,output.height);ctx.drawImage(canvas,r.x,r.y,r.width,r.height,0,0,output.width,output.height);
 return output.toDataURL('image/png');
}
