import {forecourtPlanting} from './forecourt.js'
import {esplanade} from './esplanade.js'

import * as T from 'three'
import {waterMap} from './water.js'
import {palms} from './palms.js'
import {forest,treeId,highVS,highFS} from './grove.js'
import {u} from './view/lighting.js'
const file=s=>new URL('./garden/'+s,import.meta.url).href
const sq=x=>x*x
async function bytes(s){
 const r=await fetch(file(s))
 if(!r.ok) throw new Error('Botany '+s+' '+r.status)
 return r.arrayBuffer()
}
const tex=new T.TextureLoader()
async function texture(n){
 const t=await tex.loadAsync(file(n));t.flipY=false;t.colorSpace=T.NoColorSpace
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
 return t
}
const gardenLight=`
uniform float moment, density, sunlight, dusk;
uniform vec3 horizon;
uniform vec2 wind;
uniform vec4 surface,dayState;
float noiseAt(vec2 p){return .5*sin(p.x*.045+p.y*.034)+.5*sin(p.y*.120-p.x*.052);}

vec3 sunDirection(){
 return normalize(mix(vec3(.92,.88,.44),vec3(-.58,.33,.49),dusk));
}
vec3 haze(vec3 albedo,float depth){
 float q=depth*density;
 vec3 day=albedo*mix(vec3(.975,1.,.975),vec3(.159,.213,.298),dayState.x);
 return mix(day,horizon,1.-exp(-q*q));
}
vec3 botanic(vec3 value,float exposure){
 float y=dot(value,vec3(.24,.63,.13));
 vec3 leaf=mix(value,vec3(y),.19)*vec3(.831,.812,.741);
 return (leaf*exposure)/(vec3(.85)+leaf*.41)+vec3(.002,.022,.027);
}
`
const billboard=`
attribute vec4 root;
attribute vec4 layoutP;attribute vec2 leafID;
attribute float closeCover;
varying float coverFade;
varying vec2 st;
varying vec4 shade;
varying vec2 densityDepth;
varying float exposure;
void main(){
 float h=root.w;
 coverFade=1.-smoothstep(.22,1.,closeCover);
 if(coverFade<.001||leafID.x>=0.){gl_Position=vec4(3,3,3,1);return;}
 vec3 pos=root.xyz;
 vec3 ray=cameraPosition-pos;
 float d=length(ray);
 if(layoutP.y==12.&&d<=43.){gl_Position=vec4(2.,2.,-.2,1.);return;}
 float facing=clamp(ray.y/d,0.,1.);
 float top=smoothstep(.36,.91,facing);
 vec2 uv=position.xy;
 float tw=layoutP.x;
 float species=layoutP.y;
 bool shrub=species>13.5;
 vec2 uv0=uv;
 if (tw<0.) uv0.x=1.-uv0.x;
 vec2 tx=vec2(mod(species,4.),floor(species*.25));
 st=(tx+vec2(uv0.x,1.-uv0.y))*.25;
 float wind=.007*sin(moment*1.57+pos.x*1.7+pos.z*1.93);
 float vertical=uv.y*1.46-.245;
 float yPivot=shrub?.48:.66;
 float pivot=mix(.5,yPivot,top);
 float width=(uv.x-.5)*1.46*(.965+.096*sin(tw*1.8));
 float stemY=mix(vertical-.5,1.46*(uv.y-.5),top);
 vec4 eye=viewMatrix*vec4(pos,1.);
 vec3 right=length(ray.xz)<.01?vec3(1,0,0):normalize(vec3(ray.z,0.,-ray.x));
 vec3 up=normalize(cross(ray,right));
 vec3 pivotVec=vec3(0.,pivot,0.);
 vec3 tangent=normalize(mix(vec3(0,1,0),up,top));
 vec3 v=pos+h*(pivotVec+right*(width+wind*vertical*vertical)+tangent*stemY);
 shade=vec4(top,layoutP.z,layoutP.w,species);
 vec3 sun=sunDirection();
 exposure=mix(.35+.84*smoothstep(.34,.87,uv.y),.87,top)+dot(sun,right)*width*.50+top*dot(up,sun)*stemY*.49;
 exposure+=.09*clamp(dot(ray/d,sun),-1.,1.);
 densityDepth=vec2(-eye.z,species==12.?d:d/h);
 gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
}
`
const foliageFS=`
uniform sampler2D sideAtlas,roofAtlas;
varying float coverFade;
varying vec2 st;
varying vec4 shade;
varying vec2 densityDepth;
varying float exposure;
void main(){
 float top=shade.x;
 vec4 a=texture2D(sideAtlas,st),b=texture2D(roofAtlas,st);
 float la=a.a*(1.-top),lb=b.a*top;
 float alpha=la+lb;
 float cut=mix(.12,.068,smoothstep(50.,240.,densityDepth.y));
 if(shade.w==12.) cut*=.77;
 if(alpha<cut)discard;
 vec3 c=(a.rgb*(1.-top)+b.rgb*top)/max(alpha,.001);
 c*=mix(vec3(.88,.98,1.18),vec3(1.07,1.,.92),shade.z)*shade.y;
 c=botanic(c,clamp(exposure,.43,1.17));
 float coverage=smoothstep(cut,.697,alpha)*coverFade*(shade.w==12.?smoothstep(43.,57.,densityDepth.y):1.);
 if(coverage<.0019)discard;
 gl_FragColor=vec4(haze(c,densityDepth.x),coverage);
}
`
const closeVS=`
attribute vec4 at;
attribute vec3 form;
attribute float growth;
varying float gain;
attribute vec4 pigment;
varying vec3 leaf;
varying float depth, shoot;
varying vec3 world,bark;
varying vec2 card;
void main(){
 gain=smoothstep(.0,.785,growth);
 float sn=sin(form.x),cs=cos(form.x);
 vec3 p=position;
 p.xz=mat2(cs,sn,-sn,cs)*p.xz;
 p.xz*=.965+.096*sin(form.x*1.8);
 shoot=pigment.w*255.;
 card=uv;
 bark=p*at.w;
 float weight=max(0.,p.y-.25);weight*=weight;
 float breeze=sin(moment*1.57+at.x*1.7+at.z*1.93);
 p.x+=weight*.015*breeze;
 p.xz+=wind*.00166*weight*sin(moment*1.48+p.y+at.z*.33);
 p.z+=weight*.014*sin(.83*moment+at.x*.92+p.y*2.);
 p.y+=weight*min(shoot,1.)*.006*cos(3.9*moment+p.x*23.+p.z*14.+at.y);
 p.y-=min(.055,.034/at.w);
 world=at.xyz+p*at.w;
 vec4 eye=viewMatrix*vec4(world,1.);
 depth=-eye.z;
 leaf=pigment.rgb*form.y*mix(vec3(.95,1.03,1.12),vec3(1.08,1.,.89),form.z);
 leaf*=.59+.65*smoothstep(.15,1.,p.y)+.67*dot(p.xz,sunDirection().xz);
 gl_Position=projectionMatrix*eye;
}
`
const closeFS=`
uniform sampler2D sprays,barkColor,barkNormal;
varying float gain;
varying vec3 leaf,world,bark;
varying vec2 card;
varying float depth,shoot;
void main(){
 vec3 face=normalize(cross(dFdx(bark),dFdy(bark))+vec3(.0,.0000001,.0));
 float a=1.;
 vec3 pigment=leaf;
 if(shoot>1.5){
  vec4 t=texture2D(sprays,card,-.038);
  a=smoothstep(.054,.612,t.a);
  if(a<.043)discard;
  pigment*=t.rgb*2.45;
 }else if(shoot<.5){
  vec2 st=vec2((bark.x+.76*bark.z)*1.17,bark.y*.64);
  vec3 tex=texture2D(barkColor,st).rgb;
  pigment*=.71+tex*1.64;
  face=normalize(face+vec3(texture2D(barkNormal,st).xy-.5,0.)*.83);
 }
 vec3 sun=sunDirection();
 float sn=dot(face,sun);
 float light=shoot>.5?.834+.39*abs(sn):.78+.66*max(0.,sn);
 float translucency=pow(max(0.,dot(sun,normalize(world-cameraPosition))),5.);
 vec3 c=botanic(pigment,light);
 if(shoot>.5)c*=1.+translucency*vec3(.34,.19,.08);
 if(a*gain<.0019)discard;
 gl_FragColor=vec4(haze(c,depth),a*gain);
}
`
function shadeFloor(scene,settings){
 const ground=scene.children.find(o=>o.receiveShadow&&o.geometry?.attributes?.ink?.itemSize===3&&o.geometry.attributes.uv)
 if(!ground)return
 const mat=ground.material,make=mat.onBeforeCompile,key=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>key+'-understory'
 mat.onBeforeCompile=function(s,r){
  make.call(this,s,r)
  Object.assign(s.uniforms,{campusShade:settings.rootOcclusion,campusDusk:settings.dusk})
  s.vertexShader='varying vec2 canopyField;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    canopyField=vec2((position.x+2061.)/6052.,(1741.-position.z)/3582.);`)
  s.fragmentShader='varying vec2 canopyField;uniform sampler2D campusShade; uniform float campusDusk;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 occlusion=texture2D(campusShade,canopyField).rgb;
    float ao=occlusion.x*.22+mix(occlusion.y,occlusion.z,campusDusk)*.31;
    outgoingLight*=1.-ao*vec3(1.04,.95,.83);
    #include <opaque_fragment>`)
 }
 mat.needsUpdate=true
}
function shadowCanopy(settings){
 const mat=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 mat.customProgramCacheKey=()=>'summer-canopy'
 mat.onBeforeCompile=s=>{
  s.uniforms.roofAtlas=settings.roofAtlas
  s.vertexShader='attribute vec4 root,layoutP; varying vec2 canopyMap;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   float h=abs(root.w),k=layoutP.y;
   vec2 local=(position.xy-.5);
   float ang=layoutP.x,cs=cos(ang),sn=sin(ang);
   vec2 width=mat2(cs,sn,-sn,cs)*local*1.46;
   canopyMap=(vec2(mod(k,4.),floor(k*.25))+position.xy)*.25;
   vec3 transformed=root.xyz+vec3(width.x,(k>13.5?.42:.67)+.25*local.y,width.y)*h;`)
  s.fragmentShader='uniform sampler2D roofAtlas; varying vec2 canopyMap;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
    if(texture2D(roofAtlas,canopyMap).a<.48)discard;`)
 }
 return mat
}
const waterVS=`
varying vec3 world;
varying float depth;
void main(){
 world=position;
 vec4 p=viewMatrix*vec4(world,1.);
 depth=-p.z;
 gl_Position=projectionMatrix*p;
}
`
const waterFS=`
uniform sampler2D survey,cityMap;
uniform mat4 clipVP;
uniform float river,planeY,incline;
varying vec3 world;
varying float depth;
vec3 terrain(vec2 p){
 return texture2D(survey,vec2((p.x+2061.)/6052.,(1741.-p.y)/3582.),-8.).rgb;
}
float randomValue(vec2 v){
 vec3 p3=fract(vec3(v.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
}
float ripple(vec2 p){
 vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
 return mix(mix(randomValue(i),randomValue(i+vec2(1,0)),q.x),mix(randomValue(i+vec2(0,1)),randomValue(i+1.),q.x),q.y);
}
void main(){
 vec2 p=world.xz;
 vec3 view=normalize(cameraPosition-world);
 float t=moment;
 vec2 c=mat2(.964,.27,-.27,.964)*p;
 vec2 micro=c*vec2(1.33,5.75)+vec2(0.,-t*.52);
 float footprint=max(length(dFdx(world)),length(dFdy(world)));
 float gain=(1.-smoothstep(110.,760.,depth))*(1.-smoothstep(.14,1.65,footprint));
 float wave=ripple(c*vec2(.24,1.03)+vec2(.26,.31)*t);
 float crosswave=ripple(vec2(c.x*.71+c.y*.43,c.y*1.95-c.x*.41)-vec2(.19,.63)*t);
 float fine=(ripple(micro)*.54+ripple(micro*1.81+vec2(0.,t*1.17))*.46-.5)*gain;
 vec3 n=normalize(vec3((wave-.5)*.027+fine*.038,1.,(crosswave-.5)*.041+fine*.068));
 vec3 ray=reflect(-view,n);
 vec3 sun=sunDirection();
 float fres=.052+.72*pow(1.-max(dot(n,view),0.),3.38);
 float spark=max(0.,dot(ray,sun));
 vec3 sky=mix(vec3(.67,.78,.84),vec3(.29,.55,.71),smoothstep(.02,.84,ray.y));
 vec3 reflection=vec3(0.);
 float shore=0.,shine=pow(spark,990.)*.59+pow(spark,49.)*.16,remaining=1.;
 for(int i=0;i<16;i++){
   float j=float(i),d=3.+j*2.56+j*j*1.32;
   vec3 q=world+ray*d;
   vec3 obj=terrain(q.xz);
   float y=obj.r*(255./1.37);
   float softness=.72+d*.016+footprint*.29;
   float mask=remaining*smoothstep(-softness,softness*2.,y-q.y-.58);
   float wall=smoothstep(.41,.81,obj.g);
   vec3 objCol=mix(vec3(.21,.32,.26),vec3(.48,.54,.57),wall);
   float storey=wall*(.56+.44*sin(q.y*1.84));
   reflection+=mask*mix(objCol*(.84+obj.b*.32+storey*.21),sky,min(.72,d*.0016));
   shore+=mask*(1.-smoothstep(3.,19.,d));
   remaining-=mask;
   if(remaining<.012)break;
 }
 reflection+=sky*remaining;
 shine*=.06+.94*remaining;
 float slow=ripple(c*.018);
 vec3 base=mix(vec3(.033,.176,.192),vec3(.085,.271,.272),slow);
 vec3 color=mix(base,reflection,.238+.77*fres);
 color+=vec3(.033,.047,.061)*(crosswave+wave-1.+fine*.725);
 color=color*(1.-.26*shore)+shine*vec3(1.,.93,.72);
 float channel=14.573+.00139*world.x+.00155*min(0.,world.x+200.);
 float envelope=(1.-smoothstep(.21,.82,abs(world.y-channel)))*(1.-smoothstep(147.,240.,abs(world.z-375.)));
 float live=river*envelope;
 vec3 blackWater=vec3(0.);
 if(live>.001){
   vec4 w=clipVP*vec4(world.x,planeY+incline*world.x,world.z,1.);
   vec2 st=w.xy/max(.001,w.w)*.5+.5;
   vec2 inside=min(st,1.-st);
   live*=smoothstep(.002,.042,min(inside.x,inside.y));
   float zoom=clamp(85./(depth+62.),.27,.94);
   vec2 drift=vec2(n.x*.231,n.z*.444)*(.45+.57*gain)*zoom;
   drift+=vec2(crosswave-.5,wave-.5)*vec2(.0032,.0067)*(.43+gain);
   float detail=mix(.42,1.93,1.-gain);
   vec4 mirrored=textureLod(cityMap,st+drift,detail);
   vec4 spread=textureLod(cityMap,st-drift*.57,detail+.66);
   mirrored=mix(mirrored,spread,.226);
   vec3 airLight=mix(vec3(.576,.698,.833),vec3(.189,.423,.672),smoothstep(.021,.65,ray.y));
   vec3 reflected=mirrored.rgb+airLight*(1.-mirrored.a);
   float coast=smoothstep(.565,1.,ripple(c*.045+vec2(0.,.12)));
   vec3 body=mix(vec3(.044,.174,.183),vec3(.083,.265,.232),slow);
   body*=.84+.14*coast+.12*wave;
   float surfaceF=.24+.586*pow(1.-clamp(dot(view,n),0.,1.),1.67);
   vec3 sunGlint=vec3(1.,.88,.68)*(1.-mirrored.a)*(pow(spark,1950.)*.93+pow(spark,85.)*.149);
   vec3 nearImage=mix(body,reflected*vec3(.837,.906,.94),surfaceF)+sunGlint;
   nearImage+=vec3(.024,.043,.051)*(crosswave+wave-1.+fine*.68);
   vec3 nightImage=body*.59+vec3(.018,.035,.101)+surfaceF*(mirrored.rgb*vec3(6.2,4.8,3.86)+vec3(.163,.416,.725)*(1.-mirrored.a));
   nightImage+=vec3(.028,.067,.098)*(wave+crosswave-.73);

   color=mix(color,mix(nearImage,nightImage,dayState.x),live);
 }
 gl_FragColor=vec4(haze(color,depth)+dayState.x*vec3(.013,.028,.05),1.);
}
`
const buffer=a=>new T.BufferAttribute(a,3)
const v3=(a,i)=>new T.Vector3(a[i],a[i+1],a[i+2])
function square(){
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',buffer(new Float32Array([0,0,0,1,0,0,1,1,0,0,1,0])))
 g.setIndex([0,1,2,0,2,3])
 return g
}
function mesh(g,mat,name,root){
 const m=new T.Mesh(g,mat);m.name=name;m.raycast=()=>{}
 root.add(m);return m
}
function meadow(group,shader,height,soil,test){
 const grassVS=`
  attribute vec4 turf;
  attribute vec3 blade;
  uniform sampler2D rootOcclusion;
  varying vec3 tint;
  varying float depth;
  void main(){
   vec3 p=turf.xyz;
   float a=37.69*turf.w+blade.x;
   float u=sin(a),v=cos(a);
   float d=length(cameraPosition-p);
   float growth=(1.-smoothstep(18.,31.,d))*turf.w;
   float sunlit=texture2D(rootOcclusion,vec2((p.x+2061.)/6052.,(1741.-p.z)/3582.)).r;
   float wave=sin(p.x*1.2+p.z*.72+moment*1.77);
   p.xz+=mat2(u,v,-v,u)*(position.xz*vec2(.94,growth*.68)+vec2(0.,blade.y));
   p.xz+=position.y*position.y*wave*vec2(.31,.12);
   p.y+=position.y*growth-.054;
   vec4 q=viewMatrix*vec4(p,1.);
   depth=-q.z;
   vec3 straw=mix(vec3(.17,.28,.122),vec3(.43,.49,.225),blade.z);
   tint=straw*(.58+position.y*2.04)*(.94+.19*u)*(.99-.36*sunlit)+vec3(.028,.038,.033);
   gl_Position=projectionMatrix*q;
  }`
 const grassFS=`
  varying vec3 tint;
  varying float depth;
  void main(){gl_FragColor=vec4(haze(tint,depth),1.);}`
 const g=new T.InstancedBufferGeometry(),a=[],blade=[],idx=[]
 for(let i=0;i<9;i++){
   const angle=2.3999*i,len=.172+.124*Math.abs(Math.cos(i*8.72)),w=.008+.009*Math.abs(Math.sin(i*2.41))
   const reach=.059+.11*Math.abs(Math.sin(i*3.17+1.8))
   const n=i*5
   a.push(-w,-.06,0,w,-.06,0,w*.65,len*.61,reach*.31,-w*.65,len*.61,reach*.31,-w,len,reach)
   idx.push(n,n+1,n+2,n,n+2,n+3,n+3,n+2,n+4)
   for(let j=0;j<5;j++)blade.push(angle,.02+.14*Math.abs(Math.sin(i*37.51)),.48+.47*Math.cos(i*2.74))
 }
 g.setAttribute('position',buffer(new Float32Array(a)))
 g.setAttribute('blade',buffer(new Float32Array(blade)))
 g.setIndex(idx)
 const attr=new T.InstancedBufferAttribute(new Float32Array(20000*4),4).setUsage(T.DynamicDrawUsage)
 g.setAttribute('turf',attr)
 const field=mesh(g,shader(grassVS,grassFS),'林间 · 麦冬草',group)
 field.frustumCulled=false;field.visible=false
 const last=new T.Vector3(1e6,1e6,1e6),master=new Float32Array(20000*4);let full=0
 function random(i,j){
   let v=Math.imul(i,1597334677)^Math.imul(j,3812015801)
   v=Math.imul(v^v>>>16,0x45d9f3b)
   return ((v^v>>>16)>>>0)*2.3283064365e-10
 }
 function seed(eye){
  if(last.distanceToSquared(eye)<5)return
  full=0
  last.copy(eye)
  field.visible=false
  if(eye.y-height(eye.x,eye.z)>32)return
  const n=77,x0=Math.round(eye.x/.46),z0=Math.round(eye.z/.46)
  let k=0
  for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
   if(i*i+j*j>n*n)continue
   const u=x0+i,v=z0+j
   const x=(u+random(u,v)-.5)*.46,z=(v+random(u+39,v-8)-.5)*.46
   const fertility=soil(x,z)
   if(fertility<95)continue
   const q=random(u+6,v+28)
   if(q<.16)continue
   const y=height(x,z)
   master[k++]=x;master[k++]=y;master[k++]=z;master[k++]=.62+q*.72+.16*Math.sin(.72*x+.29*z)
  }
  full=k
 }
 return eye=>{
  seed(eye)
  let count=0
  for(let i=0;i<full;i+=4){
   const x=master[i],y=master[i+1],z=master[i+2]
   if(test(x,y,z,.72))attr.setXYZW(count++,x,y,z,master[i+3])
  }
  field.visible=count>0
  g.instanceCount=count
  if(count){attr.clearUpdateRanges();attr.addUpdateRange(0,count*4);attr.needsUpdate=true}
 }
}
const inflate=b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()
function foliage(raw,scans,mat,root){
 const counts=new Uint32Array(raw,0,16),out=[]
 let data=new DataView(raw),off=64
 for(let i=0;i<24;i++){
   const scan=i>=16
   if(i===16){data=new DataView(scans);off=0}
   if(!scan&&i!==12&&i!==13){off+=counts[i]*10;continue}
   let n=scan?data.getUint32(off,true):counts[i],num=scan?data.getUint32(off+4,true):0
   if(scan)off+=8
   let g=new T.InstancedBufferGeometry(),v=new Float32Array(n*3),col=new Uint8Array(n*4),uv=new Uint8Array(n*2)
   for(let j=0;j<n;j++,off+=scan?12:10){
    for(let k=0;k<3;k++){v[j*3+k]=data.getInt16(off+k*2,true)/(scan?18000:20000);col[j*4+k]=data.getUint8(off+6+k)}
    col[j*4+3]=scan?data.getUint8(off+9):data.getUint8(off+9)?1:0
    if(scan){uv[j*2]=data.getUint8(off+10);uv[j*2+1]=data.getUint8(off+11)}
   }
   if(scan){
     g.setIndex(new T.BufferAttribute(new Uint16Array(scans,off,num),1))
     off+=num*2
   }
   g.setAttribute('position',buffer(v))
   g.setAttribute('uv',new T.BufferAttribute(uv,2,true))
   g.setAttribute('pigment',new T.BufferAttribute(col,4,true))
   let b=new T.InstancedInterleavedBuffer(new Float32Array(8*264),8)
   b.setUsage(T.DynamicDrawUsage);g.setAttribute('at',new T.InterleavedBufferAttribute(b,4,0))
   g.setAttribute('form',new T.InterleavedBufferAttribute(b,3,4));g.setAttribute('growth',new T.InterleavedBufferAttribute(b,1,7))
   let obj=mesh(g,mat,['蒲葵','簕杜鹃',null,null,'蓝花楹 · 阔冠','岛榕 · 丛生','常绿乔木 · 直立','宽叶灌丛','林下细叶灌丛','凤尾蕨','鹿角蕨','绣线菊'][i-12],root)
   obj.frustumCulled=false;obj.visible=false
   out[i]={m:obj,g,b}
 }
 return out
}
function atlasBounds(texture){
 const {width:w,height:h,depth,data}=texture.image
 const limits=new Float32Array(depth/4*6)
 for(let model=0;model<depth/4;model++){
  let width=0,lo=.5,hi=-.5,r2=0,bottom=0,top=0
  for(let k=0;k<4;k++){
   let t=(model*4+k)*w*h*4+3
   for(let y=0;y<h;y++){
    const dy=(y+.5)/h-.5
    for(let x=0;x<w;x++,t+=4)if(data[t]){
     const dx=(x+.5)/w-.5
     if(k===3){r2=Math.max(r2,dx*dx+dy*dy);continue}
     bottom=Math.max(bottom,Math.abs(dx)-dy);top=Math.max(top,Math.abs(dx)+dy)
     width=Math.max(width,Math.abs(dx));lo=Math.min(lo,dy);hi=Math.max(hi,dy)
    }
   }
  }
  limits.set([width,lo,hi,Math.sqrt(r2),bottom,top],model*6)
 }
 return limits
}
export async function garden(scene,height){
 const group=new T.Group();group.name='山谷之上 · 树阵与涟漪'
 const [roots,side,upper,survey,w,leaf,occlusion,scans,sprays,barkColor,barkNormal,soil]=await Promise.all([
   bytes('park.bin'),texture('side.png'),texture('upper.png'),texture('probe.png'),bytes('surface.bin'),bytes('leaf.bin').then(inflate),texture('shade.jpg'),
   bytes('canopy.bin').then(inflate),texture('sprays.png'),texture('bark-albedo.jpg'),texture('bark-normal.jpg'),bytes('soil.bin').then(inflate)])
 for(const bark of [barkColor,barkNormal]){bark.wrapS=bark.wrapT=T.RepeatWrapping;bark.anisotropy=4}
 for(const atlas of [side,upper])atlas.premultiplyAlpha=true
 const settings={...waterMap,dayState:u.clock,surface:u.base,wind:u.wind,moment:{value:0},horizon:{value:new T.Color()},sunlight:{value:1},dusk:{value:0},density:{value:.00032},
 sideAtlas:{value:side},roofAtlas:{value:upper},survey:{value:survey},rootOcclusion:{value:occlusion},
 barkColor:{value:barkColor},barkNormal:{value:barkNormal},sprays:{value:sprays}}
 shadeFloor(scene,settings)
 const covered=[]
 function setSamples(samples){
  const sky=scene.children.find(o=>o.material?.isShaderMaterial&&o.geometry?.type==='PlaneGeometry'&&!o.material.depthWrite&&o.material.depthTest&&o.renderOrder===800)
  const dome=sky||scene.userData.beforeAlpha
  if(dome){dome.renderOrder=samples?800:.055;scene.userData.beforeAlpha=dome}
  group.traverse(o=>{
    if(!covered.includes(o.material))return
    o.userData.order??=o.renderOrder
    o.renderOrder=samples?o.userData.order:o.name.startsWith('林地')?.28:o.name.startsWith('林冠')?.31:.35
  })
  for(const m of covered){
    m.blendSrc=samples?T.OneFactor:T.SrcAlphaFactor
    m.blendDst=samples?T.ZeroFactor:T.OneMinusSrcAlphaFactor
    m.alphaToCoverage=!!samples
  }
 }
 function shader(vertexShader,fragmentShader,flags={}){
  const coverage=flags.alphaToCoverage?{
    blending:T.CustomBlending, blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.ZeroFactor,
    blendEquationAlpha:T.AddEquation,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor
  }:{}
  const m=new T.ShaderMaterial({uniforms:settings,vertexShader:gardenLight+vertexShader,fragmentShader:gardenLight+fragmentShader,side:T.DoubleSide,...flags,...coverage})
  if(flags.alphaToCoverage)covered.push(m)
  return m
 }
 const geo=new T.BufferGeometry(),wv=new Float32Array(w)
 for(let j=1;j<wv.length;j+=3)wv[j]+=.063
 geo.setAttribute('position',buffer(wv))
 const river=mesh(geo,shader(waterVS,waterFS),'大沙河 · 反射探针',group)
 const grove=await forest(group,shader,settings)
 const contour=atlasBounds(settings.foliage.value);settings.focalPixels={value:1}
 const palmsNear=palms(group,shader)
 const afar=shader(billboard,foliageFS,{alphaToCoverage:true}),near=shader(closeVS,closeFS,{alphaToCoverage:true})
 const farMat=shader(highVS,highFS,{alphaToCoverage:true})
 const shadow=shadowCanopy(settings)
 const strata=new Map(),p=forecourtPlanting(new Float32Array(roots),height)
 const edge=await esplanade(group,settings,p)
 for(let j=0;j<p.length;j+=6){
  const x=p[j],z=p[j+2],k=Math.floor(x/390)*100+Math.floor(z/390)
  if((x+429.23)**2+(z-485)**2<.09||(x+417.5)**2+(z-481.18)**2<.09)continue
  let s=strata.get(k);if(!s){s={list:[],box:new T.Box3()};strata.set(k,s)}
  s.box.expandByPoint(v3(p,j));s.list.push(j)
 }
 let clusters=[]
 for(let {list,box} of strata.values()){
  const first=[],other=[]
  for(const m of list){
    const ix=treeId(p[m],p[m+1],p[m+2],p[m+3],p[m+4],p[m+5])
    if(ix<0)first.push(m);else other.push(m)
  }
  const retained=first.length
  list=first.concat(other)
  const q=new Float32Array(list.length*8),id=new Float32Array(list.length*2),bs=box.expandByScalar(26).getBoundingSphere(new T.Sphere())
  for(let j=0;j<list.length;j++){
    let m=list[j],o=j*8,h=p[m+3],turn=p[m+5]
    q[o]=p[m];q[o+1]=p[m+1];q[o+2]=p[m+2];q[o+3]=h
    q[o+4]=turn;q[o+5]=p[m+4]
    q[o+6]=.95+.102*Math.sin(p[m]*491.04+turn*12.56)
    q[o+7]=.48+.35*Math.sin(turn*7.5)
    id[j*2]=treeId(p[m],p[m+1],p[m+2],h,p[m+4],turn);id[j*2+1]=(turn*.1591549431+1)%1
  }
  const attrs=new T.InstancedInterleavedBuffer(q,8).setUsage(T.DynamicDrawUsage)
  const g=square(),d=square()
  d.setAttribute('position',buffer(new Float32Array([
      0,0,1, 1,0,1, 1,0,0, 1,1,0, 1,1,1, 0,1,1, 0,1,0, 0,0,0
  ])))
  d.setIndex([0,1,2, 2,3,4, 4,5,6, 6,7,0, 0,2,4, 4,6,0])
  const farN=list.length-retained
   const bevel=new Float32Array(farN*2)
   const envelope=new Float32Array(farN*4)
   for(let i=0;i<farN;i++){
    const o=id[2*(i+retained)]*6
     bevel[i*2]=contour[o+4];bevel[i*2+1]=contour[o+5]
    envelope[i*4]=contour[o];envelope[i*4+1]=contour[o+1]
    envelope[i*4+2]=contour[o+2];envelope[i*4+3]=contour[o+3]
   }
   d.setAttribute('bevel',new T.InstancedBufferAttribute(bevel,2))
   d.setAttribute('firm',new T.InstancedBufferAttribute(envelope,4))
  const indices=new T.InstancedBufferAttribute(id,2)
  const cover=new T.InstancedBufferAttribute(new Float32Array(list.length),1).setUsage(T.DynamicDrawUsage)
  g.setAttribute('closeCover',cover)
  for(const gg of [g,d]){
   const entry=gg===g?attrs:new T.InstancedInterleavedBuffer(q.subarray(retained*8),8)
   gg.setAttribute('leafID',gg===g?indices:new T.InstancedBufferAttribute(id.subarray(retained*2),2))
   gg.setAttribute('root',new T.InterleavedBufferAttribute(entry,4,0))
   gg.setAttribute('layoutP',new T.InterleavedBufferAttribute(entry,4,4))
   gg.instanceCount=gg===g?retained:farN
   gg.boundingSphere=bs
  }
  const tree=mesh(g,afar,'林冠 · '+list.length,group)
  tree.customDepthMaterial=shadow;tree.castShadow=true
  tree.onBeforeShadow=()=>{g.instanceCount=list.length}
  tree.onAfterShadow=()=>{g.instanceCount=retained}
  const horizonTree=mesh(d,farMat,'林地 · 多角度远冠',group)
  clusters.push({tree,q,id,cover,horizonTree,attrs,bs,list,hidden:[]})
 }
 const bySpecies=[16,18,16,18,17,18,17,18,16,18,18,16,12,13,19,20]
 const high=foliage(leaf,scans,near,group),models=high.filter(Boolean),soilMap=new Uint8Array(soil)
 const viable=(x,z)=>soilMap[Math.round((1740-z)*.5)*3026+Math.round((x+2060)*.5)]||0
 const frustum=new T.Frustum(),vp=new T.Matrix4()
 let lastX=0,lastY=0
 function within(x,y,z,r){
  const distance=Math.sqrt((prev.x-x)**2+(prev.y-y)**2+(prev.z-z)**2)
  const extra=.24+r+distance*.052
  for(let i=0;i<4;i++){
   const plane=frustum.planes[i],n=plane.normal
   if(x*n.x+y*n.y+z*n.z+plane.constant < -extra)return false
  }
  return true
 }
 const grass=meadow(group,shader,height,viable,within)
 function plant(i,x,y,z,size,angle,lum,tint,blend=1){
  let h=high[i];if(h.g.instanceCount>=264)return false
  if(i>=16&&!within(x,y+size*.476,z,Math.max(.07,(i<=18?.99:i===19?1.24:i===20?.81:2.28)*size)+.13))return true
  const offset=h.g.instanceCount++*8
  h.b.array.set([x,y,z,size,angle,lum,tint,blend],offset);return true
 }
 scene.add(group)
 let prev=new T.Vector3(1e7,1e7,1e7),previousQ=new T.Quaternion()
 const daylight=scene.children.find(o=>o.isDirectionalLight)
 if(daylight)daylight.shadow.needsUpdate=true
 function update(t,camera,pixels=1){
   settings.focalPixels.value=.5*pixels*camera.projectionMatrix.elements[5]
   settings.moment.value=t
   if(scene.fog){
    settings.horizon.value.copy(scene.fog.color)
    settings.density.value=scene.fog.density||.00032
   }else settings.horizon.value.setRGB(.77,.86,.91)
   if(daylight){
     settings.sunlight.value=Math.min(1,Math.max(0,daylight.intensity/.95))
     settings.dusk.value=u.tint.value
   }
   const eye=camera.position
   const projection=camera.projectionMatrix.elements
   if(eye.distanceToSquared(prev)<.043&&previousQ.angleTo(camera.quaternion)<.046&&lastX===projection[0]&&lastY===projection[5])return
   lastX=projection[0];lastY=projection[5]
   prev.copy(eye);camera.updateMatrixWorld()
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   previousQ.copy(camera.quaternion);grove.begin(camera);palmsNear.begin(camera)
   grass(eye);edge.update(eye)
   const nearTrees=[],bushes=[]
   for(const s of clusters){
     const delta=s.bs.distanceToPoint(eye)
     s.tree.visible=delta<5700
     s.horizonTree.visible=s.tree.visible&&s.horizonTree.geometry.instanceCount>0
     s.touched=s.hidden.length>0
     for(const j of s.hidden)s.cover.array[j]=0
     s.hidden.length=0
     if(delta>103)continue
     for(let j=0;j<s.list.length;j++){
      const o=j*8,h=s.q[o+3],small=s.q[o+5]>=14
      const dd=sq(eye.x-s.q[o])+sq(eye.y-s.q[o+1]-.58*h)+sq(eye.z-s.q[o+2])
      if(s.q[o+5]===12){
       if(dd<76*76)palmsNear.add(s.q[o],s.q[o+1],s.q[o+2],h,s.q[o+4])
       continue
      }
      if(s.id[2*j]>=0){
       if(dd<100*100)grove.add(s.id[2*j],s.q[o],s.q[o+1],s.q[o+2],h,s.id[2*j+1])
       continue
      }
      const reach=(small?28:Math.min(84,Math.max(42,7.32*h)))*(.967+.064*Math.abs(Math.sin(s.q[o+4]*39.71)))
      if(dd<reach*reach)(small?bushes:nearTrees).push({s,j,dd,reach})
     }
   }
   grove.end();palmsNear.end();for(let h of models)h.g.instanceCount=0
   for(const [list,limit]of [[nearTrees,108],[bushes,94]]){
    list.sort((a,b)=>a.dd-b.dd)
    const edgeRadius=list.length>=limit?Math.sqrt(list[limit-1].dd):Infinity
    for(const {s,j,dd,reach} of list.slice(0,limit)){
      const d=Math.sqrt(dd),end=Math.min(reach,edgeRadius)
      const fade=1-T.MathUtils.smoothstep(d,.741*end,end)
      if(fade<.003)continue
      const o=j*8,q=s.q,k=bySpecies[q[o+5]]
      if(!plant(k,q[o],q[o+1],q[o+2],q[o+3],q[o+4],q[o+6],q[o+7],fade))continue
      if(list===nearTrees&&sq(eye.x-q[o])+sq(eye.z-q[o+2])<31*31&&viable(q[o],q[o+2])>120){
        const halo=fade*(1-T.MathUtils.smoothstep(Math.hypot(eye.x-q[o],eye.z-q[o+2]),26,30.5))
        for(let n=0;n<7&&halo>.001;n++){
         const a=q[o+4]*1.17+n*2.36,d=.76+.32*Math.sin(a*4.36)+n*.19
         const x=q[o]+d*Math.cos(a),z=q[o+2]+d*Math.sin(a)
         if(viable(x,z)>108)plant(21+n%3,x,height(x,z),z,.35+.13*Math.sin(a*8.17),a,.79+.15*Math.sin(a*2.1),.34,halo)
        }
      }
      s.hidden.push(j);s.touched=true;s.cover.array[j]=fade
    }
   }
   for(const h of models){
     h.m.visible=h.g.instanceCount>0
     if(h.m.visible)h.b.needsUpdate=true
   }
   for(const s of clusters)if(s.touched)s.cover.needsUpdate=true
 }
 let shrubs=0
 for(let i=4;i<p.length;i+=6)if(p[i]>=14)shrubs++
 return {group,update,river,grove,edge,setSamples,counts:{trees:p.length/6-shrubs,shrubs}}
}
