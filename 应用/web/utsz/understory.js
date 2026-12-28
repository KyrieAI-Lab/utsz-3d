import {keepCoverage} from './life/motion.js'

import * as T from 'three'
import {u as treeTone} from './view/lighting.js'
const src=name=>new URL('./garden/'+name,import.meta.url).href
const v=(...q)=>new T.Vector3(...q)
const tau=Math.PI*2
function random(n){
 let x=(n^1927443)>>>0
 return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}
}
const vertex=`
 uniform float t;
 attribute vec4 root, direction, stem;
 attribute vec2 slope;
 varying vec2 localUV;
 varying float distanceToEye,mode,botany,coverage;
 varying vec3 tint,place;
 void main(){
  float seed=direction.w;
  float c=direction.x,s=direction.y;
  float family=direction.z;
  mode=stem.w;
  botany=family;
  float w=family==2.?.83:1.;
  float h=root.w;
  vec2 p=position.xz*vec2(1.07,.94)*w;
  float theta=(seed-.5)*(family==2.?1.37:.49);
  p=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*p;
  p.y*=.94+.072*sin(seed*193.);
  float profile=sin(seed*54.+position.x*4.37+position.z*13.5)*.048;
  float y=position.y*(1.+profile);
  float range=length(cameraPosition-root.xyz);
  coverage=1.-(mode<.5?smoothstep(387.,394.,range):mode<.88?smoothstep(19.,22.5,range):smoothstep(51.,56.5,range));
  if(coverage<.0001){gl_Position=vec4(3.,3.,3.,1.);return;}
  float nearWeight=1.-smoothstep(29.,48.,range);
  if(mode>1.5&&mode<3.5||mode>4.5){
   if(family<2.5||stem.x>1.65&&family<3.5){
    gl_Position=vec4(3.,3.,3.,1.);
    return;
   }
   y-=(1.-nearWeight)*.35;
  }
  if(mode>.5){
    y-=(1.-nearWeight)*.16;
    p.x+=.014*sin(t*1.83+root.x*.97+root.z*.48+position.z)*(y*y);
  }
  if(mode>.5&&mode<.88)p*=1.-.52*smoothstep(9.,17.,range);
  if(mode>3.5&&mode<4.5)y*=.61+.39*seed;
  float fade=1.-smoothstep(256.,387.,range);
  y*=fade;
  place=root.xyz+vec3(p.x*c-p.y*s,h*y+dot(p,slope)-.042,p.x*s+p.y*c);
  vec3 col=vec3(.238,.374,.184);
  if(family==1.)col=vec3(.438,.533,.221);
  if(family==2.)col=vec3(.27,.428,.333);
  if(family==3.)col=vec3(.228,.33,.145);
  if(family==4.)col=vec3(.276,.39,.187);
  if(family==5.)col=vec3(.323,.42,.227);
  localUV=uv;
  if(mode<.5){
   col*=.88+.11*stem.x;
  }else if(mode<1.5){
   col*=.94+.19*stem.x;
  }else if(mode>4.5){
   col=vec3(.339,.408,.164);
  }else if(mode>3.5){
   col=mix(vec3(.285,.43,.246),vec3(.531,.586,.226),stem.z);
  }else{
   if(family==3.)col=mix(vec3(.74,.18,.113),vec3(.99,.49,.156),stem.y);
   else if(family==4.)col=mix(vec3(.61,.103,.265),vec3(.987,.54,.657),stem.y);
   else col=mix(vec3(.855,.847,.742),vec3(.978,.818,.382),stem.y);
   if(mode>2.5)col=vec3(1.,.774,.324);
   col*=.93+.1*stem.z;
  }
  vec4 eye=viewMatrix*vec4(place,1.);
  distanceToEye=-eye.z;
  tint=col*(.76+seed*.21)*(.41+.73*smoothstep(-.17,1.03,y));
  gl_Position=projectionMatrix*eye;
 }
`
const fragment=`
 uniform sampler2D blades,canopy;
 uniform bool smoothLeaves;
 uniform float dusk,humidity;uniform vec4 skyTime,surface,air;
 uniform vec3 haze;
 varying vec2 localUV;
 varying vec3 tint,place;
 varying float distanceToEye,mode,botany,coverage;
 float h(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.117,.183,.159));
  a+=dot(a,a.yzx+17.13);return fract((a.x+a.y)*a.z);
 }
 void main(){
  vec3 n=normalize(cross(dFdx(place),dFdy(place)));
  vec3 sun=normalize(mix(vec3(.58,1.,.716),vec3(-.58,.33,.49),dusk));
  vec3 col=tint;
  float alpha=coverage;
  float atten=dot(n,sun);
  if(mode>.5&&mode<1.5){
   vec4 sprig=texture2D(blades,localUV,-.34);
   float span=clamp(.52*fwidth(sprig.a),.023,.238);
   alpha*=smoothstep(.34-span,.34+span,sprig.a);
   col*=.47+sprig.rgb*1.41;
  }else if(mode<.5){
   vec2 st=place.xz+place.y*vec2(.47,-.62);
   vec2 warped=st+sin(st.yx*13.74)*.014;
   vec3 detail=textureGrad(blades,.006+fract(warped*2.73)*.988,dFdx(warped)*2.69724,dFdy(warped)*2.69724).rgb;
   float f=detail.g*1.64;
   float broad=h(floor(warped*8.));
   float fine=1.-smoothstep(12.,75.,distanceToEye);
   col*=1.+((f-.5)*.25+(broad-.5)*.097)*fine;
   if(botany>2.5&&broad>.79&&f>.48){
    vec3 accent=botany>4.5?vec3(.78,.706,.515):botany>3.5?vec3(.72,.192,.29):vec3(.83,.35,.126);
    col=mix(col,accent,.68*smoothstep(.48,.62,f)*smoothstep(18.,42.,distanceToEye));
   }
  }
  vec2 uv0=vec2((place.x+2061.)/6052.,(1741.-place.z)/3582.);
  vec3 shadow=texture2D(canopy,uv0).rgb;
  col*=.79+.34*max(.0,atten)+.09*abs(atten);
  col*=1.-shadow.r*.17-mix(shadow.g,shadow.b,dusk)*.19;
  col*=mix(vec3(1.),vec3(1.15,.94,.77),dusk);
  float f=distanceToEye*humidity;
  col*=mix(vec3(1.),vec3(.105,.153,.214),skyTime.x);
   col*=.956;
  if(alpha<(smoothLeaves?.001:.5))discard;
  gl_FragColor=vec4(mix(col+vec3(.009,.016,.022)*(1.-skyTime.x),haze,1.-exp(-f*f)),alpha);
 }
`
function botany(detail){
 const p=[],uv=[],stem=[],idx=[],rnd=random(detail?164:161)
 function pt(x,y,z,u,v,t,q=0,s=0,m=0){
  p.push(x,y,z);uv.push(u,v);stem.push(t,q,s,m)
 }
 if(detail===2){
  for(let i=0;i<225;i++){
   const a=i*2.39996+.26*rnd(),c=Math.cos(a),s=Math.sin(a)
   const h=rnd(),radius=.95-.425*Math.pow(h,4)
   const x=c*radius*.59,z=s*radius*.45
   const rise=.193+.082*rnd(),reach=.139+.063*rnd(),size=.115+.047*rnd()
   const b=p.length/3,lit=rnd(),tx=.5*(i%2),ty=.5*(i%4>1?0:1)
   for(let j=0;j<2;j++)for(let k=-1;k<=1;k++){
    const ext=reach*j-.029*k*k
    pt(x+c*ext+s*size*k,h*.926+j*rise-.039*k*k,z+s*ext-c*size*k,tx+(k+1)*.239+.01,ty+.483-j*.463,lit,.1,.1,.77)
   }
   idx.push(b,b+1,b+3,b+1,b+4,b+3,b+1,b+2,b+4,b+4,b+2,b+5)
  }
 }else if(!detail){
  const N=9
  for(const [j,[h,scale]] of [[-.41,.62],[.41,.986],[.8,.88],[.958,.53]].entries()){
   for(let i=0;i<N;i++){
    let a=tau*(i+(.06*j))/N
    let x=Math.cos(a),z=Math.sin(a),w=scale*(.91+.18*rnd())
    pt(.62*x*w,h+rnd()*.07,.478*z*w,0,0,rnd())
    const k=i+j*N,b=(i+1)%N+j*N
    if(j)idx.push(k,k-N,b,b,k-N,b-N)
   }
  }
  pt(0,.99,0,0,0,.9)
  for(let i=0;i<N;i++)idx.push(3*N+i,3*N+(i+1)%N,4*N)
 }else{
  for(let i=0;i<49;i++){
   const a=i*2.39996+(.5-rnd())*.43
   const c=Math.cos(a),s=Math.sin(a),tier=i%4
   const y=[.15,.42,.693,.842][tier],d=[.405,.46,.344,.123][tier]
   const x=d*c*1.15,z=d*s*.81
   const out=[.235,.198,.205,.273][tier]*(.84+.33*rnd())
   const rise=[.49,.46,.395,.345][tier]*(.84+.28*rnd())
   const thick=.142+rnd()*.116,tx=.5*(i%2),ty=.5*(tier>1?0:1)
   const b=p.length/3,lit=rnd()
   for(let j=0;j<2;j++)for(let k=-1;k<=1;k++){
    const reach=out*j-.027*k*k
    pt(x+c*reach+s*k*thick,y+rise*j-.061*k*k,z+s*reach-c*k*thick,tx+(k+1)*.239+.01,ty+.483-j*.463,lit,.1,.1,1)
   }
   idx.push(b,b+1,b+3,b+1,b+4,b+3,b+1,b+2,b+4,b+4,b+2,b+5)
  }
  for(let i=0;i<28;i++){
   const a=i*2.39996,c=Math.cos(a),s=Math.sin(a)
   const q=rnd(),r=.49*Math.sqrt(rnd()),x=c*r*1.13,z=s*r*.8
   const y=1.162-.123*r+.134*rnd(),f=.028+.044*rnd()
   const center=v(x,y,z),u=v(s,0,-c),side=v(.64*c,-.77,.64*s)
   const n=side.clone().cross(u),weight=rnd()*2
   let stalk=p.length/3
   for(let k=0;k<2;k++)for(let j=0;j<3;j++){
    const phi=tau*j/3
    pt(x*(k?1:.88)+.004*Math.cos(phi),k?y:y-.43,z*(k?1:.88)+.004*Math.sin(phi),0,0,weight,q,.55,5)
   }
   for(let j=0;j<3;j++){
    const a=stalk+j,b=stalk+(j+1)%3
    idx.push(a,b,a+3,a+3,b,b+3)
   }
   for(let j=0;j<5;j++){
    const b=p.length/3
    const off=(k,d,h,m)=>{const angle=(j+k)*tau/5+i
     let point=center.clone().addScaledVector(u,Math.sin(angle)*d*f).addScaledVector(side,Math.cos(angle)*d*f).addScaledVector(n,h*f)
     pt(...point.toArray(),0,0,weight,q,m,2)}
    off(0,0,0,.2);off(-.46,.68,.13,.6);off(-.1,1,.35,.69);off(.41,.77,.31,.85)
    idx.push(b,b+1,b+2,b,b+2,b+3)
   }
   const b=p.length/3
   for(let j=0;j<3;j++){
    const a=tau*j/3
    pt(...center.clone().addScaledVector(u,Math.sin(a)*f*.26).addScaledVector(side,Math.cos(a)*f*.26).addScaledVector(n,f*.11).toArray(),0,0,weight,q,1,3)
   }
   idx.push(b,b+1,b+2)
  }
  for(let j=0;j<4;j++){
   const edge=j%2?-1:1,x=(j<2?-.247:.277)+.15*(rnd()-.5)
   for(let i=0;i<11;i++){
    const b=p.length/3,a=i*2.3999,u=Math.cos(a),w=.012+.018*rnd()
    const length=.17+.115*rnd(),height=.35+.36*rnd(),sat=rnd()
    for(let t=0;t<5;t++){
     let k=t===4?1:t>=2?.43:0
     let side=t===4?0:(t===1||t===2?w:-w)
     pt(x+Math.sin(a)*k*length+side,-.112+height*k+.11*Math.sin(k*Math.PI),edge*(.39+k*(.11+u*.089)),0,0,1,.2,sat,4)
    }
    idx.push(b,b+1,b+2,b,b+2,b+3,b+3,b+2,b+4)
   }
  }
 }
 const g=new T.InstancedBufferGeometry()
 for(const [name,array,n] of [['position',p,3],['uv',uv,2],['stem',stem,4]])g.setAttribute(name,new T.Float32BufferAttribute(array,n))
 g.setIndex(idx)
 return g
}
export function understory(scene,height){
 const group=new T.Group()
 group.name='校园道路 · 分层花境'
 scene.add(group)
 const shots=[
  {name:'春华路 · 花径',eye:[-613,21.63,305.8],aim:[-613.6,21,278.7]},
  {name:'冬和路 · 林荫',eye:[158.2,30.3,604.6],aim:[173.4,31,623.6]},
  {name:'南科一路 · 花境',eye:[2017.5,35.12,-436.7],aim:[2022.0,33.21,-413.2]}
 ]
 const light=scene.children.find(n=>n.isDirectionalLight)
 const uniforms={skyTime:treeTone.clock,surface:treeTone.base,air:treeTone.daylight,t:{value:0},dusk:{value:0},haze:{value:new T.Color()},humidity:{value:.00032},blades:{value:null},canopy:{value:null}}
 uniforms.smoothLeaves={value:true}
 const field=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
   alphaToCoverage:true,blending:T.CustomBlending,blendEquation:T.AddEquation,
   blendSrc:T.OneFactor,blendDst:T.ZeroFactor,blendEquationAlpha:T.AddEquation,
   blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
 let graded=false
 const legacy=new URLSearchParams(location.search).has('binaryShrubs')
 function setSamples(count){
   graded=!count&&!legacy
   field.blendSrc=graded?T.SrcAlphaFactor:T.OneFactor
   field.blendDst=graded?T.OneMinusSrcAlphaFactor:T.ZeroFactor
   field.alphaToCoverage=!!count
   for(let {m} of layers)m.renderOrder=graded?.335:0
 }
 field.onBeforeRender=r=>{uniforms.smoothLeaves.value=graded||!!r.getRenderTarget()?.samples}
 const layers=[0,1,2,1].map((detail,j)=>{
  const g=botany(detail),limit=[13600,1240,294,1240][j]
   if(j===3){
     const src=g.index.array,stem=g.attributes.stem.array,solid=[]
     for(let t=0;t<src.length;t+=3){
       const k=stem[src[t]*4+3]
       if(!(k>1.5&&k<3.5||k>4.5))solid.push(src[t],src[t+1],src[t+2])
     }
     g.setIndex(solid)
   }
  const attr=new T.InstancedInterleavedBuffer(new Float32Array(limit*10),10).setUsage(T.DynamicDrawUsage)
  for(const [name,n,offset] of [['root',4,0],['direction',4,4],['slope',2,8]])g.setAttribute(name,new T.InterleavedBufferAttribute(attr,n,offset))
  g.instanceCount=0
  const m=new T.Mesh(g,field)
  m.raycast=()=>{};m.frustumCulled=false;m.name=['修剪灌丛及地被','春夏 · 簇生枝叶和花序','枝梢 · 微距','常绿 · 枝叶'][j];m.visible=false
  group.add(m)
  return {attr,m,g,limit}
 })
 const foot=new T.InstancedBufferGeometry()
 foot.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));foot.setIndex([0,1,2,0,2,3])
 for(const key of ['root','direction','slope'])foot.setAttribute(key,layers[0].g.getAttribute(key))
 const cast=new T.Mesh(foot,new T.ShaderMaterial({
  uniforms,...keepCoverage,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  vertexShader:`
   uniform float dusk;attribute vec4 root,direction;attribute vec2 slope;
   varying vec2 q;varying float strength;
   void main(){
    vec2 r=direction.xy;
    mat2 m=mat2(r.x,r.y,-r.y,r.x);
    vec2 shade=mix(vec2(-.58,-.716),vec2(1.758,-1.485),dusk)*root.w*.45;
    vec2 u=position.xy*vec2(.96,.812)+shade*m;
    vec2 offset=m*u;
    vec3 p=root.xyz+vec3(offset.x,dot(u,slope)+.084,offset.y);
    q=position.xy;
    strength=.435*(1.-smoothstep(55.,155.,length(p-cameraPosition)));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec2 q;varying float strength;
   void main(){gl_FragColor=vec4(.071,.104,.105,strength*(1.-smoothstep(.08,.87,dot(q,q))));}`
 }))
 cast.name='花境 · 株下阴影';cast.frustumCulled=false;cast.visible=false;cast.raycast=()=>{}
 group.add(cast)
 const cells=new Map(),tile=92
 const ready=(async()=>{
  const r=await fetch(src('understory.bin'))
  if(!r.ok)throw Error('Planting survey '+r.status)
  const source=new Float32Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
  let shared=scene.getObjectByName('大沙河 · 反射探针')?.material?.uniforms
  const load=async n=>{const map=await new T.TextureLoader().loadAsync(src(n));map.flipY=false;return map}
  uniforms.blades.value=shared?.sprays?.value||await load('sprays.png')
  uniforms.canopy.value=shared?.rootOcclusion?.value||await load('shade.jpg')
  for(let o=0;o<source.length;o+=5){
   const x=source[o],z=source[o+1],h=source[o+2],a=source[o+3],k=source[o+4]
   const i=Math.floor(x/tile),j=Math.floor(z/tile),key=i*500+j
   let cell=cells.get(key)
   if(!cell){
    cell={data:[],bounds:new T.Sphere(v((i+.5)*tile,height(x,z),(j+.5)*tile),tile*1.09)}
    cells.set(key,cell)
   }
   const y=height(x,z),c=Math.cos(a),s=Math.sin(a)
   const u=height(x+c*.5,z+s*.5)-height(x-c*.5,z-s*.5)
   const w=height(x-s*.5,z+c*.5)-height(x+s*.5,z-c*.5)
   const seed=Math.sin(x*7.147+z*.318)*.5+.5
   cell.data.push(x,y,z,h,c,s,k,seed,u,w)
  }
  for(const cell of cells.values())cell.data=new Float32Array(cell.data)
  group.userData.stations=source.length/5
 })()
 const last=v(1e6,1e6,1e6),orient=new T.Quaternion(),clip=new T.Frustum(),matrix=new T.Matrix4()
 function update(time,camera){
  if(!cells.size)return
  uniforms.t.value=time
  uniforms.dusk.value=treeTone.tint.value
  if(scene.fog){
   uniforms.haze.value.copy(scene.fog.color)
   uniforms.humidity.value=scene.fog.density||.00032
  }
  const eye=camera.position
  if(last.distanceToSquared(eye)<1.69&&orient.angleTo(camera.quaternion)<.061)return
  last.copy(eye);orient.copy(camera.quaternion)
  camera.updateMatrixWorld()
  clip.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const e=camera.matrixWorld.elements,halfY=Math.tan(camera.fov*Math.PI/360)/camera.zoom
  const tanX=halfY*camera.aspect+.164,tanY=halfY+.13
  for(const {g} of layers)g.instanceCount=0
  const nearby=[]
  for(const cell of cells.values()){
   if(!clip.intersectsSphere(cell.bounds))continue
   let d=cell.bounds.distanceToPoint(eye)
   if(d<396){cell.dist=d;nearby.push(cell)}
  }
  nearby.sort((a,b)=>a.dist-b.dist)
  for(const {data} of nearby){
   for(let i=0;i<data.length;i+=10){
    const dx=data[i]-eye.x,dy=data[i+1]-eye.y,dz=data[i+2]-eye.z
    const q=dx*dx+dy*dy+dz*dz
    if(q>394*394)continue
    const ahead=-dx*e[8]-dy*e[9]-dz*e[10]
    if(ahead<-6||Math.abs(dx*e[0]+dy*e[1]+dz*e[2])>ahead*tanX+7||Math.abs(dx*e[4]+dy*e[5]+dz*e[6])>ahead*tanY+7)continue
    for(let j=0;j<(q<24*24?3:q<58*58?2:1);j++){
     const layer=layers[j===1&&data[i+6]<2.5?3:j]
     if(layer.g.instanceCount>=layer.limit)continue
     let offset=layer.g.instanceCount++*10
     for(let k=0;k<10;k++)layer.attr.array[offset+k]=data[i+k]
    }
   }
  }
  cast.visible=layers[0].g.instanceCount>0&&nearby[0].dist<155
  foot.instanceCount=layers[0].g.instanceCount
  for(const {attr,m,g} of layers){
   m.visible=g.instanceCount>0
   if(m.visible){
    attr.clearUpdateRanges()
    attr.addUpdateRange(0,g.instanceCount*10)
    attr.needsUpdate=true
   }
  }
 }
 return {update,shots,ready,group,setSamples}
}
