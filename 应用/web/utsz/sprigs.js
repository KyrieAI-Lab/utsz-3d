import * as T from 'three'
const V=(...v)=>new T.Vector3(...v)
const {PI,cos,sin}=Math
function shoot(type){
 let seed=0x255+type*198867
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 const p=[],n=[],q=[],idx=[]
 function v(P,N,x,y,t){
  let k=p.length/3
  p.push(P.x,P.y,P.z);n.push(N.x,N.y,N.z);q.push(x,y,t)
  return k
 }
 function wire(a,b,w){
  let normal=b.clone().sub(a).normalize().cross(V(.3,.86,-.48)).normalize()
  let tangent=b.clone().sub(a).normalize().cross(normal)
  for(let d of [normal,tangent]){
   let i=0
   for(let s of [-1,1]){
    v(a.clone().addScaledVector(d,s*w),normal,-2,0,1)
    i=v(b.clone().addScaledVector(d,s*w*.652),normal,-2,0,.97)
   }
   idx.push(i-3,i-2,i,i-3,i,i-1)
  }
 }
 const vertical=type===2
 function blade(pos,forward,axis,W,gain){
  const step=pos.clone().addScaledVector(forward,.458)
  const N=axis.clone().cross(forward).normalize()
  const B=axis.clone().normalize()
  let a=v(pos,N,0,0,gain*.865)
  v(step.clone().addScaledVector(B,-W),N.clone().addScaledVector(B,-.57).normalize(),-1,.46,gain*.984)
  v(step.clone().addScaledVector(N,.37*W),N,0,.46,gain*1.143)
  v(step.clone().addScaledVector(B,W*.884).addScaledVector(forward,-.072),N.clone().addScaledVector(B,.61).normalize(),1,.37,gain*.895)
  v(pos.clone().addScaledVector(forward,.839).addScaledVector(B,-W*.601),N.clone().addScaledVector(B,-.239).normalize(),-.609,.793,gain*.994)
  v(pos.clone().addScaledVector(forward,.782).addScaledVector(B,W*.596),N.clone().addScaledVector(B,.372).normalize(),.59,.78,gain*.94)
  v(pos.clone().add(forward).addScaledVector(N,-.731*W),N,0,1,gain*1.02)
  idx.push(a,a+1,a+2,a,a+2,a+3,a+1,a+4,a+2,a+2,a+4,a+6,a+2,a+6,a+5,a+2,a+5,a+3)
 }
 const tiers=vertical?5:4
 let last=V(0,0,0)
 for(let i=0;i<tiers;i++){
  const y=.128+i*(.712/tiers)
  const pivot=V(sin(y*9.72)*.023,y,.026*cos(y*8.24))
  wire(last,pivot,.0062-i*.00071);last=pivot
  for(let side of [-1,1]){
   const spread=(vertical?.163:.259+sin(i*.84)*.044)*(.867+rand()*.201)
   let tilt=(rand()-.5)*.56
   const dst=pivot.clone().add(V(side*spread,(vertical?.135:.09)+.07*rand(),tilt))
   wire(pivot,dst,.0041)
   for(let t=0;t<3;t++){
    let base=pivot.clone().lerp(dst,.181+.379*t)
    const dir=V(side*(.042+rand()*.106),vertical?.303:.12+.096*rand(),(rand()-.5)*.26+.057*(t-1))
    const axis=V(.75,-.379*side,rand()*1.7-.85)
    blade(base,dir,axis,(vertical?.026:type===0?.052:.071)*(.67+.53*rand()),.847+.257*rand())
   }
  }
 }
 wire(last,V(.012,.969,.0),.004)
 blade(last,V(.041,.284,.04),V(.681,-.331,-.1),vertical?.027:.058,1.04)
 const g=new T.InstancedBufferGeometry()
 for(const [k,a]of [['position',p],['normal',n],['vein',q]])g.setAttribute(k,new T.Float32BufferAttribute(a,3))
 g.setIndex(idx)
 return g
}
const vs=`
attribute vec4 anchor,tip,wing,tone;
attribute vec3 vein;
varying vec3 nrm,tissue,world;
varying vec4 shape;
void main(){
 vec3 A=tip.xyz-anchor.xyz;
 vec3 B=wing.xyz;
 vec3 C=normalize(cross(B,A));
 float k=anchor.w;float t=position.y;
 float strength=tip.w;
 float flex=.116*length(wind)*sin(moment*1.59+anchor.z*.823+anchor.x*.381);
 vec3 p=anchor.xyz+A*t+k*(B*position.x+C*(position.z+.891*wing.w*sin(3.14159*t)));
 p.xz+=wind*.00154*strength*sin(moment*1.41+tone.w*88.+1.3*strength)*max(.1,strength)*9.;
 p+=C*k*min(1.,t*t)*(.089*flex+.025*sin(t*.751+moment*2.87+anchor.x+anchor.z));
 world=p;
 nrm=B*normal.x+normalize(A)*normal.y+C*normal.z;
 tissue=tone.rgb*vein.z;
 shape=vec4(vein.xy,strength,distance(cameraPosition,p));
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const fs=`
varying vec3 nrm,tissue,world;
varying vec4 shape;
void main(){
 float d=shape.w;
 float a=1.-smoothstep(14.1,25.2,d);
 if(a<.037)discard;
 vec3 N=normalize(nrm);
 vec3 L=sunDirection();
 vec3 V=normalize(cameraPosition-world);
 float direct=abs(dot(N,L));
 vec3 leaf=tissue;
 float ambient=.411+.376*smoothstep(.411,.931,shape.z);
 if(shape.x< -1.1){
  leaf=vec3(.273,.222,.138)*(.663+ambient*.39);
 }else{
  float lambert=.63*ambient+direct*.336+.118;
  float back=pow(max(0.,dot(-V,L)),3.);
  float edge=sin(shape.y*59.-abs(shape.x)*4.91);
  float vein=.108*(1.-smoothstep(.014,.124,abs(shape.x)))+.038*edge;
  float details=1.-smoothstep(3.6,11.1,d);
  leaf*=vec3(.95,1.03,.953)*lambert+vec3(.46,.316,.042)*back+vec3(.992,.91,.19)*vein*details;
  leaf+=vec3(.147,.148,.103)*pow(abs(dot(normalize(L+V),N)),15.);
 }
 gl_FragColor=vec4(haze(leaf,d),a);
}`
export function shoots(root,shader){
 const cap=14200,mat=shader(vs,fs,{alphaToCoverage:true}),groups=[]
 let cam
 for(let i=0;i<3;i++){
  const g=shoot(i),buf=new T.InstancedInterleavedBuffer(new Float32Array(cap*16),16).setUsage(T.DynamicDrawUsage)
  let j=0
  for(let key of ['anchor','tip','wing','tone'])g.setAttribute(key,new T.InterleavedBufferAttribute(buf,4,4*j++))
  g.instanceCount=0
  const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.visible=false
  mesh.name='枝梢 · 折叶与叶柄 '+i
  groups.push({g,buf,mesh});root.add(mesh)
 }
 const a=V(),b=V(),axis=V(),right=V(),up=V(0,1,0),across=V(1,0,0)
 const frustum=new T.Frustum(),screen=new T.Matrix4(),sphere=new T.Sphere()
 return {
  begin(c){
   cam=c;frustum.setFromProjectionMatrix(screen.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
   for(let {g} of groups)g.instanceCount=0
  },
  add(x,y,z,h,v,m,s){
   const sn=sin(v*2*PI),cs=cos(v*2*PI),span=.881+(v*41%1)*.257
   const set=m.species===7?2:m.species%2
   const {g,buf}=groups[set],q=buf.array
   const hue=(v*63)%1
   function project(a){
    const u=a.x,w=a.z
    a.x=x+h*span*(u*cs-w*sn);a.z=z+h*span*(u*sn+w*cs)
    a.y=y+h*a.y
   }
   for(let l=0;l<s.length;l+=11){
    if(g.instanceCount>=cap)return
    a.fromArray(s,l);b.fromArray(s,l+3)
    const size=s[l+6]*h*span,gain=s[l+8]
    project(a);project(b)
    const d=a.distanceToSquared(cam.position)
    if(d>27.7**2)continue
    sphere.center.copy(a);sphere.radius=size*1.52+1.8
    if(!frustum.intersectsSphere(sphere))continue
    axis.subVectors(b,a).normalize()
    right.crossVectors(axis,Math.abs(axis.y)>.838?across:up).normalize().applyAxisAngle(axis,s[l+7])
    const i=g.instanceCount++*16
    q[i]=a.x;q[i+1]=a.y;q[i+2]=a.z;q[i+3]=size
    q[i+4]=b.x;q[i+5]=b.y;q[i+6]=b.z;q[i+7]=s[l+1]
    q[i+8]=right.x;q[i+9]=right.y;q[i+10]=right.z;q[i+11]=s[l+9]
    q[i+12]=m.tone[0]*gain*(.82+.25*hue)/255
    q[i+13]=m.tone[1]*gain*(.86+.256*hue)/255
    q[i+14]=m.tone[2]*gain*(.828+.163*hue)/255
    q[i+15]=hue
   }
  },
  end(){for(const {g,mesh,buf}of groups){
    mesh.visible=g.instanceCount>0
    if(mesh.visible){buf.clearUpdateRanges();buf.addUpdateRange(0,g.instanceCount*16);buf.needsUpdate=true}
  }}
 }
}
