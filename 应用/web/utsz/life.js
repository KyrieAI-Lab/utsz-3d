import * as T from 'three'
import {lanes,bridge} from './life/lanes.js'
import {paths} from './life/liyuan.js'
import {actor} from './life/actors.js'
import {studentStep,keepCoverage} from './life/motion.js'
import {fleet} from './life/fleet.js'
import {student,loadCast} from './life/cast.js'
import {penumbra} from './life/penumbra.js'
const {PI,cos,sin,hypot,max,min,atan2}=Math,TAU=PI*2, V=(...a)=>new T.Vector3(...a)
const put=(v,dx,dy,dz)=>[v.x+dx,v.y+dy,v.z+dz]
const full=[7,8,9,3,0,2,8,1,6,7,1,0,7,8,2]
function route(points){
 let lengths=[0]
 for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+points[i].distanceTo(points[i-1]))
 let length=lengths[lengths.length-1]
 return {length,at(d,out=V()){
  d=min(length,max(0,d))
  let l=0,r=points.length-1
  while(l<r-1){let m=(l+r)>>1;if(lengths[m]>d)r=m;else l=m}
  return out.lerpVectors(points[l],points[r],(d-lengths[l])/max(.0001,lengths[r]-lengths[l]))
 }}
}
function shadowLayer(group,n){
 let plane=new T.PlaneGeometry(1,1).rotateX(-PI/2)
 let mat=new T.ShaderMaterial({
  ...keepCoverage,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
  vertexShader:'varying vec2 tc;void main(){tc=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 tc;void main(){vec2 q=tc*tc;q*=q;float a=1.-smoothstep(.04,1.,q.x+q.y);gl_FragColor=vec4(.045,.066,.10,.45*a);}'
 })
 let m=new T.InstancedMesh(plane,mat,n),o=new T.Object3D()
 m.name='移动接触阴影';m.frustumCulled=false;m.count=0;group.add(m)
 return {reset(){m.count=0},shade(x,y,z,L,W,yaw=0,pitch=0){
  if(m.count>=n)return
  o.position.set(x,y,z);o.rotation.set(0,yaw,pitch,'YXZ');o.scale.set(L,1,W);o.updateMatrix()
  m.setMatrixAt(m.count++,o.matrix)
 },flush(){m.instanceMatrix.needsUpdate=true}}
}

function crossing(side){
 return route(bridge.map(([x,y,h])=>V(x-side*.92794,h+(Math.abs(side)>3.275?.176:.016),-y-side*.37278)))
}
function bridgeLoop(a,b){
 let pts=[],bike=Math.abs(a)<3
 const samples=[[71.55,-392.02,20.18],[75.48,-382.03,19.85],[78.45,-374.67,19.76],...bridge,[107.02,-303.74,19.79],[108.81,-299.42,20.075],[109.58,-297.66,20.126]]
 const outside=(i,offset)=>{
  let [x,y,h]=samples[i]
  return V(x-offset*.92794,h+(bike?.109:.219),-y-offset*.37278)
 }
 const turn=(a,b,forward)=>{
  const radius=a.distanceTo(b)*.5,u=V(.37278*forward,0,-.92794*forward)
  for(let k=1;k<=14;k++){
   let theta=k*PI/14
   pts.push(a.clone().lerp(b,(1-cos(theta))*.5).addScaledVector(u,radius*sin(theta)))
  }
 }
 const last=samples.length-1
 function sample(i,h){
  if(i<3||i>last-3)return outside(i,h)
  let [x,y,z]=samples[i]
  return V(x-h*.92794,z+(bike?.016:.176),-y-h*.37278)
 }
 for(let i=0;i<=last;i++)pts.push(sample(i,a))
 turn(pts.at(-1),sample(last,b),1)
 for(let i=last-1;i>=0;i--)pts.push(sample(i,b))
 turn(pts.at(-1),pts[0],-1)
 return route(pts)
}
function circuit(lane){
 const r=36.61+1.215*(lane+.48),a=42.18,q=.877*PI/180
 return {length:a*4+TAU*r,at(d,out=V()){
   const u=(d+this.length)%this.length
   let x,y
   if(u<2*a){x=r;y=u-a}
   else if(u<2*a+PI*r){let f=(u-2*a)/r;x=r*cos(f);y=a+r*sin(f)}
   else if(u<4*a+PI*r){x=-r;y=3*a+PI*r-u}
   else{let f=(u-4*a-PI*r)/r;x=-r*cos(f);y=-a-r*sin(f)}
   return out.set(339.13+x*cos(q)-y*sin(q),25.566,731.72-x*sin(q)-y*cos(q))
 }}
}
function shot(name,path){return {name,eye:path[0][0],aim:path[0][1],path}}
export async function createLife(scene,height){
 await loadCast()
 const group=new T.Group(),people=[],vehicles=[],contacts=shadowLayer(group,1024),cars=fleet(group,contacts.shade,scene)
 const cast=penumbra(group)
 group.name='校园日常 · 动态人车';scene.add(group)
 let seed=2071,random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const students=[0,1,2,3,4,5,6,7,8,11,12,13,14],runners=[0,5,4,2,1,13]
 function crowd(line,mode,n,speed,dir=1,loop=false,roll){
  const step=line.length/n,phase=random()*.86
  for(let i=0;i<n;i++){
   const roster=roll||(mode==='run'||mode==='ride'?runners:students)
   let j=roster[roll?i%roll.length:Math.floor(random()*roster.length)]
   let prop=mode==='ride'?'helmet':mode==='run'?[null,'cap',null,null,'whitecap','headphones'][j%6]:({2:'headphones',6:'folder',8:'carry',4:'bottle',7:'folder'})[j]
   people.push({line,mode,speed,dir,loop,j,prop,scale:mode==='ride'?1:.987+random()*.054,offset:((i+phase+.15*random())%n)*step,phase:random()})
  }
 }
 let avenue
 for(let [id,k,mode,main,flat] of lanes){
  let points=[]
  for(let i=0;i<flat.length;i+=3)points.push(V(flat[i]*.001,flat[i+1]*.001,flat[i+2]*.001))
  let line=route(points),hot=id===977527111||id===977527112
  if(id===977527111&&k===1)avenue=line
  if(mode!=='car'){crowd(line,mode,max(2,Math.floor(line.length/(mode==='walk'?17:56))),mode==='walk'?1.37:4.2);continue}
  let n=Math.floor(line.length/(hot?42:main?67:93)),step=line.length/n,speed=(hot?9:main?9:5.7)+random()*1.4+k*1.2,start=random()*.7
  for(let i=0;i<n;i++){
   let kind=main&&(i+id+k)%12===1?4:full[Math.floor(random()*full.length)]
   vehicles.push({line,speed,kind,idx:Math.floor(random()*16),offset:(i+start+random()*.266)*step})
  }
 }
 crowd(bridgeLoop(-4.04,-4.9),'walk',6,1.29,-1,true,[1,6,3,14,11,13])
 crowd(bridgeLoop(4.04,4.9),'walk',5,1.45,1,true,[4,7,12,8,5])
 crowd(bridgeLoop(-2.28,2.28),'ride',2,3.87,1,true,[0,2])
 const marks=[37,64,91,158,132,191,30,53,83,139,186,42,91]
 for(const [i,p] of people.slice(-13).entries())p.offset=p.dir>0?marks[i]:p.line.length-marks[i]
 for(let lane=1;lane<=6;lane++)crowd(circuit(lane),'run',5,2.95+lane*.121,1,true,[runners[lane-1]])
 function avenueWalk(x,z,y,angle,start,end,offset,dir,n){
  const p=d=>V(x+d*cos(angle)-offset*sin(angle),y,z-d*sin(angle)-offset*cos(angle))
  crowd(route([p(start),p(end)]),'walk',n,1.25+random()*.28,dir)
 }
 for(let r of [-10.7,-8.68,8.47,9.86])avenueWalk(-442.94,276.52,26.295,-64.246*PI/180,45,144,r,r===-8.68||r===9.86?1:-1,7)
 const A=55.66*PI/180,C=cos(A),S=sin(A)
 const hit=(u,v,h=24.125)=>V(-376.34+C*u+S*v,h,887.30-S*u+C*v)
 for(let u of [-36,-33,35.7,37.8])crowd(route([hit(u,25),hit(u,116)]),'walk',3,1.32,u<0?1:-1)
 crowd(route([hit(-27,24.3),hit(27,24.3)]),'walk',3,1.21)
 for(let [u,v,j] of [[-8,43,1],[6,65,13],[9,87,4]]){
  crowd(route([hit(u,v,24.23),hit(u+.01,v+.01,24.23)]),'idle',1,0,1,false,[j])
 }
 for(let l of [-1.8,-.57,.61,1.78]){
  avenueWalk(1558,-614,32.56,atan2(17,73),5,69,l,l<0?1:-1,5)
 }
 const main=paths[679195788].slice(108).reverse(),link=paths[679195789]
 const side=(pts,r)=>route(pts.map(([x,h,z],i)=>{
   let a=pts[Math.max(i-1,0)],b=pts[Math.min(i+1,pts.length-1)]
   const t=Math.atan2(b[2]-a[2],b[0]-a[0]),X=x-r*Math.sin(t),Z=z+r*Math.cos(t)
   return V(X,Math.max(h+.109,height(X,Z)+.112),Z)
 }))
 function pass(line,m,speed,dir,k,dist){
  crowd(line,m,1,speed,dir,false,[k]);let p=people[people.length-1];p.offset=dir>0?dist:line.length-dist
 }
 const go=side(main,1.75),come=side(main,-1.68)
 for(const [k,d] of [[0,52],[13,78],[14,103],[8,166]])pass(go,'walk',1.24+(k%3)*.033,1,k,d)
 for(const [k,d] of [[12,69],[2,94],[7,119],[11,142],[6,14]])pass(come,'walk',1.27+(k%2)*.17,-1,k,d)
 pass(side(main,-.58),'ride',4.346,-1,4,91)
 pass(side(main,.48),'ride',3.943,1,5,26)
 pass(side(main,.55),'ride',4.1,1,1,149)
 for(const j of [-1,1])crowd(side(link,j*1.53),'walk',6,1.31,j,false,j>0?[3,6,0,2,4,7]:[14,5,11,8,1,12])
 const shots=[
  shot('彩虹桥 · 课间',[[5,-2.97,1.65,15,-4.5,1.17],[14,-3.04,1.54,23,-4.06,1.12],[26,-3.05,1.72,34,-3.9,1.17],[37,-3.04,2.15,46,-3.24,1.23],[46,-2.04,3.6,60,-.48,1.48]].map(([d,o,h,a,b,c])=>[put(crossing(o).at(d),0,h,0),put(crossing(b).at(a),0,c,0)])),
  shot('学苑大道 · 车流',[[391,4.6,361,1.4],[356,3.95,326,1.23],[323,3.83,301,1.28],[288,3.93,256,1.42],[245,5.5,212,1.4]].map(([d,h,a,b])=>[put(avenue.at(d),0,h,0),put(avenue.at(a),0,b,0)])),
  shot('体育中心 · 晨跑',[[19,1.26,32],[31,1.07,43],[46,1.45,58],[65,3.22,77],[87,7.26,104]].map(([a,h,b])=>[put(circuit(-.3).at(a),0,h,0),put(circuit(3).at(b),0,1.03,0)]))
 ]
 const here=V(),front=V(),back=V(),dir=V(),view=V(),delta=V(),pool=new Map(),live=[]
 function take(p,lo){
  const key=p.mode+p.j+lo+p.prop
  let list=pool.get(key)
  if(!list){list=[];pool.set(key,list)}
  let obj=list.pop()
  if(!obj){obj=student(p.j,p.mode,lo,p.prop)||actor(p.j%12,p.mode,lo);obj.castShadow=false;obj.key=key;group.add(obj)}
  obj.visible=true;live.push(obj)
  return obj
 }
 function prime(renderer){
  while(live.length){const actor=live.pop();actor.visible=false;pool.get(actor.key).push(actor)}
  const prior=renderer.getRenderTarget(),roster=new Set(),masked=[]
  const a=new T.PerspectiveCamera(62,1,.05,14),tile=new T.WebGLRenderTarget(24,24)
  a.position.set(.9,1.45,3);a.lookAt(0,1,0);a.layers.set(29)
  const shadow=renderer.shadowMap,automatic=shadow.autoUpdate,dirty=shadow.needsUpdate
  const enable=o=>{masked.push([o,o.layers.mask]);o.layers.enable(29)}
  try{
    shadow.autoUpdate=shadow.needsUpdate=false
    scene.traverse(n=>{if(n.isLight)enable(n)})
    for(const p of people)for(const lo of [true,false]){
      const key=p.mode+p.j+lo+p.prop
      if(roster.has(key))continue
      roster.add(key)
      const actor=take(p,lo)
      actor.traverse(o=>{
        if(!o.isMesh)return
        enable(o)
        if(o.skeleton){
          if(!o.skeleton.boneTexture)o.skeleton.computeBoneTexture()
          renderer.initTexture(o.skeleton.boneTexture)
        }
      })
    }
    renderer.setRenderTarget(tile)
    renderer.render(scene,a)
  }finally{
    shadow.autoUpdate=automatic;shadow.needsUpdate=dirty
    for(const [o,mask]of masked)o.layers.mask=mask
    while(live.length){const actor=live.pop();actor.visible=false;pool.get(actor.key).push(actor)}
    renderer.setRenderTarget(prior);tile.dispose()
  }
  return roster.size
 }
 const castList=new Map()
 function update(t,camera){
  if(!group.visible)return
  const eye=camera.position
  camera.getWorldDirection(view)
  while(live.length){let obj=live.pop();obj.visible=false;pool.get(obj.key).push(obj)}
  contacts.reset();cast.reset();cars.reset()
  const golden=scene.backgroundIntensity<.88
  let aperture=Math.cos(Math.min(1.545,Math.atan(Math.tan(camera.fov*PI/360)*Math.hypot(camera.aspect,1))+.12))
  castList.clear()
  for(const p of people){
   const line=p.line,d=t*p.speed+p.offset,q=d%line.length
   line.at(p.dir>0?q:line.length-q,here)
   let dist=delta.subVectors(here,eye).length()
   if(dist>143||delta.dot(view)<aperture*dist-2.25)continue
   const score=dist*(p.seen?0.78:1)
   if(!castList.has(p.j)||castList.get(p.j).score>score){
    p.score=score;castList.set(p.j,p)
   }
  }
  for(const p of people)p.seen=castList.get(p.j)===p
  for(const p of castList.values()){
   const line=p.line,d=t*p.speed+p.offset,q=d%line.length
   let s=p.dir>0?q:line.length-q
   line.at(s,here)
   let dist=delta.subVectors(here,eye).length()
   line.at(s+p.dir*.49,front);line.at(s-p.dir*.49,back);dir.subVectors(front,back)
   let yaw=atan2(dir.x,dir.z),obj=take(p,dist>31)
   obj.position.copy(here);obj.scale.setScalar(p.scale)
   obj.rotation.set(p.mode==='ride'?-atan2(dir.y,hypot(dir.x,dir.z)):0,yaw,0,'YXZ')
   obj.updateMatrix();studentStep(p,obj.matrix,dist>31)
   obj.pose(t,d/p.scale,p.phase)
   cast.draw(obj,dist,yaw,dir.y/hypot(dir.x,dir.z),golden)
   if(dist<92){
    const bike=p.mode==='ride'
    contacts.shade(here.x,here.y+.017,here.z,bike?2.02:.72,bike?.46:.344,yaw-PI*.5,atan2(dir.y,hypot(dir.x,dir.z)))
   }
  }
  for(const v of vehicles){
   let d=t*v.speed+v.offset,s=d%v.line.length
   v.line.at(s,here)
   let dist=delta.subVectors(here,eye).length()
   if(dist>655||delta.dot(view)<aperture*dist-8)continue
   let span=v.kind===4?3:1.42
   v.line.at(s+span,front);v.line.at(s-span,back);dir.subVectors(front,back)
   let yaw=atan2(-dir.z,dir.x),grade=atan2(dir.y,hypot(dir.x,dir.z))
   cars.put(v,v.kind,v.idx,dist,here.x,(front.y+back.y)*.5,here.z,yaw,grade,d)
  }
  contacts.flush();cast.flush();cars.flush()
 }
 return {group,shots,update,prime,stats:{people:people.length,vehicles:vehicles.length}}
}
