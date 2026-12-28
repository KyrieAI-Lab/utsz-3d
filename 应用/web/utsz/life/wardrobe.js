import * as T from 'three'
import {mergeGeometries} from './BufferGeometryUtils.js'
const props=new Map(),material=new T.MeshStandardMaterial({vertexColors:true,roughness:.72})
const at=(x,y,z)=>new T.Vector3(x,y,z)
function build(kind){
 if(props.has(kind))return props.get(kind)
 const parts=[]
 function piece(geo,c,x,y,z,rx=0,rz=0){
  geo.rotateX(rx);geo.rotateZ(rz);geo.translate(x,y,z)
  const rgb=new T.Color(c),v=new Float32Array(geo.attributes.position.count*3)
  for(let i=0;i<v.length;i+=3)rgb.toArray(v,i)
  geo.setAttribute('color',new T.BufferAttribute(v,3))
  parts.push(geo)
 }
 const box=(c,x,y,z,w,h,d,rx,rz)=>piece(new T.BoxGeometry(w,h,d),c,x,y,z,rx,rz)
 const oval=(c,x,y,z,w,h,d,rx,rz)=>piece(new T.SphereGeometry(1,16,10).scale(w,h,d),c,x,y,z,rx,rz)
 const tin=(c,x,y,z,r,h)=>piece(new T.CylinderGeometry(r*.99,r,h,20),c,x,y,z)
 if(kind==='book'||kind==='journal'){
  const cover=kind==='book'?0x246564:0x9e513f
  for(let s of [-1,1]){
   box(cover,.074*s,-.012,0,.153,.005,.216,0,s*.13)
   box(0xfff7e3,.074*s,0,0,.145,.019,.203,0,s*.13)
   box(0x825844,.044*s,.009,-.067,.061,.002,.007,0,s*.13)
   for(let i=0;i<11;i++)box(0x827a6e,.074*s,.0105,-.051+.012*i,.112-.013*(i%4===0),.0015,.0018,0,s*.13)
  }
  box(cover,0,-.021,0,.012,.014,.216)
  box(0xa63623,.022,.011,.098,.01,.001,.07)
 }else if(kind==='tray'){
  box(0x72543c,0,0,0,.39,.019,.264)
  tin(0xe6ebe3,-.068,.022,.012,.096,.024)
  tin(0xf2f0dd,.096,.047,-.024,.059,.074)
  oval(0xe6d6b4,.096,.084,-.024,.054,.016,.055)
  for(let i=0;i<9;i++)oval([0x5c882c,0xc38041,0xb8552c][i%3],-.07+.041*Math.sin(i*5),.046,.016+.044*Math.cos(i*4),.023,.014,.023)
  for(let i of [-1,1])box(0xc6ab7e,.161+.006*i,.014,.001,.005,.006,.217)
 }else if(kind==='headphones'){
  for(let s of [-1,1]){
   oval(0x30323a,.105*s,-.037,.009,.028,.056,.043)
   oval(0xd0cec4,.122*s,-.037,.009,.014,.045,.035)
   box(0x33353e,.117*s,.016,.014,.008,.088,.022)
  }
  piece(new T.TorusGeometry(.115,.009,7,27,Math.PI),0x26292f,0,.026,.013)
 }else if(kind.includes('cap')||kind==='helmet'){
  const helmet=kind==='helmet',color=helmet?0xe2e6e7:kind==='cap'?0x243751:0xeae3d5
  oval(color,0,.071,0,.118,.089,.145)
  if(!helmet)oval(color,0,.04,.12,.104,.012,.086,-.078)
  if(helmet){
   for(let n=-2;n<3;n++)oval(0x182127,n*.033,.154-.004*n*n,-.006,.008,.012,.064)
  }else{
   oval(0xe1b872,0,.084,.137,.014,.012,.003)
   oval(color,0,.157,0,.01,.006,.01)
  }
 }else if(kind==='folder'){
  box(0x2e434f,0,0,0,.043,.314,.231)
  box(0xf5edcd,0,0,0,.038,.302,.233)
  box(0x1d313b,0,0,.114,.044,.314,.012)
  box(0xcca570,.022,.055,.043,.002,.071,.089)
 }else if(kind==='carry'){
  box(0x483932,0,-.2,0,.086,.278,.374)
  box(0x614334,0,-.126,0,.096,.136,.378)
  for(let z of [-.114,.114])box(0xb08956,.045,-.198,z,.009,.017,.028)
  for(let x of [-.016,.016]){
   box(0x30241c,x,0,0,.012,.015,.132)
   for(let z of [-1,1])box(0x342625,x,-.034,z*.062,.013,.072,.012)
  }
 }else{
  tin(0x7896a8,0,-.057,0,.036,.193)
  tin(0xb3c7ca,0,.042,0,.029,.018)
  tin(0x242831,0,.056,0,.025,.014)
 }
 const geo=mergeGeometries(parts)
 props.set(kind,geo);return geo
}
export function outfit(obj,bones,kind,mode){
 if(!kind)return
 obj.updateMatrixWorld(true)
 const prop=new T.Mesh(build(kind),material)
 prop.name=kind
 if(['book','journal','tray'].includes(kind)){
  obj.add(prop)
  obj.readingAccessory=prop
  return
 }
 const head=kind.includes('cap')||kind==='helmet'||kind==='headphones',bone=head?bones.Head:bones.LeftHand
 if(head){
  const a=bones.Head.getWorldPosition(at(0,0,0)),b=bones.head_end.getWorldPosition(at(0,0,0))
  prop.position.lerpVectors(a,b,kind==='helmet'?.548:kind.includes('cap')?.584:.485)
  prop.position.z+=.018
  prop.scale.setScalar(Math.min(1.15,Math.max(.88,b.distanceTo(a)/.218)))
 }else{
  prop.position.copy(bone.getWorldPosition(at(0,0,0)))
  prop.position.y-=.064;prop.position.z+=.015
  if(kind==='folder')prop.position.x+=.015
  if(kind==='bottle'){prop.position.x-=.027;prop.position.z+=.04}
 }
 bone.attach(prop)
}
