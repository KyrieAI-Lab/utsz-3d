import {exteriorLayer} from './panes.js'
import * as T from 'three'
const tight=new URLSearchParams(location.search).has('stream')
const vp=new T.Matrix4()
let api,space,writer,blueprint
const stride=13
export async function openMask(){
 const opt=new URLSearchParams(location.search)
 if(api||opt.has('nomask'))return
 async function kernel(name){
   const r=await fetch('./'+name+'.bin')
   if(!r.ok)throw Error('Visibility module '+r.status)
   return WebAssembly.instantiate(await r.arrayBuffer())
 }
 try{
  const {instance,module}=await (opt.has('scalar')?kernel('scalar'):kernel('screen').catch(()=>kernel('scalar')))
  api=instance.exports;blueprint=module
  api.memory.grow(api.gather?848:608)
  space=api.__heap_base.value
  writer=alloc(16)
 }catch(e){console.warn('使用保守的几何边界检测',e);api=null}
}
function alloc(n,kind=Float32Array){
 const b=new kind(api.memory.buffer,space,n)
 space=(space+b.byteLength+15)&~15
 return b
}
export function tableBuffer(n,Type=Float32Array){
 return api?alloc(n,Type):new Type(n)
}
let flag=true
export function masked(boxes,mask,eye,max){
 return api&&flag?api.cull(boxes.byteOffset,mask.byteOffset,mask.length,eye.x,eye.y,eye.z,max*max):-1
}
export function hidden(x,y,z,a,b,c){return api&&flag&&api.hidden(x,y,z,a,b,c)}
const shellThreshold=Math.max(0,Number(new URLSearchParams(location.search).get('shell')??16384))
const list=[]
export function addShell(mesh){
 if(!api||mesh.userData.k!==0)return
 const g=mesh.geometry,xyz=g.attributes.position.array,idx=g.index.array
 const storage=[]
 function put(a,b,c,d){
  const A=3*a,B=3*b,C=3*c,D=d>=0?3*d:0
  storage.push(xyz[A],xyz[A+1],xyz[A+2],xyz[B],xyz[B+1],xyz[B+2],xyz[C],xyz[C+1],xyz[C+2],xyz[D],xyz[D+1],xyz[D+2],d<0?3:4)
 }
 for(let j=0;j<idx.length;j+=3){
  const a=idx[j],b=idx[j+1],c=idx[j+2],A=a*3,B=b*3,C=c*3
  const u=xyz[B]-xyz[A],v=xyz[B+1]-xyz[A+1],w=xyz[B+2]-xyz[A+2]
  const x=xyz[C]-xyz[A],y=xyz[C+1]-xyz[A+1],z=xyz[C+2]-xyz[A+2]
  const nx=v*z-w*y,ny=w*x-u*z,nz=u*y-v*x,n2=nx*nx+ny*ny+nz*nz
  if(n2<shellThreshold)continue
  let d=-1,h=0,r=0,t=0
  if(j+5<idx.length){
   const l=idx[j+3],m=idx[j+4],n=idx[j+5]
   const ab=l===a||m===a||n===a,bc=l===b||m===b||n===b,ca=l===c||m===c||n===c
   if(ab+bc+ca===2){
    d=l!==a&&l!==b&&l!==c?l:m!==a&&m!==b&&m!==c?m:n
    if(!ab){h=a;r=b;t=c}else if(!bc){h=b;r=c;t=a}else{h=c;r=a;t=b}
    const D=d*3
    const slope=nx*(xyz[D]-xyz[A])+ny*(xyz[D+1]-xyz[A+1])+nz*(xyz[D+2]-xyz[A+2])
    if(d===h||d===r||d===t||slope*slope>n2*.00000009)d=-1
   }
  }
  if(d>=0){put(h,r,d,t);j+=3}
  else put(a,b,c,-1)
 }
 if(!storage.length)return
 const data=alloc(storage.length)
 data.set(storage)
 list.push({box:g.boundingBox,data:data.byteOffset,count:storage.length/stride})
}
function prepare(cam,h,clear,r=0){
 vp.copy(cam.projectionMatrix)
 if(r>0){const scale=tight?.98:.967;vp.elements[0]*=scale;vp.elements[5]*=scale}
 writer.set(vp.multiply(cam.matrixWorldInverse).elements)
 api.begin(writer.byteOffset,1.15*144/Math.max(1,h),clear,r)
}
const rooms=new WeakMap()
function walls(room){
 let cached=rooms.get(room.group)
 if(cached)return cached
 const data=[],mx=new T.Matrix4(),w=new T.Vector3()
 const corner=new Float32Array(8*3)
 let tiles=0,slab=null
 const faces=[[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]]
 room.group.updateMatrixWorld(true)
 room.group.traverseVisible(node=>{
  if(!node.isInstancedMesh||node.geometry.type!=='BoxGeometry'||!node.name.startsWith('indoor/box/'))return
  const m=node.material
  if(m.transparent||!m.depthWrite||m.alphaTest||m.opacity<1)return
  for(let j=0;j<node.count;j++){
    node.getMatrixAt(j,mx);mx.premultiply(node.matrixWorld)
    w.setFromMatrixScale(mx)
   if(node.name==='indoor/box/stone'&&Math.abs(w.y-.07)<.00001&&Math.abs(mx.elements[13]+.035)<.000001&&
       Math.abs(mx.elements[0]-w.x)<.000001&&Math.abs(mx.elements[10]-w.z)<.000001){
      const {12:x,14:z}=mx.elements
      const a=slab??={cols:new Set(),x0:1e5,x1:-1e5,z0:1e5,z1:-1e5,w:w.x,h:w.z,broken:false}
      a.x0=Math.min(a.x0,x-w.x*.5);a.x1=Math.max(a.x1,x+w.x*.5)
      a.z0=Math.min(a.z0,z-w.z*.5);a.z1=Math.max(a.z1,z+w.z*.5)
      if(Math.abs(w.x-a.w)>.00001||Math.abs(w.z-a.h)>.00001)a.broken=true
      a.cols.add(x.toFixed(4)+','+z.toFixed(4))
      tiles++
      continue
   }
   const xy=w.x*w.y,xz=w.x*w.z,yz=w.y*w.z
    if(Math.max(xy,xz,yz)<.61)continue
    for(let k=0;k<8;++k){
     w.set((k&1)-.5,((k>>1)&1)-.5,(k>>2)-.5).applyMatrix4(mx).toArray(corner,k*3)
    }
    for(let k=0;k<6;k++)if((k<2?xy:k<4?xz:yz)>=.61){
     for(const i of faces[k])data.push(corner[i*3],corner[i*3+1],corner[i*3+2])
     data.push(4)
    }
  }
 })
 if(slab&&!slab.broken&&tiles===slab.cols.size){
   const {x0,z0,x1,z1,w,h,cols}=slab
   let ok=true
   for(let x=x0+w/2;x<x1;x+=w)for(let z=z0+h/2;z<z1;z+=h){
     if(!cols.has(x.toFixed(4)+','+z.toFixed(4)))ok=false
   }
   if(ok)for(let y of [0,-.07])data.push(x0,y,z0,x1,y,z0,x1,y,z1,x0,y,z1,4)
 }
 const u=alloc(data.length);u.set(data)
 cached=[u.byteOffset,data.length/stride];rooms.set(room.group,cached)
 return cached
}
const seating=new WeakMap()
function furniture(room){
 const group=room.group
 let job=seating.get(group)
 if(job)return job
 const tasks=[]
 group.updateMatrixWorld(true)
 for(const o of [...group.children]){
   if(!o.isInstancedMesh||o.count<40||!o.name.startsWith('indoor/')||
      /^indoor\/(?:crane|blade)\//.test(o.name)||o.material.transparent||!o.instanceColor)continue
   const n=o.count,base=o.instanceMatrix,tints=o.instanceColor
   const bins=tableBuffer(n*6)
   const mask=tableBuffer(n,Uint8Array)
   const b=new T.Box3(),mx=new T.Matrix4(),v=new T.Vector3()
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
   for(let i=0;i<n;i++){
     o.getMatrixAt(i,mx);mx.premultiply(o.matrixWorld)
     b.copy(o.geometry.boundingBox).applyMatrix4(mx).expandByScalar(.003)
     b.getCenter(v).toArray(bins,i*6)
     b.getSize(v).multiplyScalar(.5).toArray(bins,i*6+3)
   }
   if(o.castShadow){
     const shade=new T.InstancedMesh(o.geometry,o.material,1)
     shade.instanceMatrix=base;shade.name='indoor/light/'+o.name.slice(7)
     shade.castShadow=true;shade.count=0;shade.boundingSphere=o.boundingSphere
     shade.matrix.copy(o.matrix);shade.matrixAutoUpdate=false
     shade.onBeforeShadow=()=>{shade.count=n}
     shade.onAfterShadow=()=>{shade.count=0}
     group.add(shade)
     o.castShadow=false
   }
   const copy=attr=>new T.InstancedBufferAttribute(new Float32Array(attr.array.length),attr.itemSize).setUsage(T.DynamicDrawUsage)
   const view=o.instanceMatrix=copy(base),color=o.instanceColor=copy(tints)
   let init=false
   tasks.push(eye=>{
     const result=masked(bins,mask,eye,Infinity)
     if(init&&result>=0&&result<(1<<24))return
     init=true
     let insert=0
     const dst=view.array,src=base.array,dc=color.array,sc=tints.array
     for(let i=0;i<n;i++){
       if(result>=0&&!mask[i])continue
       const x=i*16,y=insert*16
       for(let k=0;k<16;k++)dst[y+k]=src[x+k]
       const c=i*3,d=insert*3
       dc[d]=sc[c];dc[d+1]=sc[c+1];dc[d+2]=sc[c+2]
       insert++
     }
     o.count=insert
     if(insert)for(const attr of [view,color]){
       attr.clearUpdateRanges();attr.addUpdateRange(0,insert*attr.itemSize);attr.needsUpdate=true
     }
   })
 }
 job=eye=>{for(const run of tasks)run(eye)}
 seating.set(group,job)
 return job
}
export function canSweep(){return !!api}
export function scan(cam,h,planes,room,inside,clearGlass,r=0){
 if(!api)return
 if(room&&inside){
  prepare(inside,h,1,r)
  const [p,n]=walls(room)
  api.raster(p,n,1)
  furniture(room)(inside.position)
  if(clearGlass)exteriorLayer(api,clearGlass,cam.aspect)
  prepare(cam,h,clearGlass?0:1,r)
 }else prepare(cam,h,1,r)
 for(const surface of list)if(planes.intersectsBox(surface.box))api.raster(surface.data,surface.count,0)
}
export function describe(box){
 return box?[box.min.x,box.min.y,box.min.z,box.max.x,box.max.y,box.max.z]:null
}
export function surveyCopy(sites,totalBytes){
 if(!api?.transfer)return
 return {sites,totalBytes,code:blueprint,m:writer.byteOffset,
         data:api.memory.buffer.slice(api.__heap_base.value,space),
         horizon:list.map(t=>[t.data,t.count,describe(t.box)])}
}
export function solidCopy(room){
 const [start,n]=walls(room)
 return api.memory.buffer.slice(start,start+n*stride*4)
}
export function restoreScan(cam,h,room,inside,r,maps){
 const span=256*144*4
 const dst=new Uint8Array(api.memory.buffer,api.transfer(),span)
 if(room&&inside){
  prepare(inside,h,0,r)
  dst.set(new Uint8Array(maps,maps.byteLength-2*span,span))
  furniture(room)(inside.position)
 }
 prepare(cam,h,0,r)
 dst.set(new Uint8Array(maps,maps.byteLength-span,span))
}
export function readyForGroups(){return !!api?.gather}
export function compact(source,target,ids,pass){
 return api.gather(source.byteOffset,target.byteOffset,ids.byteOffset,pass.byteOffset,ids.length)
}

export function makePaneMask(){
 if(!api||!blueprint)return null
 try{
   const a=new WebAssembly.Instance(blueprint).exports
   const address=(a.__heap_base.value+15)&~15
   const w=256,h=144
   let last=null,matrix=null,map=null,amount=0
   const m=new T.Matrix4()
   function initialize(room){
     const data=solidCopy(room)
     if(!data||!data.byteLength)return false
     const delta=address+64+data.byteLength-a.memory.buffer.byteLength
     if(delta>0)a.memory.grow(Math.ceil(delta/65536))
     new Uint8Array(a.memory.buffer,address+64,data.byteLength).set(new Uint8Array(data))
     amount=data.byteLength/(4*stride)
     matrix=new Float32Array(a.memory.buffer,address,16)
     map=new Float32Array(a.memory.buffer,a.transfer(),w*h)
     last=room.group
     return true
   }
   return function build(room,cam,width,height,rows){
     if(last!==room.group&&!initialize(room))return 0
     matrix.set(m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).elements)
     a.begin(address,1.5*Math.max(w/width,h/height),1,0)
     a.raster(address+64,amount,1)
     exteriorLayer(a,2,width/height)
     let k=0
     for(let y=0;y<h;y++){
       const base=y*w
       let x=0
       while(x<w){
         if(map[base+x]>9e5){x++;continue}
         const start=x++
         while(x<w&&map[base+x]<9e5)x++
         if(k>=rows.length)return 0
         rows[k++]=start;rows[k++]=y
         rows[k++]=x;rows[k++]=y+1
       }
     }
     return k/4
   }
 }catch{return null}
}
