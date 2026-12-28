import {exteriorLayer} from './panes.js'
let api,horizon,writer,sites,capacity,bytes
const rooms=new Map()
let temp=0,last=0
function install(x){
 const i=new WebAssembly.Instance(x.code)
 api=i.exports
 const need=x.data.byteLength
 api.memory.grow(Math.ceil((need+5242880)/65536))
 new Uint8Array(api.memory.buffer,api.__heap_base.value,need).set(new Uint8Array(x.data))
 temp=api.__heap_base.value+need
 last=api.memory.buffer.byteLength
 writer=new Float32Array(api.memory.buffer,x.m,16)
 horizon=x.horizon
 sites=x.sites
 bytes=new Uint8Array(api.memory.buffer)
 capacity=x.totalBytes
 self.postMessage({ready:true})
}
function onboard(x){
 const n=x.solid.byteLength
 if(temp+n>last)throw new Error('Room visibility budget exceeded')
 bytes.set(new Uint8Array(x.solid),temp)
 rooms.set(x.key,[temp,n/52])
 temp+=n
}
function begin(matrix,padding,erase,sweep){
 writer.set(matrix)
 api.begin(writer.byteOffset,padding,erase,sweep)
}
function inside(planes,box){
 for(let i=0;i<24;i+=4){
    const x=planes[i],y=planes[i+1],z=planes[i+2]
    if(x*box[x>0?3:0]+y*box[y>0?4:1]+z*box[z>0?5:2]+planes[i+3]<0)return false
 }
 return true
}
function predict(x){
 const {seq,pos,r,planes,lens,clear,room,margin}=x
 const maps=x.buffer||new ArrayBuffer(capacity)
 const raw=new Uint8Array(maps)
 const address=api.transfer(),span=256*144*4
 if(room){
  const [p,n]=rooms.get(room)
  begin(x.indoor,margin,1,r)
  api.raster(p,n,1)
  raw.set(bytes.subarray(address,address+span),capacity-span*2)
  if(clear)exteriorLayer(api,clear,x.aspect)
 }
 begin(x.wide,margin,room&&clear?0:1,r)
 for(const [p,n,b] of horizon)if(inside(planes,b))api.raster(p,n,0)
 const counts=new Int32Array(maps,0,sites.length)
 const a=pos[0],b=pos[1],c=pos[2]
 for(let j=0;j<sites.length;j++){
   const t=sites[j]
   if(t.box&&!inside(planes,t.box)){counts[j]=-1;continue}
   const cut=t.limit*lens+r
   const m=api.cull(t.bin,t.tmp,t.n,a,b,c,cut*cut)&0xffffff
   counts[j]=m
   if(m&&m<t.n)raw.set(bytes.subarray(t.tmp,t.tmp+t.n),t.offset)
 }
 raw.set(bytes.subarray(address,address+span),capacity-span)
 self.postMessage({seq,maps},[maps])
}
self.onmessage=({data:x})=>{
 try{
   if(x.code)install(x)
   else if(x.solid)onboard(x)
   else predict(x)
 }catch(e){postMessage({failure:String(e)})}
}
