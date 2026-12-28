import * as T from 'three'
const N=212, rows=new Float32Array(16*(N+1))
const field=new T.DataTexture(rows,4,N+1,T.RGBAFormat,T.FloatType)
field.magFilter=field.minFilter=T.NearestFilter
field.generateMipmaps=false;field.needsUpdate=true
export const carMotion={value:field}
const frames=Array.from({length:N+1},()=>new T.Matrix4())
const table=new WeakMap(),tmp=new T.Matrix4(),matrix=new T.Matrix4()
let seq=0,n=0,enabled=false,local=false,expanded=false
const frame=new T.Matrix4(),insideFrame=new T.Matrix4(),oldClip=new T.Matrix4(),toStreet=new T.Matrix4()
export function trafficFrame(exterior,room,eye){
 enabled=exterior||!!room
 local=!exterior&&!!room
 if(local){
   frame.multiplyMatrices(eye.matrixWorld,room.matrixWorldInverse)
   insideFrame.copy(frame).invert()
 }
 seq++;n=0
}
export function trafficKey(vehicle,pose,distance,detail){
 if(!enabled||(expanded?n>=N:distance>300||n>=56))return .967
 let old=table.get(vehicle)
 if(!old){old={matrix:new T.Matrix4()};table.set(vehicle,old)}
 const x=pose.elements,y=old.matrix.elements
 const continuous=old.seq===seq-1&&old.detail===detail&&(x[12]-y[12])**2+(x[13]-y[13])**2+(x[14]-y[14])**2<18*18
 old.seq=seq;old.detail=detail
 if(continuous&&n===56)n=72
 if(continuous)frames[++n].multiplyMatrices(old.matrix,tmp.copy(pose).invert())
 old.matrix.copy(pose)
 return continuous?n/255:.967
}
const onFoot=new Int32Array(16)
export function studentStep(who,pose,detail){
 if(!enabled||who.j<0||who.j>=16)return
 let old=table.get(who)
 if(!old){old={matrix:new T.Matrix4()};table.set(who,old)}
 if(old.seq===seq-1&&old.detail===detail){
   const m=old.matrix.elements,y=pose.elements
   if((m[12]-y[12])**2+(m[13]-y[13])**2+(m[14]-y[14])**2<4){
     frames[57+who.j].multiplyMatrices(old.matrix,tmp.copy(pose).invert())
     onFoot[who.j]=seq
   }
 }
 old.seq=seq;old.detail=detail;old.matrix.copy(pose)
}
export function trafficHistory(previous,inverse,valid){
 if(local){
   previous=oldClip.multiplyMatrices(previous,insideFrame)
   inverse=toStreet.multiplyMatrices(frame,inverse)
 }
 rows.fill(0)
 if(valid)for(let i=1;i<=n;i++){
  if(i===57)i=73
  matrix.multiplyMatrices(previous,frames[i]).multiply(inverse)
  matrix.toArray(rows,i*16)
 }
 if(valid&&enabled)for(let i=0;i<16;i++)if(onFoot[i]===seq){
   matrix.multiplyMatrices(previous,frames[57+i]).multiply(inverse)
   matrix.toArray(rows,(57+i)*16)
 }
 field.needsUpdate=true
}
const trackUniforms=Array.from({length:16},()=>({value:.971}))
const anonymous={value:.971}
export function walkingTracks(identify){
 expanded=identify
 for(let j=0;j<trackUniforms.length;j++)trackUniforms[j].value=identify?(57+j)/255:.971
}
export function walkerTag(j){return trackUniforms[j]||anonymous}
export const keepCoverage=Object.freeze({
 blending:T.CustomBlending,blendEquation:T.AddEquation,
 blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
 blendEquationAlpha:T.AddEquation,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor
})
