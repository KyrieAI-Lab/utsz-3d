import * as T from 'three'
import {masked,tableBuffer,compact,readyForGroups} from './mask.js'
const vp=new T.Matrix4(),frustum=new T.Frustum()
function pack(node){
 const g=node.geometry,a=g.attributes,key=a.tree?'tree':a.at?'at':a.anchor&&a.tip?'anchor':a.turf?'turf':a.root&&a.slope?'root':a.mixin&&a.plant?'bank':''
 if(node.castShadow||!g.isInstancedBufferGeometry||!key||key==='root'&&node.name.includes('阴影'))return

 const streams=Object.entries(a).filter(([n,v])=>v.data?.isInstancedInterleavedBuffer||v.isInstancedBufferAttribute)
 if(!streams.length)return
 const ref=key==='bank'?a.plant:a[key],base=ref.data||ref,capacity=ref.count
 const data=ref.array,stride=ref.data?.stride||ref.itemSize
 const bins=tableBuffer(capacity*6)
 const pass=tableBuffer(capacity,Uint8Array)
 const maps=new Map()
 const view=new T.InstancedBufferGeometry()
 view.index=g.index;view.boundingBox=g.boundingBox;view.boundingSphere=g.boundingSphere
 Object.assign(view.attributes,g.attributes)
 for(const [n,v]of streams){
  let src=v.data||v,tgt=maps.get(src)
  if(!tgt){
   const store=new src.array.constructor(src.array.length)
   tgt=src.stride?new T.InstancedInterleavedBuffer(store,src.stride):new T.InstancedBufferAttribute(store,src.itemSize,src.normalized)
   tgt.setUsage(T.DynamicDrawUsage);maps.set(src,tgt)
  }
  view.attributes[n]=v.data?new T.InterleavedBufferAttribute(tgt,v.itemSize,v.offset,v.normalized):tgt
 }
 let radius=0,height=0
 const p=a.position.array
 if(key==='at'||key==='root'||key==='bank'||key==='anchor'){
  for(let i=0;i<p.length;i+=3){
   radius=Math.max(radius,Math.hypot(p[i],p[i+2]))
   height=Math.max(height,Math.abs(p[i+1]))
  }
 }
 let version=-1,last=-1,count=0
 function box(n){
  const mixin=a.mixin?.array,hull=g.userData.hull
  for(let k=0,i=0,t=0;k<n;k++,i+=stride,t+=6){
    let h=data[i+3],x=data[i],y=data[i+1],z=data[i+2],R=.69,H=.83
    if(key==='tree'){
     const lo=hull.lo*h,hi=hull.hi*h
     y+=(hi+lo)*.5;H=.08+.5*(hi-lo)
     R=h*(hull.radial*1.16+.057)+.1
    }else if(key==='at'){
     y+=h*height*.47;H=h*height*.68+.15
     R=h*(radius*1.08+.061)+.13
    }else if(key==='anchor'){
     const X=data[i+4],Y=data[i+5],Z=data[i+6]
     R=Math.hypot(x-X,y-Y,z-Z)*(height+.01)+Math.abs(h)*(radius+Math.abs(data[i+11])+1.)+.52
     H=R
    }else if(key==='root'){
     R=radius*1.22+.31;H=(height+.56)*h+R*(Math.abs(data[i+8])+Math.abs(data[i+9]))+.3
    }else if(key==='bank'){
     R=Math.abs(h)*radius+.37;H=height*Math.abs(mixin[i+2])+.18
    }
    bins[t]=x;bins[t+1]=y;bins[t+2]=z
    bins[t+3]=R;bins[t+4]=H;bins[t+5]=R
  }
 }
 let prior=false,lastStamp=-1
 return function screen(camera,steady){
   if(!node.visible||!g.instanceCount||g.instanceCount>capacity)return
   if(node.frustumCulled&&!frustum.intersectsObject(node))return
   let n=g.instanceCount
   const changed=base.version!==version||last!==n
   if(steady===lastStamp&&!changed){
     if(!prior)return
     node.geometry=view;return node
   }
   lastStamp=steady;prior=false
   if(changed){box(n);last=n;version=base.version}
   const result=masked(bins,n===capacity?pass:pass.subarray(0,n),camera.position,Infinity)
   if(result<0||(result&0xffffff)===n)return
   prior=true
   count=result&0xffffff
   view.instanceCount=count
   if(count&&(changed||result>0xffffff)){
    for(const [src,dest]of maps){
     const data=src.array,out=dest.array,N=src.stride||src.itemSize
     let insert=0
     for(let k=0;k<n;k++)if(pass[k]){
       const i=k*N
       for(let j=0;j<N;j++)out[insert++]=data[i+j]
     }
     dest.clearUpdateRanges();dest.addUpdateRange(0,insert);dest.needsUpdate=true
    }
   }
   node.geometry=view;return node
 }
}
const fields=new URLSearchParams(location.search)
const leafClip=!fields.has('allCrowns')
const unit=Math.min(132,Math.max(12,Number(fields.get('wood')||40)))
const rate=Math.min(1,Math.max(.062,Number(fields.get('retain')||.91)))
function crown(node){
 const g=node.geometry,a=g.attributes,n=g.instanceCount
 if(!n||n<95||!readyForGroups()||!a.root?.data||a.root.data.stride!==8)return
 const src=tableBuffer(n*16),buf=tableBuffer(n*16),ids=tableBuffer(n,Uint16Array)
 const q=a.root.array,m=new Map(),lo=[]
 for(let i=0;i<n;i++){
   const j=8*i,k=16*i
   for(let f=0;f<8;f++)src[k+f]=q[j+f]
   src[k+8]=a.leafID.array[2*i];src[k+9]=a.leafID.array[2*i+1]
   for(let f=0;f<4;f++)src[k+10+f]=a.firm.array[4*i+f]
   src[k+14]=a.bevel.array[2*i];src[k+15]=a.bevel.array[2*i+1]
   const h=q[j+3],x=q[j],z=q[j+2],y=q[j+1]+.5*h
   const pair=Math.floor(x/unit)+Math.floor(z/unit)*16384
   let id=m.get(pair)
   if(id===undefined){
     id=m.size;m.set(pair,id);lo.push([Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity])
   }
   ids[i]=id
   const b=lo[id],w=1.33*h+.43,v=.90*h+.43
   b[0]=Math.min(b[0],x-w);b[1]=Math.min(b[1],y-v);b[2]=Math.min(b[2],z-w)
   b[3]=Math.max(b[3],x+w);b[4]=Math.max(b[4],y+v);b[5]=Math.max(b[5],z+w)
 }
 const count=m.size,bins=tableBuffer(6*count),pass=tableBuffer(count,Uint8Array)
 for(let i=0;i<count;i++)for(let j=0;j<3;j++){
   bins[6*i+j]=.5*(lo[i][j]+lo[i][j+3])
   bins[6*i+j+3]=.5*(lo[i][j+3]-lo[i][j])
 }
 const stream=new T.InstancedInterleavedBuffer(buf,16).setUsage(T.DynamicDrawUsage)
 const view=new T.InstancedBufferGeometry()
 view.index=g.index;view.boundingSphere=g.boundingSphere;view.boundingBox=g.boundingBox
 Object.assign(view.attributes,g.attributes)
 for(const [tag,f,size] of [['root',0,4],['layoutP',4,4],['leafID',8,2],['firm',10,4],['bevel',14,2]])
   view.setAttribute(tag,new T.InterleavedBufferAttribute(stream,size,f))
 let mark=-1,active=false
 return function(c,stamp){
   if(!node.visible||node.frustumCulled&&!frustum.intersectsObject(node))return
   if(stamp!==mark){
     const packed=masked(bins,pass,c.position,Infinity)
     if(packed<0)return
     const inside=packed&0xffffff
     if(!inside){active=true;view.instanceCount=0}
     else if(inside>=rate*count)active=false
     else if(packed>0xffffff||mark<0){
       let visible=compact(src,buf,ids,pass)
       active=visible<rate*n
       if(active){
         view.instanceCount=visible
         stream.clearUpdateRanges();stream.addUpdateRange(0,visible*16);stream.needsUpdate=true
       }
     }
     mark=stamp
   }
   if(active){node.geometry=view;return node}
 }
}
export function plantingClip(groups){
 const jobs=[],restore=new Map(),touched=[]
 for(const group of groups)group?.traverse(o=>{
    if(!o.geometry?.isInstancedBufferGeometry)return
    const f=leafClip&&o.geometry.attributes.firm?crown(o):pack(o)
    if(f){f.crown=!!o.geometry.attributes.firm;jobs.push(f);restore.set(o,o.geometry)}
 })
 return {
   canopies:true,
   prepare(eye,stable){
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse),T.WebGLCoordinateSystem,eye.reversedDepth)
    for(const run of jobs){
     if(run.crown&&!this.canopies)continue
     const o=run(eye,stable)
     if(o){touched.push(o);if(!o.geometry.instanceCount)o.visible=false}
    }
   },
   finish(){
    for(const o of touched){o.geometry=restore.get(o);o.visible=true}
    touched.length=0
   }
 }
}
