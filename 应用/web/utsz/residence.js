const retain=new URLSearchParams(location.search).has('cpuCopy')
export const sources={count:0,bytes:0}
export function once(tex){
 if(retain||!tex.image?.data?.byteLength||tex.onUpdate)return tex
 tex.onUpdate=uploaded
 return tex
}
function uploaded(t){
 const image=t.image
 if(image&&image.data){
   sources.count++;sources.bytes+=image.data.byteLength
   image.data=null
 }
 t.onUpdate=null
}
