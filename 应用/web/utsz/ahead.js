import * as T from 'three'
import {surveyCopy,solidCopy,describe} from './mask.js'

const tile=new T.Matrix4(),basis=new T.Matrix4(),frustum=new T.Frustum()
const v=new T.Vector3(),delta=new T.Vector3(),spin=new T.Quaternion()
const offsets=[-1,1]
const parameters=new URLSearchParams(location.search)
const flowing=parameters.has("stream")
const overlap=!parameters.has('serialForecast')
const following=!parameters.has('narrowPath')
const projectAhead=!flowing&&!parameters.has('continuousScan')
const marginFrames=Math.min(4,Math.max(1,+(parameters.get('probeAhead')||1.9)))
const allowed=flowing?.98:.967
const W=256,H=144
const pixelCount=W*H
function vp(eye){
 const t=tile.copy(eye.projectionMatrix)
 t.elements[0]*=allowed;t.elements[5]*=allowed
 return t.multiply(eye.matrixWorldInverse).toArray()
}
export function holds(saved,cam,lens){
 if(!saved||!saved.r||lens<saved.low||lens>saved.high||saved.cam.position.distanceToSquared(cam.position)>saved.r*saved.r)return false
 const m=cam.projectionMatrix.elements,base=saved.cam.projectionMatrix.elements
 if(m[8]!==0||m[9]!==0)return false

 basis.multiplyMatrices(saved.cam.matrixWorldInverse,cam.matrixWorld)
 for(const x of offsets)for(const y of offsets){
  v.set(x*1.006/m[0],y*1.006/m[5],-1).transformDirection(basis)
  if(v.z>=0||Math.abs(v.x*base[0]*allowed)>-v.z||Math.abs(v.y*base[5]*allowed)>-v.z)return false
 }
 return true
}

function future(to,now,previous,lead){
 to.copy(now,false)
 if(lead>0){
   to.position.addScaledVector(delta.subVectors(now.position,previous.position),lead)
   spin.copy(previous.quaternion).invert().multiply(now.quaternion)
   to.quaternion.slerp(spin.premultiply(now.quaternion),lead)
   to.updateMatrixWorld(true)
 }
 return to
}
function lensAt(c){return Math.max(.74,Math.min(2.1,c.projectionMatrix.elements[5]/2.25))}
export function ahead(floor,buildings,cuts,canvas){
 const stats={sent:0,arrived:0,used:0,hit:0,miss:0,direct:0,blocked:0,retained:0,planned:0,landed:0}
 const fallback={stats,advance(){return null}}
 if(parameters.has('syncCull')||!window.Worker)return fallback
 const sites=[]
 for(const obj of [floor,...buildings]){
  const d=obj.userData,test=d.packet
  if(!test)continue
  const {bin,tmp,n}=test
  test.slot=sites.length
  sites.push({bin,tmp,n,limit:obj===floor?Infinity:cuts[d.k],box:obj===floor?null:describe(obj.geometry.boundingBox)})
 }
 let offset=sites.length*4
 for(const s of sites){s.offset=offset;offset+=s.n}
 const max=offset+pixelCount*8
 const data=surveyCopy(sites,max)
 if(!data)return fallback
 const pending=[],buffers=[]
 const recycle=buffer=>{if(buffer?.byteLength&&buffers.length<3)buffers.push(buffer)}
 let worker=null,ready=false,last=null,output=null
 const rooms=new Set()
 const within=new T.PerspectiveCamera()
 const previous=new T.PerspectiveCamera(),priorLocal=new T.PerspectiveCamera()
 const discard=()=>{
   worker?.terminate();worker=null;pending.length=0;output=null;ready=false;buffers.length=0;stats.failed=true
 }
 try{
  worker=new Worker(new URL('./background.js',import.meta.url),{type:'module',name:'Campus / sight lines'})
  worker.onmessage=({data:x})=>{
    if(x.ready){ready=true;return}
    const flight=pending.shift()
    if(x.failure||!flight||x.seq!==flight.seq){discard();return}
    recycle(output?.maps)
    flight.maps=x.maps;flight.counts=new Int32Array(x.maps,0,sites.length)
    flight.bytes=new Uint8Array(x.maps)
    flight.sites=sites
    output=flight;stats.arrived++
  }
  worker.onerror=e=>{e.preventDefault();discard()}
  worker.postMessage(data,[data.data])
 }catch{discard()}
 return {stats,advance(cam,room,local,clear,existing,willReuse,scale,nextView){
   if(!ready||!worker||!(scale>0))return null
   const key=room?.kind||'',h=canvas.height,lens=lensAt(cam)
   const scheduled=!!(following&&nextView&&!room)
   const lastOK=scheduled||last===room&&previous.position.distanceToSquared(cam.position)<(following&&!room?128*128:256)&&previous.quaternion.angleTo(cam.quaternion)<.19
   const moving=!lastOK||!cam.matrixWorldInverse.equals(previous.matrixWorldInverse)||!cam.projectionMatrix.equals(previous.projectionMatrix)
   const valid=output&&output.room===room&&output.clear===clear&&output.h===h&&holds(output,cam,lens)
   const found=valid&&(flowing&&moving||!willReuse)?output:null
   if(found){stats.used++;if(found.scheduled)stats.landed++;output=null}
   else if(willReuse)stats.hit++
   else {stats.direct++;if(lastOK)stats.miss++}
   let speed=lastOK?cam.position.distanceTo(previous.position):0
   const footprint=found||willReuse&&existing
   const free=pending.length<(scheduled&&overlap?2:1)
   const retained=!!(projectAhead&&!scheduled&&moving&&free&&lastOK&&footprint&&
      holds(footprint,future(within,cam,previous,marginFrames),lensAt(within)))
   if(retained)stats.retained++
   else if(moving&&free&&lastOK){
    const lead=flowing?1.11:1.33,angle=previous.quaternion.angleTo(cam.quaternion)
    const f=following&&!room&&speed>3?1.0:angle>.072?.54:lead
    const reach=scheduled?nextView.position.distanceTo(cam.position):0
    const pad=scheduled?Math.min(13,Math.max(.46,.139*reach+.21)):flowing?(room?Math.min(.39,Math.max(.036,.95*speed)):Math.min(8,Math.max(.192,1.19*speed))):room?Math.min(.39,Math.max(.095,2.35*speed)):
                    Math.min(8,Math.max(.47,scale*Math.min(1,Math.max(.36,(cam.position.y-21)*.022)),2.28*speed))
    if(scheduled)stats.planned++
    const eye=scheduled?nextView.clone():future(new T.PerspectiveCamera(),cam,previous,f)
    const indoors=room?future(new T.PerspectiveCamera(),local,priorLocal,f):null
    const wide=vp(eye)
    frustum.setFromProjectionMatrix(tile,T.WebGLCoordinateSystem,cam.reversedDepth)
    const planes=[]
    for(const p of frustum.planes)planes.push(...p.normal.toArray(),p.constant+pad)
    const expected=scheduled?lensAt(eye):lens
    let high=expected*(flowing?1.016:1.038),low=expected*(flowing?.984:.962)
    const seq=++stats.sent
    pending.push({cam:eye,room,indoors,clear,h,high,low,r:pad,seq,scheduled})
    const spare=buffers.pop()
    if(room&&!rooms.has(key)){
     const solid=solidCopy(room);rooms.add(key);worker.postMessage({solid,key},[solid])
    }
    const pkg={seq,room:key,clear,aspect:eye.aspect,pos:eye.position.toArray(),r:pad,lens:high,planes,margin:1.15*144/Math.max(1,h),wide,
       indoor:room?vp(indoors):null,buffer:spare}
    try{worker.postMessage(pkg,spare?[spare]:[])}catch{discard()}
   }else if(!free)stats.blocked++
   last=room;previous.copy(cam,false);if(room)priorLocal.copy(local,false)
   return found
 },release(task){recycle(task?.maps)}}
}
