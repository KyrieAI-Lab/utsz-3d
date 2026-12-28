const W=256,H=144,stride=W+1
const hole=new Uint16Array((H+1)*stride)
export function exteriorLayer(api,mode,aspect){
 api.exterior()
 if(mode!==2)return
 const map=new Float32Array(api.memory.buffer,api.transfer(),W*H)
 const xPad=Math.ceil(.048*W/Math.max(.1,aspect))+2
 const yPad=Math.ceil(.048*H)+2
 for(let y=0;y<H;y++){
   let sum=0
   const last=y*stride
   for(let x=0;x<W;x++){
     sum+=+(map[y*W+x]>9e5)
     hole[last+stride+x+1]=hole[last+x+1]+sum
   }
 }
 if(hole[(H+1)*stride-1]===0)return
 for(let y=0;y<H;y++){
   const top=stride*Math.max(0,y-yPad),end=stride*Math.min(H,y+yPad+1)
   for(let x=0;x<W;x++){
     const cell=y*W+x
     if(map[cell]>9e5)continue
     const left=Math.max(0,x-xPad),right=Math.min(W,x+xPad+1)
     if(hole[end+right]-hole[end+left]!==hole[top+right]-hole[top+left])map[cell]=1e6
   }
 }
}
