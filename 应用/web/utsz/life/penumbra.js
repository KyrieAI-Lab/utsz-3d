import {keepCoverage} from './motion.js'
import * as T from 'three'
const masks=`
 float part(vec2 a,vec2 b,float r,float s){
  vec2 line=b-a;
  float f=clamp(dot(point-a,line)/max(.0001,dot(line,line)),0.,1.);
  return length(point-a-line*f)-mix(r,s,f);
 }
 vec2 joint(int k){return texelFetch(bones,ivec2(k,character),0).xy;}
 float limb(int k,float r,float s,float t){
  return min(part(joint(k),joint(k+1),r,s),part(joint(k+1),joint(k+2),s,t));
 }`
export function penumbra(group){
 const n=120,js=18,pixels=new Float32Array(n*js*4),tex=new T.DataTexture(pixels,js,n,T.RGBAFormat,T.FloatType)
 const geo=new T.PlaneGeometry(5.7,5.7).rotateX(-Math.PI/2)
 geo.setAttribute('offset',new T.InstancedBufferAttribute(new Float32Array(3*n),3))
 const travel=new T.Vector2()
 const mat=new T.ShaderMaterial({
  uniforms:{bones:{value:tex},travel:{value:travel}},
  ...keepCoverage,transparent:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,depthWrite:false,
  vertexShader:`
   attribute vec3 offset; uniform vec2 travel;
   varying vec2 point;flat varying int character;flat varying float fade;
   void main(){
    character=gl_InstanceID;point=position.xz+travel;fade=offset.z;
    vec4 p=instanceMatrix*vec4(point.x,.023+dot(offset.xy,point),point.y,1.);
    gl_Position=projectionMatrix*modelViewMatrix*p;
   }`,
  fragmentShader:`
   uniform highp sampler2D bones;
   varying vec2 point;flat varying int character;flat varying float fade;
   `+masks+`
   void main(){
    float d=part(joint(0),joint(1),.164,.193);
    d=min(d,part(joint(1),joint(2),.078,.113));
    d=min(d,limb(3,.079,.064,.046));
    d=min(d,limb(6,.079,.064,.046));
    d=min(d,limb(9,.069,.048,.034));
    d=min(d,limb(12,.069,.048,.034));
    d=min(d,part(joint(5),joint(15),.063,.054));
    d=min(d,part(joint(8),joint(16),.063,.054));
    float a=1.-smoothstep(-.039,.043,d);
    gl_FragColor=vec4(.05,.083,.13,.384*fade*a);
   }`
 })
 let plane=new T.InstancedMesh(geo,mat,n),m=new T.Matrix4(),v=new T.Vector3()
 plane.count=0;plane.frustumCulled=false;plane.name='步态投影';group.add(plane)
 const ids=[0,1,2,3,4,5,8,9,10,6,7,7,11,12,12,5,10]
 return {reset(){plane.count=0},draw(obj,dist,angle,grade,golden=false){
  if(plane.count===n||dist>56||!obj.skeleton&&!obj.projectionBones)return
  const k=plane.count++,p=obj.position,dx=Math.sin(angle)*grade,dz=Math.cos(angle)*grade
  m.makeTranslation(p.x,p.y,p.z)
  plane.setMatrixAt(k,m);geo.attributes.offset.setXYZ(k,dx,dz,Math.min(1,(56-dist)*.089))
  obj.updateMatrixWorld(true)
  const sun=golden?.355:1,shadowX=golden?.58:-.58,shadowZ=golden?-.49:-.716
  travel.set(shadowX/sun*.87,shadowZ/sun*.87)
  for(let i=0;i<ids.length;i++){
   const b=obj.projectionBones?obj.projectionBones[i]:obj.skeleton.bones[ids[i]]
   if(obj.projectionBones)v.set(0,i===2?11:0,0)
   else v.set(0,i===1?.311:i===2?.167:i===11||i===14?-.318:i>14?-.055:0,i>14?.132:0)
   v.applyMatrix4(b.matrixWorld).sub(p)
   let h=(v.y-v.x*dx-v.z*dz)/(sun+shadowX*dx+shadowZ*dz),index=(js*k+i)*4
   pixels[index]=v.x+h*shadowX;pixels[index+1]=v.z+h*shadowZ
  }
 },flush(){
  geo.attributes.offset.needsUpdate=true;plane.instanceMatrix.needsUpdate=true;tex.needsUpdate=true
 }}
}
