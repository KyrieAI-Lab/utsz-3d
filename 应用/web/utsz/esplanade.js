import * as T from 'three'
import {u} from './view/lighting.js'
const V=(...a)=>new T.Vector3(...a)
const mix=T.MathUtils.lerp
const byte=(a,n)=>new T.Uint8BufferAttribute(a,n,true)
function treeline(p,side){
 const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const r=[],q=[]
 for(let i=0;i<p.length;i+=6){
   const x=p[i],z=p[i+2],h=p[i+3]
   if(h<2.5||x< -1480||x>1380||Math.abs(z-365)>556)continue
   r.push(x,p[i+1],z,h);q.push(p[i+4],p[i+5]<0?1:0)
 }
 g.setAttribute('plant',new T.InstancedBufferAttribute(new Float32Array(r),4))
 g.setAttribute('type',new T.InstancedBufferAttribute(new Float32Array(q),2))
 g.instanceCount=r.length/4
 const mat=new T.ShaderMaterial({
   uniforms:{leaves:{value:side},mode:u.clock,gold:u.tint},side:T.DoubleSide,
   vertexShader:`
   attribute vec4 plant;attribute vec2 type;
   varying vec2 v;varying float facing;
   void main(){
    vec3 right=normalize(vec3(cameraPosition.z-plant.z,0.,plant.x-cameraPosition.x));
    vec2 pt=vec2(mix(uv.x,1.-uv.x,type.y),1.-uv.y);
    v=(vec2(mod(type.x,4.),floor(type.x*.25))+pt)*.25;
    vec3 w=plant.xyz+plant.w*(right*position.x*1.46+vec3(0.,position.y*1.46+.485,0.));
    facing=uv.y;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
   }`,
   fragmentShader:`
   uniform sampler2D leaves;uniform vec4 mode;uniform float gold;
   varying vec2 v;varying float facing;
   void main(){
    vec4 sampleTree=texture2D(leaves,v);
    if(sampleTree.a<.29)discard;
    vec3 tint=sampleTree.rgb/max(.3,sampleTree.a)*vec3(.64,.726,.72)*(.41+.71*facing);
    vec3 col=mix(tint,tint*vec3(1.17,.84,.527),gold);
    gl_FragColor=vec4(mix(col,col*vec3(.154,.187,.269),mode.x),1.);
   }`
 })
 const m=new T.Mesh(g,mat);m.frustumCulled=false;m.name='倒影 · 河谷林冠'
 return m
}
const verts=`
attribute vec4 shape;
attribute vec3 pigment;
attribute vec4 plant;
attribute vec4 mixin;
uniform vec2 wind;
uniform float sec;
varying vec3 c,P;
varying float distanceBank,light;
void main(){
 vec3 p=position;
 vec2 q=vec2(mixin.x,mixin.y);
 p.xz=mat2(q.x,q.y,-q.y,q.x)*p.xz;
 p.xz*=plant.w;
 p.y*=mixin.z;
 float phase=plant.x*2.128-plant.z*.34;
 float breeze=sin(sec*1.13+phase)*.52+sin(sec*2.91+phase*.64)*.33;
 p.xz+=(vec2(.028,.014)*breeze+wind*.006)*shape.x;
 vec4 w=vec4(plant.xyz+p,1.);
 P=w.xyz;distanceBank=distance(cameraPosition,w.xyz);
 c=pigment*mixin.w;
 light=shape.y;
 c*=.881+.124*q.x*shape.z;
 gl_Position=projectionMatrix*viewMatrix*w;
}`
const frags=`
uniform vec4 skyTime,air,surface;
uniform vec3 haze;
uniform float gold,density;
varying vec3 c,P;
varying float distanceBank,light;
void main(){
 vec3 real=c*(.79+.24*air.z)*mix(vec3(1.),vec3(1.18,.88,.68),gold);
 real*=1.-surface.x*.24;
 float night=skyTime.x;
 vec3 dark=c*vec3(.18,.238,.317)+vec3(.003,.007,.016);
 vec3 radiance=mix(real,dark,night)+vec3(1.82,.997,.427)*light*night;
 float q=density*distanceBank;
 gl_FragColor=vec4(mix(radiance,haze,1.-exp(-q*q)),1.);
}`
function style(rng,kind){
 let points=[],tint=[],shape=[]
 const point=(p,c,exposure=1,bend=0,light=0)=>{
   points.push(...p);shape.push(bend,light,1.,0.)
   tint.push(...c.map(v=>Math.round(255*Math.min(v*exposure,1))))
 }
 const blade=(x,z,dir,h,w,sweep,col,pale=false)=>{
   let rx=Math.sin(dir),rz=Math.cos(dir),a=[]
   for(const [v,k]of [[-.09,1],[.61,.73],[1,0]]){
     const l=sweep*Math.pow(Math.max(0,v),1.75)
     const u=w*k*(pale?1.51:1)
     a.push([x+rx*l-u*rz,v*h,z+rz*l+u*rx],[x+rx*l+u*rz,v*h,z+rz*l-u*rx])
   }
   for(let i of [0,1,2,1,3,2,2,3,4])point(a[i],col,i<2?.25:i>=4?1.32:.841,i<2?0:i<4?.38:1)
 }
 if(kind<4){
  const colors=[[.272,.354,.083],[.143,.256,.121],[.25,.319,.073],[.316,.363,.127]]
  const base=colors[kind]
  let n=kind===3?16:13
  for(let j=0;j<n;j++){
   const r=rng()*.355,ang=rng()*6.283,h=.22+rng()*.64+.16*kind
   let col=base.map(l=>l*(.587+rng()*.551));const x=Math.sin(ang)*r,z=Math.cos(ang)*r
   const pampas=kind===3&&j%4===1
   blade(x,z,ang+rng()*.43,h*(pampas?1.24:1),pampas?.019:.045+.028*rng(),pampas?.074:.13+rng()*.385,col)
   if(pampas){
    const lt=[.94,.773,.465]
    for(let k=0;k<3;k++)blade(x+.06*Math.sin(ang),z+.06*Math.cos(ang),ang+k*1.91,h*1.61,.009,.122,[.54,.477,.194])
    for(let k=0;k<2;k++){
      let ph=ang+k*1.57
      const v1=[x+Math.sin(ph)*.04,h*1.42,z+Math.cos(ph)*.04],v2=[x-Math.sin(ph)*.04,h*1.42,z-Math.cos(ph)*.04],v3=[x+.084,h*1.87,z+.065]
      point(v1,lt,.693,.89);point(v2,lt,.764,.89);point(v3,lt,1.,1.)
    }
   }
  }
 }else if(kind===4){
   const ball=new T.IcosahedronGeometry(1,0)
   const nx=ball.attributes.normal
   for(let j=0;j<nx.count;j++){
    const p=V().fromBufferAttribute(ball.attributes.position,j)
    p.y=.59*p.y+.079*Math.sin(p.x*17.)
    p.x+=p.y*.35;p.z*=.76
    let v=.551+.212*nx.getY(j)+.097*nx.getZ(j)+p.y*.126
    point(p.toArray(),[.288,.238,.17],v)
   }
   ball.dispose()
 }else{
   const geo=new T.BoxGeometry(1,1,1).toNonIndexed()
   for(let i=0;i<geo.attributes.position.count;i++){
     const v=V().fromBufferAttribute(geo.attributes.position,i)
     v.z*=kind===5?.723:.011
     point(v.toArray(),[.612,.55,.43],.884,0,kind===5?.86:.273)
   }
   geo.dispose()
 }
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('shape',new T.Float32BufferAttribute(shape,4))
 g.setAttribute('pigment',byte(tint,3))
 return g
}
export async function esplanade(group,settings,roots){
 const curves=await (await fetch(new URL('./garden/reach.json',import.meta.url))).json()
 const reflect=new T.Group()
 reflect.add(treeline(roots,settings.sideAtlas.value))
 let state=224077
 const rnd=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 const forms=Array.from({length:7},(_,i)=>style(rnd,i))
 const material=new T.ShaderMaterial({vertexShader:verts,fragmentShader:frags,
  uniforms:{sec:settings.moment,wind:u.wind,surface:u.base,skyTime:u.clock,air:u.daylight,gold:u.tint,haze:settings.horizon,density:settings.density},side:T.DoubleSide})
 const sets=new Map()
 const put=(k,p,w,h,rot,lum)=>{
   const id=k+Math.floor(p[0]/260)*10
   let batch=sets.get(id)
   if(!batch){batch={k,stems:[],flags:[],box:new T.Box3()};sets.set(id,batch)}
   batch.stems.push(...p,w);batch.flags.push(Math.cos(rot),Math.sin(rot),h,lum)
   batch.box.expandByPoint(V(...p))
 }
 for(const [side,vs] of curves.entries()){
   let station=0,post=0
   for(let j=0;j<vs.length-1;j++){
    const a=vs[j],b=vs[j+1],d=Math.hypot(b[0]-a[0],b[2]-a[2]);if(d<.187)continue
    function pt(t,v,h){return [mix(a[0]+v*a[3],b[0]+v*b[3],t),mix(a[1],b[1],t)+h,mix(a[2]+v*a[4],b[2]+v*b[4],t)]}
    let ang=Math.atan2(b[2]-a[2],b[0]-a[0])
    const run=station+side*138.89
    const thicket=.41+.19*Math.cos(.072*run)+.27*Math.sin(.238*run)+.13*Math.cos(run*.432)
    const salt=rnd(),h=.46+.45*thicket+.22*salt
    for(let j=0;j<Math.floor(d*(2.9+4.47*thicket));j++){
     let f=rnd(),v=.59+1.92*rnd(),z=.614+1.026*(v-.34)/2.47
     const k=rnd()<.41?0:thicket>.56&&rnd()<.56?3:1+(rnd()>.57?1:0)
     const l=h*(.36+.52*rnd()+.14*Math.sin(v*1.33+f*1.71))
     put(k,pt(f,v,z-.042),.58+rnd()*.714,l,rnd()*6.283,.56+rnd()*.558)
    }
    if(salt>.46){
     let n=2+Math.floor(4*d*thicket)
     for(let i=0;i<n;i++){
       const r=(.149+.344*rnd())*(.92+.369*thicket)
       put(4,pt(rnd(),-.27-.692*rnd(),.011+r*.148),r,r*(.74+.288*rnd()),rnd()*6.283,.46+.45*rnd())
     }
    }
    const steps=Math.max(1,Math.round(d/2.62))
    for(let i=0;i<steps;i++,post++){
      const p=pt(i/steps,3.146,2.78)
      if(post%4===0)put(5,p,.114,.326,ang,1)
    }
    if(j%11)put(6,pt(.5,2.917,1.781),Math.min(d-.12,5.11),.058,ang,.94)
    station+=d
   }
 }
 const cells=[]
 for(let {k,stems,flags,box} of sets.values()){
   const g=new T.InstancedBufferGeometry()
   for(const [n,attr] of Object.entries(forms[k].attributes))g.setAttribute(n,attr)
   g.setAttribute('plant',new T.InstancedBufferAttribute(new Float32Array(stems),4))
   g.setAttribute('mixin',new T.InstancedBufferAttribute(new Float32Array(flags),4))
   g.instanceCount=stems.length/4;g.boundingBox=box.expandByScalar(4)
   g.boundingSphere=box.getBoundingSphere(new T.Sphere())
   const m=new T.Mesh(g,material);m.name=k<4?'岸线 · 芳草':k===4?'岸线 · 石群':'岸线 · 导光'
   group.add(m);cells.push([m,k,box])
   if(k>3)reflect.add(new T.Mesh(g,material))
 }
 return {reflect,update(eye){
  for(const [m,k,box] of cells)m.visible=box.distanceToPoint(eye)<(k>=5?1480:k===4?425:540)
 }}
}
