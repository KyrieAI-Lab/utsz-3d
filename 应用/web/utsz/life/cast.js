import {wardrobeMemory,closeLoom,bindClothing} from './weave.js'
import * as T from 'three'
import {GLTFLoader} from './GLTFLoader.js'
import {clone} from './SkeletonUtils.js'
import {cycle} from './actors.js'
import {enroll,jacket,portrait,kinetic} from './portrait.js'
import {outfit} from './wardrobe.js'
const list=['teen-character','teen-girl','hoodie-teen','woman-in-sweater','man-in-t-shirt','female-athlete','teacher','business-woman','businessman','guitarist','chef-woman','scientist','hiker','man','woman']
const templates=[],mats=new Map(),tau=2*Math.PI
const V=(...p)=>new T.Vector3(...p)
const paint=['536b87','82946e','67825e','c68930','4b5356','cd3947','a59c89','416582','354761','47766a','5d434f','207f98']
async function midRange(name){
 const r=await fetch(new URL(name+'-mid.bin.gz',import.meta.url))
 if(!r.ok)throw new Error(name)
 const raw=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const [n,k]=new Uint32Array(raw,0,2),geo=new T.BufferGeometry()
 const v=new T.InterleavedBuffer(new Float32Array(raw,8,n*13),13)
 const skin=new T.InterleavedBuffer(new Uint8Array(raw,8,n*52),52)
 for(let [key,offset,size] of [['position',0,3],['normal',3,3],['uv',6,2],['skinWeight',9,4]])
  geo.setAttribute(key,new T.InterleavedBufferAttribute(v,size,offset))
 geo.setAttribute('skinIndex',new T.InterleavedBufferAttribute(skin,4,32))
 geo.setIndex(new T.BufferAttribute(new Uint16Array(raw,8+52*n,k),1))
 return geo
}
export async function loadCast(){
 if(typeof window==='undefined')return
 const l=new GLTFLoader(),portraits=enroll()
 await Promise.all(list.map(async(name,i)=>{
  try{
   const [g,mid]=await Promise.all([l.loadAsync(new URL(name+'-near.glb',import.meta.url).href),midRange(name).catch(()=>null)])
   const h=Number.parseFloat(g.scene.getObjectByName('Armature').userData.dimensions_m.split(' x ')[2])
   wardrobeMemory(g,i)
   templates[i]={base:g.scene,clips:g.animations,h,mid}
  }catch(e){console.warn('Local cast',name,e.message)}
 }))
 closeLoom()
 await portraits
}
function threads(src,j,k,h){
 if(j>=6){kinetic(src,j);return src}
 const key=k*16+j
 if(!mats.has(key)){
  const mat=src.clone()
  mat.normalScale?.set(.74,-.74)
  mat.map.anisotropy=4
  mat.onBeforeCompile=s=>{
   s.uniforms.dye={value:new T.Color('#'+paint[j])}
   s.uniforms.fit={value:new T.Vector3(h,k,j>5?1:0)}
   s.vertexShader='varying vec3 rest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest=position;')
   s.fragmentShader='varying vec3 rest;uniform vec3 dye;uniform vec3 fit;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 c=diffuseColor.rgb;
    float v=rest.y/fit.x;
    float cloth=smoothstep(.49,.54,v)*(1.-smoothstep(.806,.872,v));
    float l=dot(c,vec3(.262,.669,.069));
    float blue=smoothstep(.0,.029,c.b-c.r);
    float green=smoothstep(.0,.022,c.g-c.b);
    float red=smoothstep(.03,.144,c.r-c.g);
    float m=fit.y<.5?blue:fit.y<2.5?green:fit.y<3.5?smoothstep(.044,.16,c.r-c.b):fit.y<4.5?1.-smoothstep(.01,.05,c.r-c.b):red;
    if(fit.y>2.5&&fit.y<3.5)m*=1.-smoothstep(.778,.804,v);
    vec3 rgb=dye*l/max(.06,dot(dye,vec3(.262,.669,.069)));
    diffuseColor.rgb=mix(c,rgb,.92*cloth*fit.z*m);
   `)
  }
  kinetic(mat,j);mats.set(key,mat)
 }
 return mats.get(key)
}
const q=new T.Quaternion(),dir=V(),local=V(),axisX=V(1,0,0),axisY=V(0,1,0)
function joint(b,x,y,z,roll=0){
 const c=b.children[0]
 if(c)local.copy(c.position).normalize().applyQuaternion(b.rest)
 else local.copy(b.position).normalize()
 q.identity()
 for(let n=b.parent;n&&n.isBone;n=n.parent)q.premultiply(n.quaternion)
 dir.set(x,y,z).normalize().applyQuaternion(q.invert())
 b.quaternion.copy(b.rest).premultiply(q.setFromUnitVectors(local,dir))
 if(roll)b.quaternion.premultiply(q.setFromAxisAngle(dir,roll))
 b.updateWorldMatrix(false,false)
}
function posture(body,b,h,mode,j,obj,prop){
 const ride=mode==='ride',sitting=mode==='sit',walking=mode==='walk'
 const supper=prop==='chopsticks',reading=mode==='sit'&&!supper
 let H=ride?1.754:h,scale=H/h
 body.scale.setScalar(scale)
 body.updateMatrixWorld(true)
 let hip=b.Hips,root0=hip.position.clone()
 const spin=ride?cycle(j):null
 const tray=prop==='tray',book=prop==='book'||prop==='journal',hold=tray||book
 if(spin)obj.add(spin)
 if(sitting){hip.position.y=supper?62.3:59.9;hip.position.z-=3.5;body.updateMatrixWorld(true)}
 if(ride){
  hip.position.y=104.2/scale
  const h=hip.getWorldPosition(V())
  const z0=(b.LeftUpLeg.getWorldPosition(V()).z+b.RightUpLeg.getWorldPosition(V()).z)/2
  hip.position.z=(-.162-z0+h.z)*100/scale
  body.updateMatrixWorld(true)
  joint(b.Spine02,0,.795,.621)
  joint(b.neck,0,.997,.085)
 }
 const sides=[-1,1].map(s=>{
  const l=s>0?'Left':'Right'
  const [arm,fore,hand,thigh,knee,foot]=['Arm','ForeArm','Hand','UpLeg','Leg','Foot'].map(n=>b[l+n])
  if(ride){
   const shoulder=arm.getWorldPosition(V()),reachY=shoulder.y-1.062,reachZ=.247-shoulder.z
   const u=fore.position.length()*scale*.01,v=hand.position.length()*scale*.01
   const bend=Math.acos(T.MathUtils.clamp((reachY*reachY+reachZ*reachZ-u*u-v*v)/(2*u*v),-.99,.99))
   const pitch=Math.atan2(reachZ,reachY)-Math.atan2(v*Math.sin(bend),u+v*Math.cos(bend))
   joint(arm,s*.088,-Math.cos(pitch),Math.sin(pitch))
   joint(fore,-s*.009,-Math.cos(pitch+bend),Math.sin(pitch+bend))
  }
  const l1=knee.position.length()*scale*.01,l2=foot.position.length()*scale*.01
  const pos=thigh.getWorldPosition(V()),shoulder=arm.getWorldPosition(V())
  return {arm,fore,hand,thigh,knee,foot,l1,l2,s,pos,shoulder}
 })
 const tmp=new T.Matrix4(),handV=V(),sideV=V(),armV=V(),lowV=V()
 return (t,d=0,phase=0)=>{
  tmp.copy(obj.matrixWorld);obj.matrixWorld.identity()
  body.updateMatrixWorld(true)
  const a=(d/5.32+phase)*tau
  const clock=j*2.41+t,look=Math.sin(.927*clock+.7)
  const bite=supper?Math.pow(Math.max(.0,Math.cos(clock*1.212)),1.911):0
  const gaze=Math.sin(.69*clock+1.17*j)
  const turning=reading&&obj.leaf?((t-j*.521+obj.leaf*2.475)%(6.9+obj.leaf*.475))/1.235:99
  const flip=turning<1?Math.sin(Math.PI*turning):0
  if(ride)spin.spin(a)
  else if(sitting){
    const beat=Math.sin(t*.99+j*1.7)
    hip.position.y=(supper?62.3:59.9)+.25*beat
    hip.position.x=root0.x+.71*Math.sin(t*.86+2.72*j)
    b.Spine.quaternion.copy(b.Spine.rest).premultiply(q.setFromAxisAngle(axisX,.164+.028*beat+.036*flip))
    joint(b.Spine02,.021*look,1,.253+.062*beat+.074*bite+.052*flip)
    joint(b.neck,.031*beat,.985,.145+.065*Math.sin(.785*clock+j))
  }else if(!walking){
   hip.position.x=root0.x+.67*Math.sin(t*1.44+j)
   hip.position.y=root0.y+.14*Math.sin(t*1.94+j)
  }
  b.Head.quaternion.copy(b.Head.rest).multiply(q.setFromAxisAngle(axisY,(ride?.068:sitting?.082:.218)*Math.sin(t*(sitting?.92:1.33)+j)))
  b.Head.quaternion.multiply(q.setFromAxisAngle(axisX,(ride?-.088:sitting?(supper?.313-.112*bite-.194*Math.max(look,0):.446-.21*Math.pow(Math.max(0,gaze),4)):book?.37:.036)+.048*Math.cos(t*1.93+j)))
  const y=h*(book?.661:.581)+.008*Math.sin(t*1.212+j)
  if(obj.readingAccessory){
   obj.readingAccessory.position.set(0,y,.328)
   obj.readingAccessory.rotation.x=book?-.612+.047*Math.cos(t*1.3):0
  }
  for(let {arm,fore,hand,thigh,knee,foot,l1,l2,s,pos,shoulder} of sides){
   if(sitting){
    const side=.094*s+.019*Math.cos(clock*.77+s)
    joint(thigh,side,-.089-.035*s,.996);joint(knee,.06*s,-1,.14*s-.06)
    joint(foot,s*.118,-.55,.81)
    shoulder.setFromMatrixPosition(arm.matrixWorld)
    const u=fore.position.length()*.01,v=hand.position.length()*.01
    const d=s<0?bite:0
    const id=(j*291.729%1)
    const stroke=Math.sin(1.77*clock+3.*s)
    let tx=s*(.145+.026*stroke),ty=.824+.007*stroke,tz=.312+.026*Math.sin(2.09*clock+.47*s)
    if(supper){
     if(s>0){ // relaxed arm on the edge of the table
       tx=.177+.017*stroke;ty=.827;tz=.298+.013*gaze
     }else{
       tx=-.092+.082*d+.032*stroke
       ty=.9+(shoulder.y+.066-.90)*d+.014*stroke
       tz=.342+.028*gaze-.114*d
     }
    }else if(s<0){
     tx=-.093+.041*stroke+.132*flip
     ty=.836+.006*gaze+.072*flip;tz=.346+.021*stroke+.053*flip
    }else if(id<.31){
     tx=.179;ty=.811+.009*gaze;tz=.264+.021*stroke
    }
    handV.set(tx,ty,tz).sub(shoulder)
    const reach=T.MathUtils.clamp(handV.length(),Math.abs(u-v)+.021,u+v-.016)
    handV.normalize()
    sideV.set(s*(.342+.13*id),-.91,-.59)
    sideV.addScaledVector(handV,-sideV.dot(handV)).normalize()
    const advance=(u*u+reach*reach-v*v)/(2*reach)
    armV.copy(handV).multiplyScalar(advance).addScaledVector(sideV,Math.sqrt(Math.max(0,u*u-advance*advance)))
    lowV.copy(handV).multiplyScalar(reach).sub(armV)
    joint(arm,armV.x,armV.y,armV.z)
    joint(fore,lowV.x,lowV.y,lowV.z)
    joint(hand,-s*(.121+.124*d),supper?-.212+.243*d:-.296,.98,s*(supper?.76:1.25))
    continue
   }
   if(!ride){
    if(walking)shoulder.setFromMatrixPosition(arm.matrixWorld)
    if(hold){
     const u=fore.position.length()*.01,v=hand.position.length()*.01
     const dy=shoulder.y-y+(tray?-.031:.045),dz=(tray?.266:.248)-shoulder.z
     const bend=Math.acos(T.MathUtils.clamp((dy*dy+dz*dz-u*u-v*v)/(2*u*v),-.999,.999))
     const pitch=Math.atan2(dz,dy)-Math.atan2(v*Math.sin(bend),u+v*Math.cos(bend))
     joint(arm,s*.163,-Math.cos(pitch),Math.sin(pitch))
     joint(fore,-s*(tray?.157:.329),-Math.cos(pitch+bend),Math.sin(pitch+bend))
     joint(hand,-s*.356,book?.27:-.08,.95,s*(tray?-1.12:.08))
     continue
    }
    joint(arm,s*(.303+.032*Math.sin(t+j*s)),-1,-.124+.049*Math.sin(t+j))
    joint(fore,-.034*s,-.956,.395+.085*Math.cos(t*.92+j))
    if(j%3===0&&s===1&&!prop)joint(fore,-.33,-.37,.86)
    continue
   }
   const Z=-.115+s*.163*Math.cos(a),Y=.441-s*.163*Math.sin(a)
   const dy=pos.y-Y,dz=Z-pos.z
   let bend=Math.acos(T.MathUtils.clamp((dy*dy+dz*dz-l1*l1-l2*l2)/(2*l1*l2),-1,1))
   let flex=Math.atan2(dz,dy)+Math.atan2(l2*Math.sin(bend),l1+l2*Math.cos(bend))
   joint(thigh,.061*s,-Math.cos(flex),Math.sin(flex))
   joint(knee,-.031*s,-Math.cos(flex-bend),Math.sin(flex-bend))
   joint(foot,.076*s,-.745,.79)
  }
  obj.matrixWorld.copy(tmp)
 }
}
export function student(j,mode,small=false,prop){
 const k=j
 const g=templates[k]
 if(!g)return
 const obj=new T.Group(),body=clone(g.base),bones={}
 obj.add(body);obj.name='校园 · '+list[k]
 body.traverse(n=>{
  if(n.isBone){bones[n.name]=n;n.rest=n.quaternion.clone()}
  if(n.isSkinnedMesh){
   n.frustumCulled=false;n.receiveShadow=true
   if(small&&g.mid)n.geometry=g.mid
   n.geometry=jacket(n.geometry,j);n.material=bindClothing(threads(n.material,j,k,g.h))
  }
 })
 const animateFace=portrait(bones,j,obj)
 obj.projectionBones=['Hips','Spine','Head','RightUpLeg','RightLeg','RightFoot','LeftUpLeg','LeftLeg','LeftFoot','RightArm','RightForeArm','RightHand','LeftArm','LeftForeArm','LeftHand','RightToeBase','LeftToeBase'].map(n=>bones[n])
 if(mode==='idle'||mode==='ride'||mode==='sit')obj.pose=posture(body,bones,g.h,mode,j,obj,prop)
 else{
  const mix=new T.AnimationMixer(body),clip=g.clips.find(c=>c.name===mode)
  const stride=(mode==='run'?2.16:1.31)*g.h/1.72
  mix.clipAction(clip).play()
  body.position.y=-.015
  const carry=prop==='tray'||prop==='book'?posture(body,bones,g.h,mode,j,obj,prop):null
  obj.pose=(t,d=0,p=0)=>{mix.setTime((d/stride+p)%1*clip.duration);carry?.(t,d,p)}
 }
 if(animateFace){const f=obj.pose;obj.pose=(t,d,p)=>{f(t,d,p);animateFace(t)}}
 obj.pose(0)
 outfit(obj,bones,prop==='chopsticks'?null:prop,mode)
 if(obj.readingAccessory)obj.pose(0)
 return obj
}
