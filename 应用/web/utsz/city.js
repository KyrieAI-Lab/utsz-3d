import {compounds,parcels} from './blocks.js'
import {variants} from "./cohorts.js"
import {ahead,holds} from './ahead.js'
import {canSweep} from './mask.js'
import {scalarShadow,invariantLight} from './sunlight.js'
import {coverPass} from './zpass.js'
import {sectorCulling} from './visibility.js'
import * as T from 'three'
import {sky as dome} from './view/lighting.js'
import {surfaces,daylightField} from './optics.js'
const V=(...a)=>new T.Vector3(...a), get=async f=>{const r=await fetch('./mesh/'+f);if(!r.ok)throw Error(f);return r}, load=f=>get(f+'.json').then(r=>r.json()), bin=f=>get(f+'.bin.gz').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
async function tex(n){let t=await new T.TextureLoader().loadAsync('./mesh/'+n+'.jpg');t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
export async function world(scene,renderer,report){
let [sky,ground,district,raw,alt,idx,lookup,frames,attachments,daylight]=await Promise.all([tex('sky'),tex('ground'),tex('district'),bin('turf'),bin('grade'),load('fine/plan'),load('lookup'),load('flight'),load('fine/fittings'),daylightField()]);idx.chunks.push(...attachments.chunks)
let z=new Uint16Array(alt)
function height(x,s){
 let a=T.MathUtils.clamp((x+2060)/2,0,3024.999),b=T.MathUtils.clamp((1740-s)/2,0,1789.999),u=a|0,v=b|0,k=v*3026+u
 a-=u;b-=v
 return ((1-b)*(z[k]*(1-a)+z[k+1]*a)+b*(z[k+3026]*(1-a)+z[k+3027]*a))*.01
}
sky.mapping=T.EquirectangularReflectionMapping
scene.userData.horizonTexture=sky
scene.background=null;scene.fog=new T.FogExp2(0xc1d6e6,.00035)
const skyDome=dome(scene)
let fill=new T.HemisphereLight(0xe1edff,0xb2baa9,1.76),sun=new T.DirectionalLight(0xfff1da,4.24)
scene.add(fill,sun,sun.target)
const travelRadius=151,halfSun=490*4/3,look=V()
const pitch=halfSun/2048
const roomy=renderer.capabilities.maxTextureSize>=6656&&renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE)>=6656&&!new URLSearchParams(location.search).has('mobileSun')
const wide=roomy&&Math.min(renderer.capabilities.maxTextureSize,renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE))>=6912&&
 (navigator.deviceMemory??4)>=8&&(navigator.hardwareConcurrency??4)>=8&&!new URLSearchParams(location.search).has('compactSun')
const lightWidth=wide?6912:roomy?6656:4096,lightHeight=wide?6272:roomy?5632:4096
const extentX=lightWidth*pitch*.5,extentY=lightHeight*pitch*.5
const middle=wide?V(655,30,315):V(820,30,221)
const centre=wide?V(-337,30,544):V(-213,30,629),eastCentre=wide?V(1606,30,-469):V(1909,30,-241),difference=V(),ray=V()
let shifts=0
function lightAim(cam){
 const pos=cam.position,focal=T.MathUtils.clamp(96+1.42*(pos.y-30),88,345)
 cam.getWorldDirection(look);look.multiplyScalar(focal).add(pos);look.y=30
 return look
}
sun.castShadow=true;sun.shadow.mapSize.set(lightWidth,lightHeight);Object.assign(sun.shadow.camera,{left:-extentX,right:extentX,top:extentY,bottom:-extentY,near:1,far:2400});sun.shadow.camera.updateProjectionMatrix()
scalarShadow(sun.shadow)
if(!new URLSearchParams(location.search).has('partialSun'))invariantLight(renderer,scene,sun)
sun.shadow.normalBias=.18;sun.shadow.bias=-.000057;sun.shadow.autoUpdate=false;sun.shadow.radius=2
let golden=false,reference=V(),direction=V(.92,.88,.44)
const yUp=V(0,1,0),right=V(),up=V(),snap=V()
function shadows(pos){
 reference.copy(pos)
 const tile=pos.equals(centre)?'west':pos.equals(eastCentre)?'east':pos.equals(middle)?'valley':pos.toArray().join(',')
 sun.userData.chart=(golden?'late/':'')+tile
 shifts++;ray.copy(direction).normalize()
 right.crossVectors(yUp,direction).normalize();up.crossVectors(direction,right).normalize()
 snap.copy(pos)
 for(const v of [right,up]){
  const p=pos.dot(v);snap.addScaledVector(v,Math.round(p/pitch)*pitch-p)
 }
 sun.target.position.copy(snap);sun.position.copy(snap).addScaledVector(roomy?ray:direction,roomy?1200:1260);sun.shadow.needsUpdate=true
}
function fits(origin,p,extra=0){
 difference.subVectors(p,origin)
 const width=497+extra
 return Math.abs(difference.dot(right))<extentX-width&&Math.abs(difference.dot(up))<extentY-width&&Math.abs(difference.dot(ray))<662-extra
}
let warmCrossing=false
function coverLight(f){
 if(warmCrossing){warmCrossing=false;shadows(middle);return}
 if(!roomy){if(reference.distanceToSquared(f)>travelRadius*travelRadius)shadows(f);return}
 if(fits(reference,f))return
 shadows(fits(centre,f,17)?centre:fits(eastCentre,f,17)?eastCentre:sun.userData.tiles?.limit>=3&&fits(middle,f,12)?middle:f)
}
shadows(roomy?centre:V(-330,28,487))
let [n,m]=new Int32Array(raw,0,2),geo=new T.BufferGeometry()
geo.setAttribute('position',new T.BufferAttribute(new Float32Array(raw,8,n*3),3))
geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(raw,8+12*n,n*2),2))
geo.setIndex(new T.BufferAttribute(new Uint32Array(raw,8+20*n,m*3),1))
geo.setAttribute('ink',new T.BufferAttribute(new Uint8Array(raw,8+20*n+m*12,n*3),3,true))
geo.computeVertexNormals()
let sunTone={value:0}
const [shader,ambient]=await Promise.all([surfaces(ground,district,sky,sunTone,daylight),bin('turf-shade')])
geo.setAttribute('shadeBaked',new T.BufferAttribute(new Uint8Array(ambient),1,true))
let floor=new T.Mesh(geo,shader(true));floor.receiveShadow=true;scene.add(floor)
const sectors=await sectorCulling(floor,renderer)
let buildings=[],mat=shader(false)
let trim=shader(false,1),near=shader(false,2)
const cuts=[Infinity,2280,907]
const config=new URLSearchParams(location.search)
const standard=[floor.material,mat,trim,near]
const types=[[standard,variants(standard)]]
const lighting=0
const proj=new T.Vector3(),temp=new T.Vector3()
let freedBytes=0
function uploadedOnce(){
 if(!this.array)return
 freedBytes+=this.array.byteLength
 this.array=null
}
function retainSurvey(o){
 if(config.has('cpuCopy'))return
 const g=o.geometry,a=g.attributes
 const view=o.userData.unsliced
 if(view){
   view.attributes={...a}
   delete view.attributes.normal
 }
 for(const attr of [a.ink,a.orientation,a.profile.data])attr.onUpload(uploadedOnce)
}
async function add(tag){
 const buf=await bin('fine/'+tag)
 const rows=parcels(idx,tag,buf,plain=>lighting<0?mat:types[lighting][plain][1])
 for(const mesh of compounds(rows,Number(config.get('compound')??3))){
  sectors.prime(mesh);retainSurvey(mesh);buildings.push(mesh);scene.add(mesh)
 }
 sun.shadow.needsUpdate=true
}
report('铺设校园、建筑与地貌')
await Promise.all(['base','west1','west2','fittings'].map(add))
const occluders=coverPass(scene,buildings)
let rest=Promise.all(['east1','east2','periphery1','periphery2'].map(add))
let planner
rest=rest.then(x=>{planner=ahead(floor,buildings,cuts,renderer.domElement);return x})
const stay={pose:new T.Matrix4(),lens:new T.Matrix4(),blocks:0,eye:V(),heading:new T.Quaternion(),seq:0,allow:0,limit:1}
const spanLimit=Number(new URLSearchParams(location.search).get('range')??1.5)
function update(camera,room,indoors,clearGlass,next){
 const pos=camera.position;skyDome.position.copy(pos)
 const focus=lightAim(camera)
 coverLight(focus)
 const lens=Math.max(.74,Math.min(2.1,camera.projectionMatrix.elements[5]/2.25))
 trim.userData.span.value.set(2040*lens,cuts[1]*lens)
 near.userData.span.value.set(729*lens,cuts[2]*lens)
 const h=renderer.domElement.height
 const match=stay.blocks===buildings.length&&stay.room===room&&stay.open===clearGlass&&stay.h===h
 const reusable=match&&(stay.pose.equals(camera.matrixWorldInverse)&&stay.lens.equals(camera.projectionMatrix)||holds(stay,camera,lens))
 const batch=planner?.advance(camera,room,indoors,clearGlass,stay,reusable,spanLimit,next)
 if(reusable&&!batch)return stay.seq
 const eye=batch?.cam||camera,local=batch?.indoors||indoors
 const centerPos=eye.position
 const allow=batch?.r??(canSweep()&&spanLimit>0?(room?.09:Math.min(6,spanLimit)*Math.min(1,Math.max(.33,(pos.y-21)*.022))):0)
 stay.high=batch?.high??lens*1.026
 stay.low=batch?.low??lens*.974
 stay.seq++;stay.r=allow;stay.blocks=buildings.length;stay.room=room;stay.open=clearGlass;stay.h=h
 stay.pose.copy(camera.matrixWorldInverse);stay.lens.copy(camera.projectionMatrix)
 ;(stay.cam??=new T.PerspectiveCamera()).copy(eye,false)
 for(let b of buildings){
  const {k,center,radius}=b.userData
  if(!k){b.visible=true;continue}
  b.visible=b.geometry.boundingBox.distanceToPoint(centerPos)<cuts[k]*stay.high+allow
  if(!b.visible)continue
  const classes=types[lighting][b.userData.plain],tier=classes[k+1]
  b.material=centerPos.distanceTo(center)+radius+allow<(k===1?2040:729)*stay.low?classes[1]:tier
 }
 sectors.update(eye,buildings,cuts,stay.high,room,local,clearGlass,allow,batch)
 if(batch)planner.release(batch)
 if(!config.has('oldTree'))for(const m of buildings)if(m.visible&&!m.geometry.drawRange.count)m.visible=false
 occluders(room&&clearGlass,eye,h)
 return stay.seq
}
function materialQueue(){
 const queue=new T.Group()
 const plain=buildings.find(o=>o.userData.plain)?.geometry||buildings[0].geometry
 const complex=buildings.find(o=>!o.userData.plain)?.geometry||buildings[0].geometry
 for(const pair of types){
  for(let k=0;k<2;k++){
   for(let i=1;i<=3;i++){
     const model=new T.Mesh(k?plain:complex,pair[k][i])
     model.receiveShadow=true;queue.add(model)
   }
  }
  const earth=new T.Mesh(floor.geometry,pair[0][0]);earth.receiveShadow=true
  queue.add(earth)
 }
 return queue
}
function pick(ray){
 const list=buildings.filter(b=>b.visible&&b.userData.ids.some(([j])=>j>=0))
 const h=ray.intersectObjects(list,false)[0]
 if(!h)return
 let q=h.faceIndex
 for(let [j,n]of h.object.userData.ids){if(q<n)return j>=0?j:null;q-=n}
}
return {materialQueue,
 bindFields(){if(sun.userData.tiles)sun.userData.tiles.enabled=true},
 warmCorridor(){warmCrossing=sun.userData.tiles?.limit>=3;return warmCrossing},
 get bytesReleased(){return freedBytes},get lightField(){return [lightWidth,lightHeight,shifts]},get visibilityStats(){return planner?.stats},update,frames,lookup,buildings,height,pick,rest,fill,sun,reference,lightAim,travelRadius,shadows,skyDome,floor}
}
