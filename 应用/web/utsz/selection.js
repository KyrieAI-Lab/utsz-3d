import * as T from 'three'
const length=48*3,group=32
const tmp=new T.Box3(),near=new T.Vector3(),far=new T.Vector3()
const id=new T.Matrix4()
function bounds(index,p){
 const a=new Float32Array(Math.ceil(index.length/length)*6)
 const b=new Float32Array(Math.ceil(a.length/group/6)*6)
 for(let i=0,u=0;i<index.length;i+=length,u+=6){
  const end=Math.min(index.length,i+length)
  let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
  for(let k=i;k<end;k++){
   const j=index[k]*3
   x=Math.min(x,p[j]);X=Math.max(X,p[j])
   y=Math.min(y,p[j+1]);Y=Math.max(Y,p[j+1])
   z=Math.min(z,p[j+2]);Z=Math.max(Z,p[j+2])
  }
  a[u]=x;a[u+1]=y;a[u+2]=z;a[u+3]=X;a[u+4]=Y;a[u+5]=Z
  const d=Math.floor(u/(group*6))*6
  for(let j=0;j<6;j++){
   b[d+j]=u%(group*6)===0?a[u+j]:j<3?Math.min(b[d+j],a[u+j]):Math.max(b[d+j],a[u+j])
  }
 }
 return {a,b}
}
const call=T.Mesh.prototype.raycast
export function installPick(mesh){
 const g=mesh.userData.unsliced
 if(!g.boundingBox)g.computeBoundingBox()
 const accel=g.index.count>2*length?bounds(g.index.array,g.attributes.position.array):null
 mesh.raycast=function(ray,hits){
  const rendered=this.geometry
  const draw=g.drawRange,start=draw.start,steps=draw.count
  try{
   this.geometry=g
   if(!accel||!id.equals(mesh.matrixWorld)||start!==0||steps<g.index.count||Array.isArray(this.material))
     return call.call(this,ray,hits)
   const {a,b}=accel,r=ray.ray,clipped=Number.isFinite(ray.far)
   r.at(ray.near,near)
   if(clipped)r.at(ray.far,far)
   function reaches(q,i){
    tmp.min.fromArray(q,i);tmp.max.fromArray(q,i+3);tmp.expandByScalar(.0002)
    if(clipped && (Math.max(near.x,far.x)<tmp.min.x||Math.min(near.x,far.x)>tmp.max.x||
         Math.max(near.y,far.y)<tmp.min.y||Math.min(near.y,far.y)>tmp.max.y||
         Math.max(near.z,far.z)<tmp.min.z||Math.min(near.z,far.z)>tmp.max.z))return false
    return r.intersectsBox(tmp)
   }
   if(!r.intersectsBox(g.boundingBox))return
   let first=-1,last=0
   const flush=()=>{
    draw.start=first;draw.count=last-first
    call.call(this,ray,hits);first=-1
   }
   for(let j=0;j<b.length;j+=6){
    if(!reaches(b,j))continue
    const stop=Math.min(a.length,(j+6)*group)
    for(let u=j*group;u<stop;u+=6)if(reaches(a,u)){
     const offset=u*(length/6)
     if(first>=0&&offset>last)flush()
     if(first<0)first=offset
     last=Math.min(g.index.count,offset+length)
    }
   }
   if(first>=0)flush()
  }finally{this.geometry=rendered;draw.start=start;draw.count=steps}
 }
}
