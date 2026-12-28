import {once} from './residence.js'
import * as T from 'three'
import {shoots} from './sprigs.js'
const V=T.Vector3,X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1),tau=2*Math.PI
const {sin,cos,abs,hypot,floor,min,max,sqrt}=Math
function branchSystem(model,w,s){
 const g=new T.InstancedBufferGeometry()
 const block=13,vert=new Float32Array((model.limbs*18+model.sprays*6)*block)
 const idx=new Uint16Array(model.limbs*48+model.sprays*12)
 let i=0,j=0,lo=Infinity,hi=-Infinity,radial2=0
 function put(x,y,z,nx,ny,nz,u,v,part,gain,rgb){
  lo=min(lo,y);hi=max(hi,y);radial2=max(radial2,x*x+z*z)
  vert[i++]=x;vert[i++]=y;vert[i++]=z;vert[i++]=nx;vert[i++]=ny;vert[i++]=nz
  vert[i++]=u;vert[i++]=v;vert[i++]=part;vert[i++]=gain
  vert[i++]=rgb[0]/255;vert[i++]=rgb[1]/255;vert[i++]=rgb[2]/255
 }
 const a=new V(),d=new V(),up=new V(),right=new V(),axis=new V(),r=new V(),q=new V()
 for(let l=0;l<w.length;l+=8){
  a.fromArray(w,l);d.fromArray(w,l+3)
  axis.subVectors(d,a).normalize()
  right.crossVectors(axis,abs(axis.y)>.84?X:Y).normalize()
  up.crossVectors(axis,right)
  const n=w[l+6]>.012?8:w[l+6]>.004?5:3
  const start=i/block
  for(let h=0;h<=n;h++){
   const alpha=tau*h/n
   r.copy(right).multiplyScalar(cos(alpha)).addScaledVector(up,sin(alpha))
   const gain=.854+.157*(.5+.5*cos(51.1*l+h*.74))
   q.copy(a).addScaledVector(r,w[l+6]);put(q.x,q.y,q.z,r.x,r.y,r.z,h/n,a.y,-1,gain,model.bark)
   q.copy(d).addScaledVector(r,w[l+7]);put(q.x,q.y,q.z,r.x,r.y,r.z,h/n,d.y,-1,gain,model.bark)
   if(h===0)continue
   const offset=start+2*h-2
   idx[j++]=offset;idx[j++]=offset+2;idx[j++]=offset+3;idx[j++]=offset+3;idx[j++]=offset+1;idx[j++]=offset
  }
 }
 for(let l=0;l<s.length;l+=11){
  a.fromArray(s,l);d.fromArray(s,l+3)
  const part=s[l+10],gain=s[l+8],size=s[l+6],turn=s[l+7],bend=s[l+9]*size
  axis.subVectors(d,a).normalize()
  right.crossVectors(axis,abs(axis.y)>.838?X:Y).normalize()
  right.applyAxisAngle(axis,turn)
  up.crossVectors(right,axis)
  const start=i/block
  for(let h=0;h<=2;h++){
   const k=h*.5
   r.lerpVectors(a,d,k).addScaledVector(up,h===1?bend:0)
   for(let side=-1;side<=1;side+=2){
    q.copy(r).addScaledVector(right,size*.5*side)
    const normal=Z.copy(up).multiplyScalar(up.y<0?-.61:.61)
    normal.x+=q.x*.7+right.x*side*.22
    normal.y+=.75+k*.22
    normal.z+=q.z*.7+right.z*side*.22
    normal.normalize()
    put(q.x,q.y,q.z,normal.x,normal.y,normal.z,side*.5+.5,k,part,gain*(.865+.167*k),model.tone)
   }
   if(h===0)continue
   const offset=start+2*h-2
   idx[j++]=offset;idx[j++]=offset+2;idx[j++]=offset+3;idx[j++]=offset+3;idx[j++]=offset+1;idx[j++]=offset
  }
 }
 const buf=new T.InterleavedBuffer(vert.slice(0,i),block)
 const set=(name,size,off)=>g.setAttribute(name,new T.InterleavedBufferAttribute(buf,size,off))
 set('position',3,0);set('normal',3,3);set('uv',2,6);set('plant',2,8);set('tone',3,10)
 g.setIndex(new T.BufferAttribute(idx.slice(0,j),1))
 g.userData.hull={lo,hi,radial:sqrt(radial2)}
 return g
}
const vert=`
attribute vec4 tree;
attribute vec4 layout0;
attribute vec2 plant;
attribute vec3 tone;
varying vec3 vP,vN;
varying vec3 vTex;
varying vec3 pigment;
varying vec2 state;
void main(){
  vec3 root=(modelMatrix*vec4(tree.xyz,1.)).xyz;
  float d=length(root+vec3(0.,tree.w*.5,0.)-cameraPosition);
  #ifndef DEPTH_PASS
  if(d>=95.){gl_Position=vec4(3.,2.,-.1,1.);return;}
  #endif
  state=vec2(d,position.y);
  vTex=vec3(uv,plant.x);
  float hue=layout0.w;
  mat2 rot=mat2(layout0.x,layout0.y,-layout0.y,layout0.x);
  vec3 p=position;
  p.xz=rot*p.xz*layout0.z;
  vec2 drift=wind*.00154;
  float phase=moment*1.41+hue*88.;
  p.xz+=drift*pow(max(0.,p.y),2.)*sin(phase+1.3*p.y);
  if(plant.x>=0.){
    p.xz+=drift*.49*uv.y*sin(phase*2.37+plant.y*26.+p.x*4.);
  }
  p=tree.xyz+p*tree.w;
  vP=(modelMatrix*vec4(p,1.)).xyz;
  vN=vec3(0.,normal.y,0.);
  vN.xz=rot*normal.xz;
  pigment=tone*plant.y*mix(vec3(.861,.851,.913),vec3(1.139,1.064,.993),hue);

  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const treeFrag=`
precision highp sampler2DArray;
uniform sampler2DArray twigs;
uniform sampler2D barkColor,barkNormal;
varying vec3 vP,vN;
varying vec3 vTex;
varying vec3 pigment;
varying vec2 state;
void main(){
 float d=state.x;
 float a=1.-smoothstep(64.,92.,d);
 if(a<.048)discard;
 bool shoot=vTex.z>=0.;
 vec3 c=pigment,n=normalize(vN);
 if(shoot){
  vec4 leaf=texture(twigs,vTex);
  a*=smoothstep(.109,.782,leaf.a)*(.329+.671*smoothstep(9.,24.,length(vP-cameraPosition)));
  if(a<.043)discard;
  c*=clamp(leaf.rgb*1.552,.39,1.42)*vec3(.929,1.,.975);
 }else{
  vec2 uv=vec2(vTex.x*1.24,vTex.y*4.);
  n=normalize(n+vec3(texture2D(barkNormal,uv).xy-.5,0.)*.57);
  c*=.47+texture2D(barkColor,uv).rgb*1.79;
 }
 float bright=.313+.536*smoothstep(.21,.932,state.y)+max(0.,dot(n,sunDirection()))*.31;
 vec3 back=normalize(vP-cameraPosition);
 float rim=pow(max(.0,dot(back,sunDirection())),6.);
 c*=bright;
 if(shoot)c+=c*vec3(.66,.46,.112)*rim;
 gl_FragColor=vec4(haze(c,d),a);
}`
export const highVS=`
attribute vec4 firm;
attribute vec2 bevel;
uniform float focalPixels;
attribute vec4 root,layoutP;
attribute vec2 leafID;
varying vec3 s,t,u;
flat varying vec4 look;
varying vec2 cover;
void main(){
 float h=root.w;
 vec3 center=root.xyz+vec3(0.,.5*h,0.);
 vec3 eye=cameraPosition-center;
 float d=length(eye);
 if(d<50.||leafID.x<0.){gl_Position=vec4(2.,4.,-1.,1.);return;}

 float c=leafID.y,tw=c*6.2831853;
 vec3 U=dot(eye.xz,eye.xz)<.0001?vec3(1.,0.,0.):normalize(vec3(eye.z,0.,-eye.x));
 vec3 F=vec3(-U.z,0.,U.x);
 float a=smoothstep(.33,.867,eye.y/d);
 vec3 V=normalize(mix(vec3(0.,1.,0.),-F,a));
 float scale=.881+fract(c*41.)*.257;
 vec2 tilt=wind*.001*sin(moment*1.41+fract(c*63.)*88.+1.3);
 vec3 axisU=1.54*h*U*scale;
 vec3 axisV=h*(1.54*V*mix(1.,scale,a)+vec3(tilt.x,0.,tilt.y));
 vec3 midEye=eye-vec3(tilt.x,0.,tilt.y)*(.5*h);
 vec3 face=cross(axisU,axisV);
 float diameter=length(midEye)+1.31*h;
 float invF=1./max(1.,focalPixels);
 float jacobian=diameter*diameter*max(length(axisU),length(axisV))/max(abs(dot(face,midEye)),.0001);
 float bleed=max(1.3/192.,3.14*jacobian*invF);
 float r=firm.w+1.42*bleed;
 float wing=firm.x+bleed,lo=firm.y-bleed,hi=firm.z+bleed;
 if(a>0.){
   wing=a==1.?r:max(wing,r);
   lo=a==1.?-r:min(lo,-r);
   hi=a==1.? r:max(hi, r);
 }
 wing=min(wing,.5);lo=max(-.5,lo);hi=min(.5,hi);
 vec2 corner=vec2((2.*position.x-1.)*wing,mix(lo,hi,position.y));
 float upper=position.y;
 float diag=mix(bevel.x,bevel.y,upper)+2.*bleed;
 if(a>0.)diag=a==1.?r*1.414214:max(diag,r*1.414214);
 float cut=min(min(.49*(hi-lo),wing*.99),max(0.,wing+(upper>.5?hi:-lo)-diag));
 vec2 inward=1.-2.*position.xy;
 corner+=inward*vec2(position.z,1.-position.z)*cut;
 vec2 actual=corner+.5;
 vec3 p=center+1.54*h*(U*corner.x*scale+V*corner.y*mix(1.,scale,a));
 p.xz+=tilt*h*actual.y;
 float sector=(atan(U.z,U.x)-tw)*.954929657;
 float az=floor(sector);
 float id=leafID.x*4.;
 float x=actual.x,y=actual.y;
 s=vec3(mod(az,6.)>=3.?1.-x:x,y,id+mod(az,3.));
 t=vec3(mod(az+1.,6.)>=3.?1.-x:x,y,id+mod(az+1.,3.));
 vec2 local=U.xz*corner.x-F.xz*corner.y,side=vec2(cos(tw),sin(tw));
 u=vec3(.5+dot(local,side),.5+dot(local,vec2(side.y,-side.x)),id+3.);
 look=vec4(smoothstep(.12,.88,fract(sector)),a,fract(c*63.),d);
 vec2 dir=mix(vec2(dot(sunDirection(),U),.41),vec2(dot(sunDirection(),U),-dot(sunDirection(),F)),a);
 cover=vec2(dot(dir,corner)*.73+.12*noiseAt(root.xz),layoutP.z);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
export const highFS=`
precision highp sampler2DArray;
uniform sampler2DArray foliage;
varying vec3 s,t,u;
flat varying vec4 look;
varying vec2 cover;
void main(){
 vec2 sx=dFdx(s.xy),sy=dFdy(s.xy),tx=dFdx(t.xy),ty=dFdy(t.xy),ux=dFdx(u.xy),uy=dFdy(u.xy);
 vec4 leaf=vec4(0.);
 if(look.y<1.){
   if(look.x<1.)leaf=textureGrad(foliage,s,sx,sy);
   if(look.x>0.)leaf=mix(leaf,textureGrad(foliage,t,tx,ty),look.x);
 }
 if(look.y>0.)leaf=mix(leaf,textureGrad(foliage,u,ux,uy),look.y);
 float d=look.w;
 float a=smoothstep(.033,.636,leaf.a)*smoothstep(50.,68.,d);
 if(a<.044)discard;
 float y=mix(s.y,u.y,look.y);
 float l=.49+.378*smoothstep(.3,.84,y)+look.y*.064;
 vec3 c=leaf.rgb*mix(vec3(.828,.857,.962),vec3(1.116,1.06,.943),look.z);
 float grey=dot(c,vec3(.277,.62,.103));
 c=mix(c,vec3(grey),.151);
 c*=max(.37,l+cover.x)*cover.y;
 gl_FragColor=vec4(haze(c,d),a);
}`
async function tile(name){
 const f=await fetch('./garden/'+name+'.bin')
 const raw=await f.arrayBuffer(),[m,count]=new Uint32Array(raw,0,2)
 const decompressed=await inflate(raw.slice(8))
 if(m*m*4*count!==decompressed.byteLength)throw Error('冠层图集不完整')
 const tex=new T.DataArrayTexture(new Uint8Array(decompressed),m,m,count)
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return once(tex)
}
const inflate=b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()
const deciduous=[0,1,2,3,4,5,6,7,16,17,18,19,36,37,38,39,40,41,42,43,48,49,50,51,52,53,54,55]
export function treeId(x,y,z,h,k,spin){
 let v=(spin*.1591549431+1)%1
 let n=(v*6551)%1
 if(k>=12||h<3.8)return -1
 if(y<31&&v<.251)return -1
 let i=(Math.abs(Math.sin(x*.00437+z*.0036)+.522*Math.sin(z*.045-x*.061))*.32+n*.79)%1
 if(y<22.3&&k===5)return 28+Math.floor(n*4)
 if(k===11&&n<.037)return 56+Math.floor(4*i)
 return deciduous[Math.floor(i*deciduous.length)]
}
export async function forest(group,shader,settings){
 const [sprouts,foliage,raw]=await Promise.all([tile('sprouts'),tile('silhouettes'),fetch('./garden/branching.bin').then(q=>q.arrayBuffer()).then(inflate)])
 settings.twigs={value:sprouts};settings.foliage={value:foliage}
 const leaflets=shoots(group,shader)
 const layer=new Map(),mat=shader(vert,treeFrag,{alphaToCoverage:true})
 const n=new Uint32Array(raw,0,1)[0]
 const defs=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n)))
 let offset=4+n
 const take=count=>{const v=new Float32Array(raw,offset,count);offset+=count*4;return v}
 for(let i=0;i<defs.models.length;i++){
  const m=defs.models[i],w=take(m.limbs*8),s=take(m.sprays*11)
  if(!deciduous.includes(i)&&!(i>=28&&i<32)&&i<56)continue
  const g=branchSystem(m,w,s)
  const attr=new T.InstancedInterleavedBuffer(new Float32Array(8*256),8).setUsage(T.DynamicDrawUsage)
  g.setAttribute('tree',new T.InterleavedBufferAttribute(attr,4,0))
  g.setAttribute('layout0',new T.InterleavedBufferAttribute(attr,4,4));g.instanceCount=0
  let obj=new T.Mesh(g,mat);obj.name='枝叶 · '+m.name+' '+m.variant;obj.frustumCulled=false;obj.visible=false;obj.raycast=()=>{}
  group.add(obj);layer.set(i,{g,attr,obj,m,s})
 }
 const prune=!new URLSearchParams(location.search).has('allTwig')
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere()
 let count=0,viewer
 function begin(cam){
   cam.updateMatrixWorld()
   viewer=cam.position;leaflets.begin(cam)
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
   count=0
   for(let {g}of layer.values()){g.instanceCount=0;g.userData.seen=0}
 }
 function add(i,x,y,z,h,v){
   sphere.center.set(x,y+h*.51,z);sphere.radius=h*.85+4.5
   if(!frustum.intersectsSphere(sphere))return
   let {g,attr,m,s}=layer.get(i)
   if(viewer.distanceTo(sphere.center)<28+h*.81)leaflets.add(x,y,z,h,v,m,s)
   if(g.userData.seen++>=256)return
   if(prune&&((viewer.x-x)**2+(viewer.y-y-h*.5)**2+(viewer.z-z)**2>=89**2))return
   const offset=g.instanceCount++*8
   attr.array.set([x,y,z,h,cos(tau*v),sin(tau*v),.881+(v*41%1)*.257,(v*63)%1],offset)
   count++
 }
 function end(){
  leaflets.end()
  for(let {g,attr,obj}of layer.values()){
    obj.visible=g.instanceCount>0
    if(obj.visible){attr.clearUpdateRanges();attr.addUpdateRange(0,g.instanceCount*8);attr.needsUpdate=true}
  }
 }
 return {begin,add,end,get count(){return count}}
}
