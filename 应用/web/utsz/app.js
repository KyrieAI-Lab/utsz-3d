import {meter} from './meter.js'
import {route,transport,flightEye} from './flight.js'
import {campusClock} from './tempo.js'
import {anchorWorld} from './anchor.js'
import {lightDepth} from './sunlight.js'
import {plantingClip} from './screening.js'
import {trafficFrame} from './life/motion.js'
import {floodlights} from './athletics.js'
import {court as makeCourt} from './forecourt.js'
import * as T from 'three'
import {extendScenes,framed} from './views.js'
import {riverMirror} from './water.js'
import {OrbitControls} from './vendor/OrbitControls.js'
import {world} from './city.js'
import {lighting} from './view/lighting.js'
import {director} from './desk.js'
import {directory} from './places.js'
import {garden} from './garden.js'
const $=s=>document.getElementById(s),url=new URLSearchParams(location.search),rev=7
const V=(...p)=>new T.Vector3(...p),scene=new T.Scene(),camera=new T.PerspectiveCamera(48,innerWidth/innerHeight,.38,14000)
let state,frontGate,mirror,air,stable,desk,dir,customShot
T.ShaderChunk.colorspace_fragment='gl_FragColor = sRGBTransferOETF( max(gl_FragColor,vec4(0.)) );'
let interrupted=false,gauges=null
function offerRecovery(message){
 interrupted=true
 const cover=$('splash')
 cover.style.opacity=1;cover.classList.add('recover')
 $('status').textContent=message
 if($('restart'))return
 const b=document.createElement('button')
 b.id='restart';b.textContent='重新打开沙盘'
 b.onclick=()=>{
   const u=new URL(location.href),s=state
   if(s){
     const p=s.proof(),here=s.scenes[p.active]
     for(let key of ['full','clean','tour','view','building','shot','at','floor','panel'])u.searchParams.delete(key)
     if(s.room){u.searchParams.set('at',s.room.kind);u.searchParams.set('floor',s.room.floor)}
     else if(here?.framing!=null&&here.id!=null){u.searchParams.set('building',here.id);u.searchParams.set('shot',here.framing)}
     else if(p.active<43)u.searchParams.set('at',p.active)
     u.searchParams.set('quality',s.quality())
   }
   if(u.href===location.href)location.reload();else location.replace(u.href)
 }
 cover.firstElementChild.appendChild(b);b.focus()
}
const renderer=(()=>{
 try{
   const flags={antialias:false,reverseDepthBuffer:!url.has('classicDepth'),powerPreference:'high-performance',depth:false,alpha:true}
   if(!url.has('syncCanvas')){
      const canvas=document.createElement('canvas')
      const contextConfig={alpha:true,depth:false,antialias:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance',desynchronized:true}
      const context=canvas.getContext('webgl2',contextConfig)
      if(context){flags.context=context;flags.canvas=canvas}
   }
   return new T.WebGLRenderer(flags)
 }
 catch(e){offerRecovery('请使用启用了图形加速和 WebGL 2 的 Chrome 或 Edge 打开');throw e}
})()
renderer.setClearAlpha(1)
renderer.domElement.addEventListener('webglcontextlost',e=>{
 e.preventDefault()
 offerRecovery('显卡连接已中断。请关闭其他占用显存的窗口后重试。')
})
if(renderer.capabilities.reverseDepthBuffer){
 const gl=renderer.getContext(),clip=gl.getExtension('EXT_clip_control')
 clip.clipControlEXT(clip.LOWER_LEFT_EXT,clip.ZERO_TO_ONE_EXT)
 gl.clearDepth(0)
 T.ShaderLib.depth.fragmentShader=T.ShaderLib.depth.fragmentShader.replace(/float fragCoordZ = [^;]*;/, "float fragCoordZ = 1.0 - vHighPrecisionZW[0]/vHighPrecisionZW[1];")
}
lightDepth(renderer)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
renderer.domElement.id='view';document.body.prepend(renderer.domElement)
let frameMode='',qualityMode=['ultra','native','fullhd'].includes(url.get('quality'))?url.get('quality'):'high'
function resize(){
 gauges?.clean()
 let aspect=frameMode==='wide'?16/9:frameMode==='tall'?9/16:innerWidth/innerHeight
 let w=Math.round(Math.min(innerWidth,innerHeight*aspect)),h=Math.round(Math.min(innerHeight,innerWidth/aspect))
 camera.aspect=w/h;if(desk&&!room&&!playing)camera.fov=camLens(current.fov||48);camera.updateProjectionMatrix()
 const masterScale=Math.min(3840/Math.max(w,h),2160/Math.min(w,h))
 const scale=qualityMode==='native'?devicePixelRatio:masterScale*(qualityMode==='fullhd'?.5:1)
 const width=Math.round(w*scale),height=Math.round(h*scale)
 if(renderer.domElement.width!==width||renderer.domElement.height!==height)renderer.setDrawingBufferSize(width,height,1)
 renderer.domElement.style.width=w+'px';renderer.domElement.style.height=h+'px'
 $('quality').querySelector('b').textContent=qualityMode==='native'?'1:1':Math.max(width,height)>3700?'4K':Math.max(width,height)>2300?'2K':'HD'
 $('quality').querySelector('span').textContent=qualityMode==='native'?'原生':qualityMode==='high'?'实时':qualityMode==='fullhd'?'流畅':'极致'
 $('dimensions').textContent=width+' × '+height+'　'+(qualityMode==='high'?'八相位时域抗锯齿 · 运动补偿':(stable?.color.samples?stable.color.samples+'× 多重采样 · 时域抗锯齿':'时域抗锯齿'))
}
resize();window.addEventListener('resize',()=>{if(!lock)resize()})
const ctl=new OrbitControls(camera,renderer.domElement)
ctl.enableDamping=true;ctl.dampingFactor=.105;ctl.maxPolarAngle=1.55;ctl.maxDistance=4900;ctl.minDistance=1.1;ctl.screenSpacePanning=false
let restrictLayers,city,park,life,planting,streets,avenue,room,active=0,current,playing=false,fly=null,time=0,lock=false,filmTime=0,old=0,stamp=-5,notes,epoch=0
const scenes=[
 ['大学城图书馆','跨河书廊',[-191,195,186],[-395,33,396],632,'library',1,103],
 ['哈工大主楼','哈尔滨工业大学（深圳）',[-235,74,973],[-374,56,885],26,'',212,294],
 ['海洋大楼','清华大学深圳国际研究生院',[-579,55,345],[-540,49,227],236,'',496,537],
 ['汇丰商学院','北京大学深圳研究生院',[-474,68,397],[-414,44,541],70,'',126,145],
 ['大学城体育场','体育中心',[435,175,920],[321,31,729],74,'',716,803],
 ['彩虹桥','大沙河生态长廊',[53,48,435],[93,26,339],null,'',316,358],
 ['荔园一食堂','校园生活',[-739,73,793],[-807,29,840],14,'dining'],
 ['荔园公寓','学生宿舍',[-907,73,914],[-850,48,861],19,'dorm'],
 ['一丹图书馆','南方科技大学',[2310,109,-205],[2187,43,-370],156,'',971,1029],
 ['医学部图书馆','深圳大学丽湖校区',[1810,112,-288],[1707,52,-204],211],
 ['山谷全景','深圳大学城',[-83,114,130],[-351,39,433],null,'',1212,1305]
].map(([name,sub,eye,aim,id,kind,a,b])=>({name,sub,eye,aim,id,kind,a,b}))
function button(txt,fn,cls=''){let b=document.createElement('button');b.textContent=txt;b.onclick=fn;b.className=cls;return b}
function toast(txt){clearTimeout(notes);$('note').textContent=txt;notes=setTimeout(()=>$('note').textContent='',2350)}
function menu(fresh=false){desk?.sync(fresh)}
function detail(id){if(dir?.list.has(id))desk.select(dir.list.get(id))}
function aimControl(k){
 if(lock||room)return
 cancelTour();stop()
 const from=camera.position.clone(),aim=ctl.target.clone(),p=from.clone().sub(aim)
 let angle=k==='north'?Math.atan2(p.x,p.z):0,ratio=k==='near'?.7:k==='away'?1.43:1
 const d=T.MathUtils.clamp(p.length()*ratio,2,4800)
 fly={start:time,sec:k==='north'?.83:.38,from,aim,to:p.clone().normalize().multiplyScalar(d).add(aim),at:aim,rise:0,angle}
}
function go(a,mode='front',immediate=false){
 if(lock)return
 const k=a.frames?(mode==='front'||mode==='orbit'?0:/^hero[012]$/.test(mode)?+mode.slice(-1):-1):-1
 const i=k===0&&scenes[a.shot]?.framing===0?a.shot:customShot
 if(i===customShot){
   const q=k>=0?framed(scenes[a.shot],k):dir.gallery(a.id)
   if(mode==='above'){
     const r=Math.max(57,a.radius*2.15)
     q.eye=a.tip.clone().add(V(.12*r,1.18*r,.61*r)).toArray()
     q.aim=a.tip.clone().add(V(0,-Math.min(a.h*.3,8),0)).toArray()
     q.fov=53
   }else if(mode==='near'||mode==='far'){
     const p=scenes[a.shot]||q,at=V(...p.aim)
     q.aim=p.aim;q.eye=V(...p.eye).sub(at).multiplyScalar(mode==='near'?.72:1.76).add(at).toArray()
     q.fov=mode==='near'?37:46
   }
   scenes[customShot]=q
 }
 visit(i,immediate||mode==='orbit'||!!room)
 desk.select(a,true)
 if(mode==='orbit')startShot(true)
}
function stop(){if(!playing)return;playing=false;ctl.enabled=!room;camera.up.set(0,1,0);ctl.target.copy(camera.position).addScaledVector(camera.getWorldDirection(V()),room?4:Math.max(20,camera.position.y*.85));menu()}
function toggle(){if(lock)return;if(part>=0)cancelTour();if(playing){stop();return}startShot()}
function camLens(f){return Math.min(86,f+Math.min(1,Math.max(0,(1.2-camera.aspect)*1.35))*25)}
function releaseMotion(){
 ctl._sphericalDelta?.set(0,0,0);ctl._panOffset?.set(0,0,0)
}
function setView(eye,aim){camera.position.fromArray(eye);ctl.target.fromArray(aim);camera.up.set(0,1,0);camera.lookAt(ctl.target);ctl.update()}
function visit(i,instant=false,insideTour=false){
 if(lock||!scenes[i])return
 if(!insideTour){cancelTour();$('studio').hidden=true}
 filmTime=0;
 epoch++;$('veil').style.opacity=0;stop();releaseMotion();let oldRoom=!!room;room=null;current=scenes[i];active=i;ctl.enabled=true;ctl.maxPolarAngle=i>=11?2.45:1.55;ctl.maxDistance=4900;ctl.minDistance=1.1;ctl.enablePan=true
 const fo=camera.fov,fov=camLens(current.fov||48)
 camera.near=.38;camera.far=14000;camera.fov=fov;camera.updateProjectionMatrix();$('panel').replaceChildren()
 let end=V(...current.eye),dist=camera.position.distanceTo(end)
 if(instant||oldRoom||i>=11&&i<22||dist<.1){stable?.reset();fly=null;setView(current.eye,current.aim)}
 else {
   const at=V(...current.aim),from=camera.position.clone(),aim=ctl.target.clone(),across=dist>260
   const up=across?Math.min(555,dist*.216+42):Math.min(46,dist*.18)
   const bend=end.clone().sub(from);bend.y=0;bend.normalize().cross(V(0,1,0)).multiplyScalar(Math.min(130,dist*(across?.084:.032)))
   fly=route({start:time,sec:Math.min(3.4,.73+dist**.66*.012),from,aim,to:end,at,rise:up,bend,fo,fov},camera,ctl.maxPolarAngle)
 }
 menu(true)
}
const places=new Map()
async function openRoom(kind,floor){
 const key=kind+floor
 if(places.has(key))return places.get(key)
 const {interior,onFloor}=await import('./interiors.js')
 if(!places.has(key)){
   const o=interior(kind,floor)
   o.scene=new T.Scene();o.scene.add(o.group);o.floor=floor
   places.set(key,o)
   if(o.routes)for(let j=1;j<=o.routes.length;j++)if(j!==floor)places.set(kind+j,onFloor(o,j))
 }
 return places.get(key)
}
function roomAction(where){
 if(!room||lock)return
 if(where==='view'){
   cancelTour();stop();filmTime=0
   const [label,xyz,aim,fov]=room.spots[room.spot],end=V(...xyz),at=V(...aim)
   room.spot=(room.spot+1)%room.spots.length
   const aimCamera=camera.clone();aimCamera.position.copy(end);aimCamera.lookAt(at)
   fly={start:time,sec:Math.min(2.26,.795+camera.position.distanceTo(end)*.193),from:camera.position.clone(),
    aim:ctl.target.clone(),to:end,at,rise:.033,first:camera.quaternion.clone(),last:aimCamera.quaternion.clone(),fo:camera.fov,fov}
 }else room.interact(time)
 menu()
}
async function enter(floor,insideTour=false){
 if(lock||!current?.kind)return
 if(!insideTour)cancelTour()
 filmTime=0
 const g=++epoch
 stop();releaseMotion();fly=null;$('veil').style.opacity=0
 const requested=await openRoom(current.kind,floor)
 if(g!==epoch)return
 room=requested;room.spot=0;stable?.reset()
 camera.near=.04;camera.far=10000;camera.fov=66;camera.updateProjectionMatrix()
 ctl.maxPolarAngle=3.09;ctl.maxDistance=18;ctl.minDistance=.24;ctl.enablePan=false;setView(room.eye,room.aim);ctl.enabled=false;menu(true)

}
const keys=new Set()
function clean(){
 const k=document.body.classList.toggle('clean')
 $('unclean').hidden=!k
 if(k)desk?.hide()
}
window.onkeydown=e=>{
 if(e.target.matches('input,select,textarea,[contenteditable]')&&e.code!=='Escape')return
 if(e.target.matches('button')&&e.code==='Space'&&e.target.matches(':focus-visible'))return
 if(lock){if(e.code==='Escape')aborted=true;return}
 if(!current||e.ctrlKey||e.altKey||e.metaKey)return;keys.add(e.code)
 if(e.repeat)return
 if(e.code==='F8'&&state){
   e.preventDefault()
   if(gauges){gauges.close();gauges=null}else gauges=meter(renderer,view)
   return
 }
 if(e.code==='Slash'){e.preventDefault();$('spotlight').click();return}
 if(e.code==='KeyH')clean()
 if(rev>=5&&e.code==='KeyT')tour()
 if(rev>=5&&e.code==='KeyP')capture(true)
 if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code)){stop();fly=null}
 if(e.code==='Escape'){cancelTour();desk?.hide();document.body.classList.remove('clean');$('unclean').hidden=true;desk?.close();stop();if(room)desk?.hint('点击左下角的地点名返回室外')}
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.code==='ArrowRight'||e.code==='ArrowLeft')visit((active+(e.code==='ArrowLeft'?-1:1)+scenes.length)%scenes.length)
}
window.onkeyup=e=>keys.delete(e.code);window.onblur=()=>keys.clear()
let down,looking,dragged=false,pointerSerial=0
for(const name of ['pointerdown','wheel','pointercancel','keydown','blur','resize']){
 window.addEventListener(name,()=>{pointerSerial++},{capture:true,passive:true})
}
const view=renderer.domElement
view.addEventListener('pointerdown',e=>{if(lock)return;dragged=e.button!==0||!e.isPrimary;desk?.hide();cancelTour();stop();filmTime=0;fly=null;down=[e.clientX,e.clientY]
 if(room){view.setPointerCapture(e.pointerId);let v=camera.getWorldDirection(V());looking=[e.clientX,e.clientY,Math.atan2(v.x,-v.z),Math.asin(v.y)]}},true)
view.addEventListener('pointermove',e=>{
 if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)dragged=true
 if(!room||!looking||!e.buttons)return
 let [x,y,h,p]=looking
 h-=(e.clientX-x)*.0036;p=T.MathUtils.clamp(p+(e.clientY-y)*.0036,-1.47,1.47)
 ctl.target.copy(camera.position).addScaledVector(V(Math.sin(h)*Math.cos(p),Math.sin(p),-Math.cos(h)*Math.cos(p)),5)
 camera.lookAt(ctl.target)
})
const losePointer=()=>{looking=null;down=null;dragged=true}
view.addEventListener('pointercancel',losePointer);window.addEventListener('blur',losePointer)
view.addEventListener('wheel',e=>{if(lock)return;cancelTour();stop();filmTime=0;fly=null;if(room){camera.fov=T.MathUtils.clamp(camera.fov+e.deltaY*.019,32,84);camera.updateProjectionMatrix()}},{capture:true,passive:true})
view.addEventListener('dblclick',clean)
view.addEventListener('pointerup',async e=>{
 looking=null
 if(lock||!city||dragged||!e.isPrimary||e.button||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return
 down=null
 let rect=view.getBoundingClientRect()
 let ray=new T.Raycaster();ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera)
 if(room){
  if(ray.intersectObjects(room.state.targets,false).length)roomAction('prop')
  if($('panel').hidden)desk?.sync(true)
  return
 }
 if(!dir)return
 const uv=new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height)
 const who=++pointerSerial,location=epoch
 const cosine=Math.max(.012,ray.ray.direction.dot(camera.getWorldDirection(V())))
 let depth
 const expired=()=>who!==pointerSerial||epoch!==location||lock||playing||room||interrupted
 try{depth=url.has('syncHit')?stable.pickDepth(uv):await stable.pickLater(uv)}
 catch{if(expired()||renderer.getContext().isContextLost())return;depth=stable.pickDepth(uv)}
 if(expired())return
 const anchor=dir.at(ray,depth/cosine)
 if(anchor)desk.select(anchor,true);else desk.close()
})
const reel=[
 [0,0,4.9],[22,0,3.6],[14,0,2.8],[0,1,5.2],[0,3,4.3],
 [41,0,4.9],[16,0,2.7],[24,0,3.1],[42,0,4.4],[11,0,4.4],[12,0,4.9],
 [2,0,3.7],[8,0,4.2],[9,0,4.1],[4,0,4.5],[13,0,4.3],
 [6,1,5.4],[7,1,5.5],[21,0,3.2],[17,0,5.7],[10,0,5.9]
]
let elapsed=0,part=-1,prepare=false,savedClean=false
function length(o){return o.path?(room?8:8.6):o.a?Math.min(7.2,Math.max(4,(o.b-o.a)/18)):8}
function cancelTour(){
 if(part<0)return
 part=-1;prepare=false;document.body.classList.toggle('clean',savedClean)
 $('tour').textContent='连续导览'
}
async function cut(){
 const [i,level]=reel[part]
 prepare=true;visit(i,true,true)
 if(level)await enter(level,true)
 if(part<0)return
 $('veil').style.opacity=0
 elapsed=0;prepare=false;startShot(true);orbitFilm(0)
}
function tour(){
 if(lock)return
 desk?.hide();desk?.close()
 if(part>=0){cancelTour();stop();return}
 savedClean=document.body.classList.contains('clean')
 $('studio').hidden=true;document.body.classList.add('clean')
 $('tour').textContent='结束导览';part=0;cut()
}
function startShot(reset=false){
 desk?.hide();fly=null;playing=true;ctl.enabled=false;camera.up.set(0,1,0)
 if(reset||filmTime>=length(room||current)-.0001)filmTime=0
 menu()
}
function movieCamera(p){
 let o=room||current,points=o.path
 if(points){
  if(!o.curves)o.curves=[0,1].map(j=>new T.CatmullRomCurve3(points.map(a=>V(...a[j]))))
  camera.position.copy(o.curves[0].getPoint(p));camera.lookAt(o.curves[1].getPoint(p))
 }else if(o.a){
  let k=T.MathUtils.lerp(o.a-1,o.b-1,p),i=Math.min(city.frames.length-2,Math.floor(k))
  let pose=city.frames[i].map((x,j)=>{let delta=city.frames[i+1][j]-x;if(j===3)delta=(delta+540)%360-180;return x+delta*(k-i)})
  let [x,y,h,Y,P,R,F]=pose;Y*=Math.PI/180;P*=Math.PI/180
  camera.position.set(x,h,-y);camera.up.set(0,1,0);camera.lookAt(x+Math.cos(Y)*Math.cos(P),h+Math.sin(P),-y-Math.sin(Y)*Math.cos(P));camera.rotateZ(R*.0174533)
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(18/(camera.aspect<1?1.03:1.778)/F));camera.updateProjectionMatrix()
 }else{
  const portrait=o.framing!=null,detail=o.framing===2
  let turn=portrait?(detail?.077:o.framing===1?.108:.178):.42
  if([14,26,70,632,200,249].includes(o.id))turn=-turn
  let dir=V(...o.eye).sub(V(...o.aim)).applyAxisAngle(V(0,1,0),p*turn)
  if(portrait){dir.multiplyScalar(1-(detail?.05:.095)*p);dir.y+=Math.min(3,dir.length()*.018)*Math.sin(p*Math.PI)}
  camera.position.copy(dir).add(V(...o.aim));camera.lookAt(...o.aim)
 }
}
function orbitFilm(dt){
 if(prepare)return
 let total=length(room||current)
 if(part>=0){
  elapsed+=dt
  let p=elapsed/reel[part][2];filmTime=Math.min(p,1)*total
  if(p>=1){
   if(part===reel.length-1){cancelTour();stop();return}
   part++;cut();return
  }
 }else filmTime=Math.min(total,filmTime+dt)
 movieCamera(filmTime/total)
 if(filmTime>=total&&part<0)stop()
}
const aheadLens=new T.PerspectiveCamera(),aheadAt=V(),aheadBounds={}
const followArc=!url.has('noFlightForecast')
function paint(t){
 const p=air.update(t,room)
 const eye=air.eye
 trafficFrame(!room,room&&stable.phase&&stable.reverse?camera:null,eye)
 frontGate(t,eye)
 const through=!!(room&&stable.reverse)
 const clear=false
 const guarded=through&&!url.has('fullGlass')&&camera.aspect>=.23&&camera.aspect<=3.5&&!url.has('twoViews')
 const next=followArc&&fly?.bend&&!playing&&!room&&!lock&&!rawInterval&&t===time?
   flightEye(fly,t+bindInterval.preview(),camera,aheadLens,aheadAt,aheadBounds,city.height):null
 const stationary=city.update(eye,room,camera,clear?true:guarded?2:false,next)
 streets?.(eye);avenue?.update(eye);park.update(t,eye,view.height);planting?.update(t,eye);life?.update(t,eye)
 if(room)room.update?.(t,p)
 mirror(eye)
 if(restrictLayers&&!restrictLayers.disabled){
  try{restrictLayers.prepare(eye,stationary);air.draw(room)}
  finally{restrictLayers.finish()}
 }else air.draw(room)
}
let aborted=false
const sequence=[[0,0,64,.143,.839],[42,0,50,.086,.921],[11,0,31,.07,.431],[12,0,32,.163,.512],
 [41,0,47,.102,.945],[0,1,63,.009,.633],[6,1,45,.058,.505],[7,1,49,.018,.856],[17,0,69,.032,.982]]
async function capture(still,reel=false){
 if(lock||!current)return
 const oldClean=part>=0?savedClean:document.body.classList.contains('clean'),fixed=!reel&&!still&&$('fixed').checked
 cancelTour();stop();fly=null;lock=true;aborted=false;ctl.enabled=false
 const flat=frameMode!=='tall'&&(frameMode==='wide'||innerWidth>=innerHeight)
 let w=flat?1920:1080,h=flat?1080:1920
 const original={eye:camera.position.clone(),q:camera.quaternion.clone(),target:ctl.target.clone(),fov:camera.fov,current,room,near:camera.near,far:camera.far}
 let message=''
 try{
  const {movie,download}=await import('./take.js')
  document.body.classList.add('clean');$('pro').hidden=false
  let label=$('pro').querySelector('span')
  stable.reset();desk?.hide();label.textContent='准备场景…'
  await city.rest
  if(still){
   if(!frameMode){
     const factor=qualityMode==='fullhd'?2:1
     w=renderer.domElement.width*factor;h=renderer.domElement.height*factor
   }
   else if(qualityMode!=='native'){w*=2;h*=2}
  }
  camera.aspect=w/h;camera.updateProjectionMatrix()
  const ceiling=qualityMode!=='native'?3840*2160:4700000
  const scale=Math.max(1,Math.min(2,Math.sqrt(ceiling/(w*h)),renderer.capabilities.maxTextureSize/Math.max(w,h)))
  renderer.setPixelRatio(1);renderer.setSize(Math.round(w*scale),Math.round(h*scale),false)
  const master=document.createElement('canvas')
  master.width=w;master.height=h
  const print=master.getContext('2d',{alpha:false})
  print.imageSmoothingEnabled=true;print.imageSmoothingQuality='high'
  function expose(t,first=false){
    if(renderer.getContext().isContextLost())throw Error('显卡上下文已丢失，请刷新后重试')
    if(first)for(let s=0;s<4;s++)paint(t)
    paint(t)
    print.drawImage(view,0,0,w,h)
  }
  const name=reel?'十五秒 · 深圳大学城':'深境 · '+current.name+(room?' '+room.floor+'F':'')
  if(still){
   expose(time,true)
   let pic=await new Promise(r=>master.toBlob(r,'image/png'))
   if(!pic)throw Error('无法获取画面')
   download(pic,name+'.png');message='已保存照片'
  }else{
   let n=reel?sequence.reduce((a,b)=>a+b[2],0):fixed?240:Math.round(length(room||current)*30)
   if(reel)for(let [id,l]of sequence){if(l)await openRoom(scenes[id].kind,l)}
   let j=0,begin=0
   let done=await movie(master,n,i=>{
    if(aborted)return false
    label.textContent='逐帧拍摄　'+(i+1)+' / '+n
    if(reel){
     if(i===begin+sequence[j][2]){begin+=sequence[j][2];j++}
     const [id,level,frames,a,b]=sequence[j]
     if(i===begin){
      current=scenes[id];room=level?places.get(current.kind+level):null
      stable.reset();camera.near=room?.04:.38;camera.far=room?10000:14000;camera.fov=room?66:(current.fov||48)
      camera.up.set(0,1,0);camera.updateProjectionMatrix()
     }
     const u=(i-begin)/(frames-1)
     const v=u+.14*(u*u*(3.-2.*u)-u)
     const vEnd=flat?b:[.879,.704,.403,.512,.922,.607,.28,.802,.935][j]
     movieCamera(T.MathUtils.lerp(a,vEnd,v))
     if(!flat&&j>0){
       camera.fov=[0,71,63,62,66,79,82,75,81][j]
       if(id===6)camera.lookAt(-.68*(1.-v),2.11+v*.43,-7.28)
       camera.updateProjectionMatrix()
     }
     if(id===12)camera.position.y+=1.35+1.52*Math.sin(Math.PI*.5*u)
     expose(7+i/30,i===begin)
    }else{if(!fixed)movieCamera(i/(n-1));expose(time+i/30,i===0)}
    return true
   },name+(flat?' · 横屏':' · 竖屏'))
   message=done?'MP4 已生成':'已取消拍摄'
  }
 }catch(e){message='拍摄失败 · '+e.message;console.error(e)}
 finally{
  current=original.current;room=original.room;camera.near=original.near;camera.far=original.far
  camera.position.copy(original.eye);camera.quaternion.copy(original.q);ctl.target.copy(original.target)
  stable.reset();lock=false;resize();camera.fov=original.fov;camera.updateProjectionMatrix();ctl.enabled=!room
  document.body.classList.toggle('clean',oldClean);$('pro').hidden=true;toast(message)
 }
}
function shootSetup(){
 $('detailLevel').value=qualityMode
 $('detailLevel').onchange=()=>{
   qualityMode=$('detailLevel').value;stable.setQuality(qualityMode==='high'?'high':'ultra');park.setSamples(stable.color.samples)
   planting?.setSamples(stable.color.samples)
   resize();stable.reset()
   toast('绘图缓冲　'+view.width+' × '+view.height)
 }
 $('tour').onclick=tour;$('replay').onclick=()=>{cancelTour();startShot(true);$('studio').hidden=true}
 $('abort').onclick=()=>aborted=true
 for(const i of ['wide','tall','fit'])$(i).onclick=()=>{
   frameMode=i==='fit'?'':i;for(const j of ['wide','tall','fit'])$(j).classList.toggle('on',j===i)
   resize();if(playing)movieCamera(filmTime/length(room||current))
 }
 $('photo').onclick=()=>capture(true);$('save').onclick=()=>capture(false);$('short').onclick=()=>capture(false,true)
 if(url.has('tour'))tour()
}
function aisle(step){
 let q=camera.position,c=T.MathUtils.clamp,kind=current.kind,f=room.floor
 let ranges=kind==='dorm'?[[-.413,.462,-3.13,3.38]]:kind==='dining'?[[-2.52,1.84,-5.82,11],[-10,10,-5.82,-4.17],[-10,10,10.32,11]]:f===1?[[-1.77,1.77,-12.8,19.6],[5.59,7.85,-12.8,19.6],[-7.85,-5.59,-12.8,19.6],[-7.85,7.85,13.35,19.6]]:[[-8.4,8.4,16.1,19.6],[-8.4,8.4,-19.6,-16.3]]
 if(kind==='library'&&f>1)for(let k of [-1,1]){
  let x=k*(8.68+1.10*Math.cos(.225*c(q.z+step.z,-16.5,16.5)))
  ranges.push([x-.45,x+.45,-16.5,16.5])
 }
 let best=1e9,w=q.x+step.x,z=q.z+step.z
 for(let [a,b,j,k] of ranges){
  let X=c(w,a,b),Z=c(z,j,k),g=(X-w)**2+(Z-z)**2
  if(g<best){best=g;step.x=X-q.x;step.z=Z-q.z}
 }
 if(kind==='library')step.y=1.64+4.6*(f-1)-q.y
}
function navigate(dt){
 if(playing)return orbitFilm(dt)
 if(fly){let k=Math.min(1,(time-fly.start)/fly.sec);k=k*k*(3-2*k)
 camera.position.lerpVectors(fly.from,fly.to,k);camera.position.y+=fly.rise*Math.sin(k*Math.PI);ctl.target.lerpVectors(fly.aim,fly.at,k)
 if(fly.bend){
   const w=transport(fly,k,camera.position,ctl.target,ctl)
   camera.fov=T.MathUtils.lerp(fly.fo,fly.fov,k)+Math.min(6,fly.rise*.02)*w
   camera.updateProjectionMatrix()
 }
 if(fly.angle)camera.position.sub(ctl.target).applyAxisAngle(V(0,1,0),-k*fly.angle).add(ctl.target)
 if(room&&fly.first){
    camera.quaternion.slerpQuaternions(fly.first,fly.last,k);camera.fov=T.MathUtils.lerp(fly.fo,fly.fov,k);camera.updateProjectionMatrix()
 }
 if(k>=1)fly=null}
 if(keys.has("KeyW")||keys.has("KeyA")||keys.has("KeyS")||keys.has("KeyD")){
 fly=null;
 let d=camera.getWorldDirection(V());d.y=0;d.normalize()
 let eye=camera.position,alt=room?1:eye.y-city.height(eye.x,eye.z)
 let speed=room?2.4:T.MathUtils.clamp(alt*.7,2.65,70)
 let step=d.clone().multiplyScalar(+keys.has('KeyW')-keys.has('KeyS')).addScaledVector(d.clone().cross(camera.up),+keys.has('KeyD')-keys.has('KeyA')).multiplyScalar(speed*dt*(keys.has("ShiftLeft")?2:1))
 if(room&&step.lengthSq()>0)aisle(step)
 if(!room&&alt<4&&step.lengthSq()>0){
  let floor=city.height(eye.x+step.x,eye.z+step.z)
  step.y=T.MathUtils.clamp(floor+alt-eye.y,-2*dt,2*dt)
 }
 ctl.target.add(step);camera.position.add(step)
 }
 if(!room)ctl.update()
 if(!room)camera.position.y=Math.max(camera.position.y,city.height(camera.position.x,camera.position.z)+1.55)
}
const bindInterval=campusClock()
const rawInterval=url.has('rawCadence')
document.addEventListener('visibilitychange',()=>{old=0;bindInterval(0)})
function render(ms){
 if(interrupted||renderer.getContext().isContextLost())return
 if(lock){if(gauges?.current)gauges.clean();requestAnimationFrame(render);old=ms;return}
 const dt=rawInterval?(old?Math.min(.085,(ms-old)/1000):.016):bindInterval(old?ms-old:0)
 old=ms;time+=dt
 navigate(dt)
 try{paint(time)}catch(err){
   if(renderer.getContext().isContextLost())return
   throw err
 }
 desk.draw()
 gauges?.frame()
 if(stamp<0){stamp=ms;$('splash').style.opacity=0}
 requestAnimationFrame(render)
}
async function main(){
 city=await world(scene,renderer,m=>$('status').textContent=m)
 mirror=riverMirror(renderer,city);air=lighting(scene,city,renderer,camera);stable=air.steady
 if(qualityMode==='high')stable.setQuality('high')
 $('status').textContent='沿大沙河展开校园'
 frontGate=makeCourt(scene,city.height);floodlights(scene)
 park=await garden(scene,city.height)
 park.setSamples(stable.color.samples)
 city.surface=park.river.geometry
 city.groveMirror=park.edge.reflect
 visit(0,true)
 if(rev>=3){
 let lib=await import('./life.js');life=await lib.createLife(scene,city.height)
 for(let x of life.shots)scenes.push({...x,sub:'校园生活'})
 if(rev>=5){
 const [{architecture},{hitplaza},{understory}]=await Promise.all([import('./architecture.js'),import('./hitplaza.js'),import('./understory.js')])
 scenes[3].path=[[[-461,55,418],[-414,43,541]],[[-424,52,431],[-412,41,541]],[[-379,57,440],[-412,41,541]]]
 let gates=architecture(scene,city.height)
 gates.forEach((s,i)=>{
   let p=V(...s.eye),q=V(...s.aim),forward=q.clone().sub(p);forward.y=0;forward.normalize()
   let end=p.clone().addScaledVector(forward,i===1?6:4.1).addScaledVector(forward.clone().cross(V(0,1,0)),i===0?1.25:-1.23)
   let center=p.clone().lerp(end,.47);center.y+=.22
   scenes.push({...s,name:['图书馆入口','哈工大门厅','汇丰入口'][i],sub:s.name,id:[632,26,70][i],fov:[53,57,55][i],kind:i===0?'library':undefined,
    path:[[s.eye,s.aim],[center.toArray(),s.aim],[end.toArray(),s.aim]]})
 })
 let court=hitplaza(scene,city.height);scenes.push({...court,sub:'哈尔滨工业大学（深圳）',id:26})
 planting=understory(scene,city.height)
 planting.setSamples(stable.color.samples)
 const [{laneways},{avenues}]=await Promise.all([import('./laneways.js'),import('./avenues.js')])
 ;[streets,avenue]=await Promise.all([laneways(scene),avenues(scene,city),planting.ready])
 for(let shot of planting.shots){
  const p=V(...shot.eye),q=V(...shot.aim),r=q.clone().sub(p);r.y=0;r.normalize()
  let path=[0,3,6].map((s,i)=>{let o=p.clone().addScaledVector(r,s);o.y+=city.height(o.x,o.z)-city.height(p.x,p.z)
  return[o.toArray(),q.clone().addScaledVector(r,s*.4).toArray()]})
  scenes.push({...shot,sub:'校园街巷',path})
 }
 }
 menu()
 }
 const path=[-850,-844,-836.6,-827.6].map((x,i)=>{
  const z=882.99+(x+844)*.499
  const eye=[x,city.height(x,z)+[3.066,2.63,2.33,2.16][i],z]
  return [eye,[x+33,eye[1]+.39,z+16.53]]
 })
 scenes.push({name:'荔园林荫路',sub:'荔园公寓 · 窗下步道',eye:path[1][0],aim:path[1][1],fov:64,path})
 extendScenes(scenes)
 restrictLayers=plantingClip([park.group,planting?.group])
 if(!url.has('oldTree'))city.rest.then(()=>anchorWorld(scene,city,park,planting,avenue,life))
 customShot=scenes.length
 dir=await directory(city,scenes)
 desk=director({aimControl,get:()=>({room,current,playing,lock,active,other:active===customShot}),scenes,dir,cam:camera,view,selectShot:visit,go,toRoom:enter,toggle,clean,local:a=>go(a,'orbit'),action:roomAction})
 let loaded
 if(!url.has('coldStart')){
   const {readiness}=await import('./readiness.js')
   loaded=await readiness({city,scene,renderer,camera,life,cover:$('splash'),status:$('status'),stable,openRoom,
     sample:async(i,f,p)=>{
       visit(i,true,true)
       if(f)await enter(f,true)
       movieCamera(p)
       paint(0)
     }
   })
   visit(0,true)
 }
 let id=url.get('at')??'10'
 if(id){
   const i=scenes.findIndex((a,j)=>a.kind===id||String(j)===id)
   if(i>=0){
     visit(i,true)
     const kind=scenes[i].kind
     if(kind&&(!/^\d+$/.test(id)||Number(url.get('floor'))>=1)&&(rev>=4||rev>=2&&kind==='library')){
       await enter(kind==='library'?Math.max(1,Math.min(3,Math.floor(+url.get('floor')||1))):1)
     }
   }
 }
 if(room&&url.has('view')){
   const slot=({window:'窗边',desk:'书桌',table:'阅览桌',counter:'取餐台',atrium:'中庭'})[url.get('view')]||url.get('view')
   const index=room.spots.findIndex(x=>x[0]===slot)
   if(index>=0){
    const [,from,to,fov]=room.spots[index]
    camera.fov=fov;camera.updateProjectionMatrix();setView(from,to)
    room.spot=(index+1)%room.spots.length;menu()
   }
 }
 shootSetup()
 const start=/^-?\d+$/.test(url.get('building'))?dir.list.get(+url.get('building')):undefined
 if(url.has('building')&&start)go(start,/^[012]$/.test(url.get('shot'))?'hero'+url.get('shot'):'front',true)
 if(url.has('clean'))clean()
 if(url.has('meter'))gauges=meter(renderer,view)
 state={scenes,quality:()=>qualityMode,proof:()=>({active}),get room(){return room}}
 requestAnimationFrame(render)
}
main().catch(e=>{console.error(e);if(!interrupted)offerRecovery('校园资源未完整载入。请将压缩包完整解压，双击“启动沙盘”后重试。')})
