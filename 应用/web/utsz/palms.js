import * as T from 'three'
const V=(...v)=>new T.Vector3(...v),pi=Math.PI,{sin,cos,pow}=Math
function specimen(k){
 let seed=(k+71)*379
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 const col=[],xyz=[],nor=[],uv=[],index=[]
 function add(p,n,c,u,v){
  const j=xyz.length/3
  xyz.push(p.x,p.y,p.z);nor.push(n.x,n.y,n.z);col.push(...c);uv.push(u,v)
  return j
 }
 const bend=(rand()-.5)*.067,h=.672+rand()*.088,rad=.0175+rand()*.004
 const tip=V(bend,h,bend*.411)
 const base=V(0,-.071,0)
 function stem(x,y,b,t,color,count=7){
  let up=y.clone().sub(x).normalize(),a=V(1,0,0).cross(up).normalize(),v=up.clone().cross(a)
  let st=xyz.length/3
  for(let i=0;i<=count;i++){
   const phase=i*2*pi/count
   let d=a.clone().multiplyScalar(cos(phase)).addScaledVector(v,sin(phase))
   add(x.clone().addScaledVector(d,b),d,color,-2,0)
   add(y.clone().addScaledVector(d,t),d,color,-2,1)
   let n=st+2*i
   if(i)index.push(n-2,n-1,n,n,n-1,n+1)
  }
 }
 const ring=15
 const central=t=>base.clone().lerp(tip,t).add(V(-.009*sin(pi*t),0,.014*sin(pi*t)))
 const surface=t=>rad*(1.18-.484*t+.26*Math.exp(-7*t)+.18*cos(t*12)+.119*Math.sin(46*t))
 const bark=[]
 const segments=32
 for(let i=0;i<=segments;i++){
  const t=i/segments*bend*8,t0=i/segments,pt=central(t0)
  const height=i===segments?[.271,.365,.182]:i>=segments-4?[.361,.423,.232]:i>segments-11?[.408,.383,.317]:[.426,.404,.359]
  for(let j=0;j<=ring;j++){
   const u=j/ring,phi=2*pi*u+.044*sin(i*.341+k)
   let dir=V(cos(phi),0,sin(phi)),radius=surface(t0)*(1+.023*sin(8*phi))
   const m=add(pt.clone().addScaledVector(dir,radius),dir,height,-.99999+.922*u,t0)
   if(i>0&&j>0)index.push(m-ring-2,m-1,m,m-ring-2,m,m-ring-1)
  }
 }
 for(let j=0;j<32;j++){
  const t=(j+.738)/36,r=surface(t)*1.044
  stem(central(t-.002),central(t+.004),r*.993,r,[.322,.288,.242],13)
 }
 for(let i=0;i<25;i++){
  const u=i*2.4+rand()*.42
  let a=V(cos(u),0,sin(u))
  const top=central(1-i*.0046)
  stem(top,top.clone().addScaledVector(a,.024+.009*rand()).addScaledVector(V(0,1,0),rand()*.041),.0144,.009,[.31,.237,.122],7)
 }
 const count=20+(k%3)*2
 for(let i=0;i<count;i++){
  let phase=2.39996323*i+rand()*.44,r=V(cos(phase),0,sin(phase)),b=V(-sin(phase),0,cos(phase))
  let age=(i+.074*rand())/(count-1)
  let range=(.092+.292*pow(sin(age*pi*.793),.76))*(.851+.223*rand())
  let rise=(.47-.292*age)*(.95+.157*rand())
  let curve=.176+.314*age+.064*rand()
  let skew=(rand()-.5)*.079
  let vivid=.8+.29*rand()
  const spine=t=>tip.clone().addScaledVector(r,t*range)
     .addScaledVector(b,t*t*skew).add(V(0,rise*t-curve*t*t-.012*age,0))
  const dir=t=>r.clone().multiplyScalar(range).addScaledVector(b,t*2*skew).add(V(0,rise-2*curve*t,0)).normalize()
  for(let j=0;j<10;j++){
   let t=j*.1
   stem(spine(t),spine(t+.1),.0058-.00543*t,.00525-.00543*t,[.404,.422,.217],5)
  }
  const pins=34+Math.floor(rand()*9)
  for(let j=0;j<pins;j++)for(let side of [-1,1]){
   const u=(j+rand()*.481)/pins
   if(rand()<.027)continue
   const t=.141+.857*u,tipW=pow(sin(pi*(u*.94+.022)),.44)
   let off=spine(t),tangent=dir(t),up=b.clone().cross(tangent).normalize()
   let length=(.042+.058*tipW)*(.79+rand()*.33),width=.00291*tipW+.00068
   const down=length*(.247+.48*age+.382*rand()),curl=rand()*.29
   const shift=length*(.21+.267*u+.16*rand()),twist=.152+rand()*.27
   const tone=.835+rand()*.278
   const tint=age>.883?[.378,.389,.17]:[.207+.041*(1-age),.369+.077*(1-age),.144+.086*age]
   const at=(s,w,shade)=>{
    const p=off.clone().addScaledVector(b,side*s*length*(.98-.148*s))
    p.addScaledVector(tangent,shift*s+.014*s*s+.0026*w)
    p.addScaledVector(up,length*curl*s+.0019*w-.00211*w*w)
    p.y-=down*s*s
    const n=up.clone().addScaledVector(tangent,-.27).addScaledVector(b,side*(twist*s-.19+w*.28)).normalize()
    p.addScaledVector(tangent,w*(width-.0026))
    let c=tint.map(v=>v*shade*vivid*tone)
    return add(p,n,c,s,w)
   }
   const start=at(0,0,.61),a=at(.424,-1,.902),m=at(.439,0,1.12),c=at(.449,1,1.033),e=at(1,0,.967)
   index.push(start,a,m,start,m,c,a,e,m,m,e,c)
  }
 }
 const geo=new T.InstancedBufferGeometry()
 for(let [name,data,n]of [['position',xyz,3],['normal',nor,3],['pigment',col,3],['uv',uv,2]])geo.setAttribute(name,new T.Float32BufferAttribute(data,n))
 geo.setIndex(index);geo.instanceCount=0
 return geo
}
const vs=`
attribute vec4 at;
attribute vec3 pigment;
attribute vec2 heading;
varying vec3 P,N,col;
varying vec2 st;
varying float dist;
void main(){
 vec2 cs=vec2(cos(heading.x),sin(heading.x));
 mat2 rot=mat2(cs.x,cs.y,-cs.y,cs.x);
 vec3 p=position;
 p.xz=rot*p.xz;
 float t=moment+heading.y*6.83;
 float age=smoothstep(.41,.81,p.y);
 float breeze=sin(.95*t+p.z*4.52)+.31*sin(1.77*t+1.46*p.x);
 p.xz+=wind*(.00064+.0019*age)*breeze*pow(max(p.y,0.),2.);
 if(uv.x>=0.){
   p.y+=.00971*uv.x*uv.x*sin(3.1*t+31.7*p.x-9.04*p.z);
   p.xz+=wind*.00041*sin(t*2.42+45.2*p.z)*uv.x;
 }
 P=at.xyz+p*at.w;
 N=normal;N.xz=rot*N.xz;
 st=uv;
 col=pigment*mix(vec3(.834,.889,.971),vec3(1.154,1.093,.96),heading.y);
 dist=length(at.xyz+vec3(0.,at.w*.5,0.)-cameraPosition);
 if(dist>=71.){gl_Position=vec4(3.,3.,3.,1.);return;}
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const fs=`
uniform sampler2D barkColor,barkNormal;
varying vec3 P,N,col;
varying vec2 st;
varying float dist;
void main(){
 vec3 n=normalize(N),base=col;
 float transmission=0.;
 vec3 L=sunDirection(),E=normalize(cameraPosition-P);
 if(st.x<0.){
   if(st.x>-1.01){
    vec2 tex=vec2(st.x,st.y*4.2);
    base*=.62+texture2D(barkColor,tex).rgb*1.47;
    n=normalize(n+(texture2D(barkNormal,tex).rgb-.5)*.39);
    float band=cos(st.y*226.13+.331*sin(st.x*7.89));
    base*=1.-.128*smoothstep(.79,.993,band)*(1.-smoothstep(.03,.17,fwidth(st.y)));
   }
 }else{
    n*=sign(n.y+.001);
    float velvet=max(.0,dot(-E,L));
    transmission=pow(velvet,2.)*.61+max(0.,-dot(n,L))*.314;
 }
 float light=.584+.49*max(.0,dot(n,L));
 vec3 c=base*light+transmission*base*vec3(.9,.74,.39);
 gl_FragColor=vec4(haze(c,dist),1.-smoothstep(50.,71.,dist));
}`
export function palms(root,shader){
 const mat=shader(vs,fs,{alphaToCoverage:true})
 const groups=[]
 for(let k=0;k<5;k++){
  const g=specimen(k)
  const buffer=new T.InstancedInterleavedBuffer(new Float32Array(6*66),6).setUsage(T.DynamicDrawUsage)
  g.setAttribute('at',new T.InterleavedBufferAttribute(buffer,4,0))
  g.setAttribute('heading',new T.InterleavedBufferAttribute(buffer,2,4))
  const m=new T.Mesh(g,mat);m.frustumCulled=false;m.name='大王椰子 · 羽状复叶 '+(k+1);m.visible=false
  root.add(m);groups.push({g,m,buffer})
 }
 const f=new T.Frustum(),mat4=new T.Matrix4(),s=new T.Sphere()
 return {
  begin(camera){f.setFromProjectionMatrix(mat4.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));for(let {g}of groups)g.instanceCount=0},
  add(x,y,z,h,spin){
   s.center.set(x,y+h*.5,z);s.radius=h*.96+4.
   if(!f.intersectsSphere(s))return
   const k=(Math.abs(spin)*9277.84)%1
   const {g,buffer}=groups[Math.floor(k*5)]
   if(g.instanceCount>=66)return
   buffer.array.set([x,y-.032,z,h,spin,(k*593.42)%1],g.instanceCount++*6)
  },
  end(){for(let {m,g,buffer}of groups){m.visible=g.instanceCount>0;if(m.visible)buffer.needsUpdate=true}}
 }
}
