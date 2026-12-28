import {installPick} from './selection.js'
import * as T from 'three'
import {openMask,scan,addShell,tableBuffer,masked,restoreScan} from './mask.js'
const flags=new URLSearchParams(location.search)
const extraRoom=Math.max(0,Math.min(.32,+(flags.get("slack")??.052)))
const tight=flags.has("stream")
const patches=!flags.has('republish')
const group=+(flags.get('cluster')||36)
const spatial=Number(flags.get('order')??2)
const bits=new Uint32Array(128)
for(let i=0;i<bits.length;i++)for(let j=0;j<7;j++)bits[i]|=((i>>j)&1)<<(3*j)
function packets(g,index,xyz){
 const n=index.length/3
 const b=g.boundingBox
 let dx=b.max.x-b.min.x,dy=b.max.y-b.min.y,dz=b.max.z-b.min.z
 const tx=b.min.x*3,ty=b.min.y*3,tz=b.min.z*3
 const unit=127/(3*Math.max(dx,dy,dz,.001)),uy=127/(3*Math.max(dy,Math.max(dx,dz)*.54,.001))
 const key=new Uint32Array(n),perm=new Uint32Array(n),temp=new Uint32Array(n)
 for(let i=0,t=0;i<n;i++,t+=3){
   const a=3*index[t],b=3*index[t+1],c=3*index[t+2]
   const x=(xyz[a]+xyz[b]+xyz[c]-tx)*unit|0
   const y=(xyz[a+1]+xyz[b+1]+xyz[c+1]-ty)*uy|0
   const z=(xyz[a+2]+xyz[b+2]+xyz[c+2]-tz)*unit|0
   key[i]=bits[x]|(bits[z]<<1)|(bits[y]<<2)
   perm[i]=i
 }
 const tally=new Uint32Array(2048)
 for(let shift=0;shift<21;shift+=11){
   tally.fill(0)
   for(let i=0;i<n;i++)tally[(key[i]>>>shift)&2047]++
   for(let i=0,total=0;i<tally.length;i++){let k=tally[i];tally[i]=total;total+=k}
   const src=shift?temp:perm,dest=shift?perm:temp
   for(let i=0;i<n;i++){
      const t=src[i]
      dest[tally[(key[t]>>>shift)&2047]++]=t
   }
 }
 const order=new index.constructor(index.length)
 for(let i=0;i<n;i++){
   let t=perm[i]*3,j=3*i
   order[j]=index[t];order[j+1]=index[t+1];order[j+2]=index[t+2]
 }
 return order
}
const cameraMatrix=new T.Matrix4(),planeSet=new T.Frustum(),planes=planeSet.planes
function clip(cam,r){
  cameraMatrix.copy(cam.projectionMatrix)
  cameraMatrix.elements[0]*=r>0?(tight?.98:.967):.992
  cameraMatrix.elements[5]*=r>0?(tight?.98:.967):.992
  cameraMatrix.multiply(cam.matrixWorldInverse)
  planeSet.setFromProjectionMatrix(cameraMatrix,T.WebGLCoordinateSystem,cam.reversedDepth)
  if(r>0)for(const p of planes)p.constant+=r
}
function rangeKeys(index,xyz,ground){
  const n=index.length/3
  if(!ground)return index
  const counts=new Int32Array(1<<18)
  const keys=new Uint32Array(n)
  const axis=v=>v<0?255-Math.min(255,Math.floor(-v/42)):256+Math.min(255,Math.floor(v/42))
    for(let j=0,i=0;j<n;j++,i+=3){
   const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
   const x=xyz[a]+xyz[b]+xyz[c],z=xyz[a+2]+xyz[b+2]+xyz[c+2]
   const k=axis(x)*512+axis(z)
   counts[k]++;keys[j]=k
  }
  for(let k=0,sum=0;k<counts.length;k++){const inc=counts[k];counts[k]=sum;sum+=3*inc}
  const sorted=new index.constructor(index.length)
  for(let j=0,i=0;j<n;j++,i+=3){
    const k=keys[j],first=counts[k];counts[k]+=3
    sorted[first]=index[i];sorted[first+1]=index[i+1];sorted[first+2]=index[i+2]
  }
  return sorted
}
function groundStream(g,order){
 const ids=g.index.array,count=g.attributes.position.count
 const key=new Uint32Array(count),unique=new Uint32Array(count)
 let cursor=0
 for(let j=0;j<order.length;j++){
   const v=order[j]
   if(!key[v]){key[v]=cursor+1;unique[cursor++]=v}
   order[j]=key[v]-1
 }
 for(let t=0;t<ids.length;t++)ids[t]=key[ids[t]]-1
 for(let v=0;v<count;v++)if(!key[v])unique[cursor++]=v
 const seen=new Set()
 for(const elm of Object.values(g.attributes)){
   const attr=elm.data||elm
   if(seen.has(attr))continue
   seen.add(attr)
   const array=attr.array,k=attr.stride||attr.itemSize,newOrder=new array.constructor(array.length)
   for(let i=0;i<count;i++)for(let t=0;t<k;t++)newOrder[i*k+t]=array[unique[i]*k+t]
   attr.array=newOrder
 }
}

function edits(idx,step,work,screen){
 const n=work.length,buf=screen.array,delta=idx.BYTES_PER_ELEMENT
 const occupied=new Int32Array(n).fill(-1),where=new Int32Array(n).fill(-1)
 const desired=new Int32Array(n),goal=new Int32Array(n)
 const indexBytes=step*delta
 let lastN=0,ready=false,queued=false
 screen.onUpload(function(){ready=true;queued=false})
 function changed(a,b){
  if(a>=b)return
  const ranges=screen.updateRanges,prev=ranges[ranges.length-1]
  const offset=a*step,stop=Math.min(b*step,buf.length)
  if(prev&&offset>=prev.start&&offset<=prev.start+prev.count+24576/delta){
    prev.count=Math.max(prev.count,stop-prev.start)
  }else screen.addUpdateRange(offset,stop-offset)
 }
 return function edit(size){
   let count=0
   for(let i=0;i<n;i++)if(work[i])desired[count++]=i
   const pad=Math.min(n-count,Math.ceil(count*extraRoom))
   const rebuild=Math.abs(lastN-count)>Math.max(2,pad*2)||!lastN
   let free=pad
   for(let i=count-1;i>=0;i--){
     const slot=where[desired[i]]
     let hold=!rebuild&&slot>=0?slot-i:Math.floor((i+.5)*pad/count)
     const bound=Math.max(1,Math.ceil(pad*.32)),normal=Math.round(i*pad/count)
     hold=Math.min(normal+bound,Math.max(normal-bound,hold))
     free=Math.max(0,Math.min(free,hold))
     goal[i]=i+free
   }
   let first=-1,run=0,at=0,last=goal[count-1]+1
   if(!ready)screen.clearUpdateRanges()
   for(let i=0;i<last;){
     let packet=i===goal[at]?desired[at++]:-1
     let p=occupied[i]
     if(p===packet){if(p>=0)where[p]=i;i++;continue}
     if(p>=0&&where[p]===i)where[p]=-1
     const start=i
     if(packet<0){
       occupied[i++]=-1
       buf.fill(0,start*step,i*step)
     }else{
       occupied[i]=packet;where[packet]=i++
       while(i<last&&goal[at]===i&&desired[at]===packet+i-start&&occupied[i]!==desired[at]){
         const prev=occupied[i]
         if(prev>=0&&where[prev]===i)where[prev]=-1
         occupied[i]=desired[at];where[desired[at++]]=i++
       }
       const off=packet*step
       buf.set(idx.subarray(off,off+(i-start)*step),start*step)
     }
     if(first<0)first=start
     if(ready)changed(start,i)
   }
   for(let i=last;i<lastN;i++){
     const p=occupied[i]
     if(p>=0&&where[p]===i)where[p]=-1
   }
   lastN=last
   if(first>=0){
     const r=screen.updateRanges
     if(queued){
       screen.clearUpdateRanges()
       screen.addUpdateRange(0,buf.length)
     }else if(r.length>11){
       let head=0
       const stride=Math.ceil(r.length/11)
       for(let j=0;j<r.length;j+=stride){
         const t=r[Math.min(j+stride,r.length)-1]
         r[head].start=r[j].start;r[head++].count=t.start+t.count-r[j].start
       }
       r.length=head
     }
     screen.needsUpdate=true;queued=true
   }
   return Math.min(idx.length,last*step-(desired[count-1]===n-1?n*step-idx.length:0))
 }
}


let hardware=false
const maxRuns=Math.min(8192,Math.max(0,+(flags.get('segments')??24)))
const join=Math.min(8,Math.max(0,+(flags.get('join')??1)))
function segmentView(total,idx,step,work){
 const size=work.length,limit=Math.min(size,maxRuns)
 const ranges={index:total,starts:new Int32Array(limit),counts:new Int32Array(limit),length:0}
 const stride=idx.BYTES_PER_ELEMENT
 return (inside)=>{
    ranges.length=0
    let submitted=0,runs=0,room=Math.floor(inside*.07)
    for(let i=0;i<size;){
      if(!work[i]){i++;continue}
      let from=i++
      if(runs===limit)return null
      while(i<size){
        if(work[i]){i++;continue}
        let ahead=1,cap=Math.min(size-i-1,room,join)
        while(ahead<=cap&&!work[i+ahead])ahead++
        if(ahead>cap)break
        room-=ahead;i+=ahead+1
      }
      const length=Math.min(i*step,idx.length)-from*step
      ranges.starts[runs]=from*step*stride;ranges.counts[runs++]=length
      submitted+=length
    }
    ranges.length=runs;ranges.submitted=submitted
    return ranges
 }
}

function divide(index,p,n){
 const count=index.length/3, order=new Uint32Array(count)
 const x=new Float32Array(count),y=new Float32Array(count),z=new Float32Array(count)
 for(let j=0,a=0;j<count;j++,a+=3){
  const v=3*index[a],w=3*index[a+1],r=3*index[a+2]
  x[j]=p[v]+p[w]+p[r]
  y[j]=p[v+1]+p[w+1]+p[r+1]
  z[j]=p[v+2]+p[w+2]+p[r+2]
  order[j]=j
 }
 const split=(a,b)=>{
  const m=b-a
  if(m<=n)return
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity
  for(let t=a;t<b;t++){
    const q=order[t]
    x0=Math.min(x[q],x0);y0=Math.min(y[q],y0);z0=Math.min(z[q],z0)
    x1=Math.max(x[q],x1);y1=Math.max(y[q],y1);z1=Math.max(z[q],z1)
  }
  const axis=x1-x0>=y1-y0?(x1-x0>=z1-z0?x:z):(y1-y0>=z1-z0?y:z)
  let k=a+n*Math.max(1,Math.round(m/(n*2))),i=a,j=b-1
  while(i<j){
    let l=i,r=j,pivot=axis[order[(i+j)>>>1]]
    while(l<=r){
      while(axis[order[l]]<pivot)l++
      while(axis[order[r]]>pivot)r--
      if(l<=r){let tmp=order[l];order[l++]=order[r];order[r--]=tmp}
    }
    if(r>=k)j=r
    else if(l<k)i=l
    else break
  }
  split(a,k);split(k,b)
 }
 split(0,count)
 const sorted=new index.constructor(index.length)
 for(let i=0,t=0;i<count;i++){
  const a=order[i]*3
  sorted[t++]=index[a];sorted[t++]=index[a+1];sorted[t++]=index[a+2]
 }
 return sorted
}

const terrainStep=Math.round(Math.min(256,Math.max(0,Number(flags.get('soil')??48))))
const buildingStep=flags.has('median')
function measure(mesh,ground=false){
 const g=mesh.geometry,src=g.index
 const sorting=!ground&&spatial>0&&(spatial>1||mesh.userData.k>0)
 const batch=ground?(terrainStep||192):group,step=3*batch
 const points=g.attributes.position.array
 const idx=ground&&terrainStep||sorting&&buildingStep?divide(src.array,points,batch):
           sorting?packets(g,src.array,points):rangeKeys(src.array,points,ground)
 if(ground||sorting)groundStream(g,idx)
 const total=idx===src.array?src:new T.BufferAttribute(idx,1)
 const p=g.attributes.position.array
 const n=Math.ceil(idx.length/step),table=tableBuffer(n*6)
 for(let a=0,j=0;a<idx.length;a+=step,j+=6){
  let x0=1e6,x1=-1e6,y0=1e6,y1=-1e6,z0=1e6,z1=-1e6
  const end=Math.min(a+step,idx.length)
  for(let k=a;k<end;k++){
    let i=idx[k]*3,x=p[i],y=p[i+1],z=p[i+2]
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);z0=Math.min(z0,z);z1=Math.max(z1,z)
  }
  table[j]=x0-.05;table[j+1]=y0-.05;table[j+2]=z0-.05
  table[j+3]=x1+.05;table[j+4]=y1+.05;table[j+5]=z1+.05
 }
 for(let j=0;j<table.length;j+=6){
   for(let i=j;i<j+3;i++){
    const lo=table[i],hi=table[i+3]
    table[i]=(lo+hi)*.5;table[i+3]=(hi-lo)*.5
   }
 }
 const work=tableBuffer(n,Uint8Array)
 const packet=mesh.userData.packet={n,bin:table.byteOffset,tmp:work.byteOffset}
 let screen,edit,shown=0,segment=null
 const ranges=hardware?segmentView(total,idx,step,work):null
 const extent=g.drawRange.count
 const untouched=new T.BufferGeometry()
 untouched.attributes=g.attributes;untouched.boundingSphere=g.boundingSphere;untouched.boundingBox=g.boundingBox
 untouched.index=src
 mesh.userData.unsliced=untouched
 mesh.userData.enqueueIndices=out=>{
   out.add(total)
   if((!hardware||n>maxRuns*2)&&idx.byteLength>32768){
     screen??=new T.BufferAttribute(new idx.constructor(idx.length),1).setUsage(T.DynamicDrawUsage)
     out.add(screen)
   }
 }
 function full(){g.multiSegments=null;g.index=src;g.drawRange.count=extent}
 function show(){g.multiSegments=segment;g.index=shown===idx.length||!screen||segment?total:screen;g.drawRange.count=shown}
 if(mesh.castShadow){
   mesh.onBeforeShadow=full
   mesh.onAfterShadow=show
 }
 function adjust(eye,max,batch){
   let dirty=false,inside=0
   if(max===0){segment=null;shown=0;work.fill(0);show();return}
   let result
   if(batch&&batch.counts[packet.slot]>=0){
     const i=packet.slot,start=batch.sites[i].offset,bytes=batch.bytes
     result=batch.counts[i]
     if(result===0||result===n)work.fill(result?1:0)
     else for(let j=0;j<n;j++)if(work[j]!==bytes[start+j]){
       work.set(bytes.subarray(start,start+n));result|=1<<24;break
     }
   }else result=masked(table,work,eye,max)
   if(result>=0){inside=result&0xffffff;dirty=result>0xffffff}
   else {
   const ex=eye.x,ey=eye.y,ez=eye.z,limit=max*max
   for(let j=0,t=0;j<table.length;j+=6,t++){
    const x0=table[j]-table[j+3],y0=table[j+1]-table[j+4],z0=table[j+2]-table[j+5]
    const x1=table[j]+table[j+3],y1=table[j+1]+table[j+4],z1=table[j+2]+table[j+5]
    const x=Math.max(0,x0-ex,ex-x1),y=Math.max(0,y0-ey,ey-y1),z=Math.max(0,z0-ez,ez-z1)
    let keep=+(x*x+y*y+z*z<limit)
    if(keep)for(let i=0;i<6;i++){
      const plane=planes[i],{x,y,z}=plane.normal
      if(x*(x>0?x1:x0)+y*(y>0?y1:y0)+z*(z>0?z1:z0)+plane.constant<0){keep=0;break}
    }
    if(work[t]!==keep){dirty=true;work[t]=keep}
    inside+=keep
   }
   }
   if(!inside||inside===n){segment=null;shown=inside?idx.length:0;show();return}
   if(!dirty){show();return}
   if(ranges){
      segment=ranges(inside)
      if(segment){shown=segment.submitted;show();return}
   }
   if(!screen)screen=new T.BufferAttribute(new idx.constructor(idx.length),1).setUsage(T.DynamicDrawUsage)
   if(patches&&idx.byteLength>=16400){
     edit??=edits(idx,step,work,screen)
     shown=edit(inside)
     show();return
   }
   let out=0
   for(let i=0;i<n;){
    if(!work[i]){i++;continue}
    const start=i++*step
    while(i<n&&work[i])i++
    const last=Math.min(i*step,idx.length)
    screen.array.set(idx.subarray(start,last),out)
    out+=last-start
   }
   screen.clearUpdateRanges();screen.addUpdateRange(0,out);screen.needsUpdate=true
   shown=out;show()
 }
 mesh.userData.clipDraw=adjust
}
function surveyRaycast(ray,hits){
 const rendered=this.geometry
 try{
   this.geometry=this.userData.unsliced
   return T.Mesh.prototype.raycast.call(this,ray,hits)
 }finally{this.geometry=rendered}
}
export async function sectorCulling(floor,renderer){

 hardware=maxRuns>0&&renderer.extensions.has("WEBGL_multi_draw")
 await openMask()
 measure(floor,true)
 if(flags.has('oldRay'))floor.raycast=surveyRaycast
 else installPick(floor)
 const prime=mesh=>{
   addShell(mesh)
   if(mesh.geometry.index.count>3000)measure(mesh)
   else {
     const g=mesh.geometry,copy=new T.BufferGeometry()
     copy.attributes=g.attributes;copy.boundingSphere=g.boundingSphere;copy.boundingBox=g.boundingBox;copy.index=g.index
     mesh.userData.unsliced=copy
     if(mesh.castShadow){
       let keep
       mesh.onBeforeShadow=()=>{keep=g.drawRange.count;g.drawRange.count=Infinity}
       mesh.onAfterShadow=()=>{g.drawRange.count=keep}
     }
   }
   if(flags.has('oldRay'))mesh.raycast=surveyRaycast
   else installPick(mesh)
 }
 const update=(camera,buildings,cuts,lens,room,indoors,clearGlass,r=0,batch)=>{

   clip(camera,r)
   if(batch)restoreScan(camera,renderer.domElement.height,room,indoors,r,batch.maps)
   else scan(camera,renderer.domElement.height,planeSet,room,indoors,clearGlass,r)
   const p=camera.position
   floor.userData.clipDraw(p,Infinity,batch)
   for(let mesh of buildings){
     if(!mesh.visible)continue
     const m=mesh.userData
     if(!planeSet.intersectsBox(mesh.geometry.boundingBox)){
        if(m.clipDraw)m.clipDraw(p,0);else mesh.geometry.drawRange.count=0
        continue
     }
     mesh.geometry.drawRange.count=Infinity
     if(m.clipDraw)m.clipDraw(p,cuts[m.k]*lens+r,batch)
   }
 }
 return {prime,update}
}
