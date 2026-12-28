import * as T from 'three'
import {flamboyant,noise} from './flame.js'
import {u} from './view/lighting.js'
const a=204.31*Math.PI/180,s=Math.sin(a),c=Math.cos(a)
const V=(...p)=>new T.Vector3(...p)
const tx=-420.885,tz=498.095
const locate=(x,v)=>[tx+c*x+s*v,tz-s*x+c*v]
const islands=[[-15.38,6.7,6.92,3.37], [15.1,6.7,6.53,3.37],[-10.6,13.35,7.1,2.53],[10.9,13.35,7.33,2.53]]
const coconut=[[-13.93,6.38,8.63],[-16.19,6.77,6.9],[13.37,6.85,9.17],[15.42,6.41,7.83],[-10.91,13.47,5.21],[11.36,13.15,5.8]]
export function forecourtPlanting(source,height){
 const p=new Float32Array(source.length+6*coconut.length);p.set(source)
 let i=0
 for(let j=0;j<source.length;j+=6){
   const xx=p[j]-tx,zz=p[j+2]-tz
   if(Math.abs(xx)>50||Math.abs(zz)>61)continue
   const x=xx*c-zz*s,z=xx*s+zz*c
   if(z<0||z>20.7||Math.abs(x)>24.9)continue
   if(z>16.4&&Math.abs(x)>6.6)continue
   const which=x<0?-1:1
   let [X,Z]=locate(which*(21.3+(i*5.3)%10.1),12.64+(i*3.17)%7.75)
   p[j]=X;p[j+1]=height(X,Z)-.021;p[j+2]=Z;i++
 }
 i=source.length
 for(const [x,z,h] of coconut){
  const [X,Z]=locate(x,z)
  p.set([X,height(X,Z)+.26,Z,h,12,x*.49],i)
  i+=6
 }
 return p
}
export function court(scene,height){
 const root=new T.Group(),r=noise(45278),clock={value:0}
 root.name='北大汇丰 · 书院前庭';root.position.set(tx,0,tz);root.rotation.y=a
 const ground=(x,z)=>height(...locate(x,z))
 const map=document.createElement('canvas')
 map.width=map.height=1024
 const ctx=map.getContext('2d')
 ctx.fillStyle='#807d70';ctx.fillRect(0,0,1024,1024)
 for(let i=0;i<8;i++)for(let j=0;j<16;j++){
   let l=(r()*13+183)|0;let x=i*128,y=j*64
   ctx.fillStyle='rgb('+(l+10)+','+(l+5)+','+(l-7)+')'
   ctx.fillRect(x+1,y+1,126,62)
   ctx.fillStyle='#ffffff41';ctx.fillRect(x+2,y+1,124,1)
 }
 const bits=ctx.getImageData(0,0,1024,1024)
 for(let j=0;j<bits.data.length;j+=4){
   const d=(r()+r()+r()-1.5)*19
   for(let k=0;k<3;k++)bits.data[j+k]+=d
 }
 ctx.putImageData(bits,0,0)
 const tex=new T.CanvasTexture(map)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8;tex.colorSpace=T.SRGBColorSpace
 const paver=new T.MeshStandardMaterial({map:tex,color:0xece3d4,roughness:.793,vertexColors:true,side:T.DoubleSide})
 const pts=[],uv=[],norm=[],pig=[],I=[]
 for(let iz=0;iz<34;iz++)for(let ix=0;ix<72;ix++){
  const x0=ix*.75-27,z0=.44+iz*.5
  const k=pts.length/3
  const strip=Math.abs(x0+.375)
  let v=strip>9.2?.935:strip>7.3?.727:strip>6.2?.913:1
  if(iz===13||iz===14||iz===26)v*=.841
  if(iz===29||iz===31)v*=.79
  const f=(x,z)=>.095+ground(x,z)+.057*Math.sin((z-1.)*.178)
  for(let [dx,dz] of [[0,0],[0,.5],[.75,.5],[.75,0]]){
    const x=x0+dx,z=z0+dz
    pts.push(x,f(x,z),z);uv.push(x/6,z/6)
    const n=V(f(x-.5,z)-f(x+.5,z),1,f(x,z-.5)-f(x,z+.5)).normalize()
    norm.push(...n.toArray());pig.push(v,v,v)
  }
  I.push(k,k+1,k+2,k+2,k+3,k)
 }
 let g=new T.BufferGeometry()
 for(let [key,data,n] of [['position',pts,3],['normal',norm,3],['uv',uv,2],['color',pig,3]])g.setAttribute(key,new T.Float32BufferAttribute(data,n))
 g.setIndex(I)
 const plaza=new T.Mesh(g,paver)
 plaza.receiveShadow=true;root.add(plaza)
 const mats={
  stone:new T.MeshStandardMaterial({roughness:.835}),
  brass:new T.MeshStandardMaterial({roughness:.323,metalness:.534}),
  light:new T.MeshStandardMaterial({roughness:.26,emissive:0xffcf83,emissiveIntensity:.09}),
  wood:new T.MeshStandardMaterial({roughness:.627}),
  leaf:new T.MeshLambertMaterial({side:T.DoubleSide}),
  bloom:new T.MeshLambertMaterial({side:T.DoubleSide})
 }
 const gs={box:new T.BoxGeometry(1,1,1),rod:new T.CylinderGeometry(.5,.5,1,12),leaf:new T.OctahedronGeometry(1,0),bract:new T.IcosahedronGeometry(1,0)}
 const tmp=new T.Object3D(),batches=new Map()
 function put(name,key,x,y,z,w,h,t,col,yaw=0,roll=0,tilt=0){
   const id=name+key
   if(!batches.has(id))batches.set(id,{name,key,list:[]})
   tmp.position.set(x,y,z);tmp.rotation.set(tilt,yaw,roll,'YXZ');tmp.scale.set(w,h,t);tmp.updateMatrix()
   batches.get(id).list.push([tmp.matrix.clone(),col])
 }
 function box(key,...args){put('box',key,...args)}
 function planting(x,y,z,scale,flowers){
   const palette=[0x234527,0x345a20,0x497e32,0x708b46,0x819d43,0x799c37,0x689044]
   const hue=r()
   for(let j=0;j<23;j++){
    const az=r()*Math.PI*2,k=r(),dist=.324*k*scale
    const X=x+Math.cos(az)*dist,Z=z-Math.sin(az)*dist,Y=y+(.101+.183*(1-k)) *scale
    put('leaf','leaf',X,Y,Z,(.234+.244*r())*scale,.047*scale,.108*scale,palette[Math.floor(6.9*(.26*hue+.74*r()))],az,.23+.71*r())
    if(flowers&&j<6)put('bract','bloom',X,Y+.134*scale,Z,.079*scale,.07*scale,.096*scale,[0xba2e4c,0xe74e72,0xda2f54,0xf58e9c,0xe43d5e,0xe45667][j],az,1.1*r())
   }
 }
 function bed(x,z,w,t){
  let y=ground(x,z)+.656
  box('stone',x,y-.456,z,w,.816,t,0x746c61)
  box('stone',x,y-.046,z,w+.119,.102,t+.119,0xb6aa9b)
  box('stone',x,y+.018,z,w-.324,.032,t-.325,0x4c402b)
  for(let i=0;i<Math.floor(w/.43);i++)for(let j of [-1,0,1]){
   let u=x-w*.458+.44*i+.066*r(),v=z+j*(t*.5-.42)+r()*.256-.135
   planting(u,y+.097,v,.73+.391*r(),j===1&&r()>.332)
  }
  box('light',x,y-.148,z+t*.5+.015,w-.24,.026,.016,0xffdeb4)
  for(const s0 of [-1,1]){
   const px=x+s0*w*.269
   box('brass',px,y-.278,z+t*.5+.27,.126,.618,.356,0x333b38)
   box('brass',px,y-.247,z+t*.5+.27,.149,.12,.613,0x41504b)
  }
  for(let i=0;i<6;i++)box('wood',x,y-.146,z+t*.5+.071+.086*i,w*.76,.067,.074,i%2?0xac603c:0x995333)
 }
 for(let bed0 of islands)bed(...bed0)
 for(let side of [-1,1]){
   for(let j=0;j<12;j++){
    const x=side*6.27,z=5.6+j*.95
    const H=ground(x,z)+.15
    const slope=Math.atan(ground(x,z+.5)-ground(x,z-.5))
    box('stone',x,H,z,.137,.038,.946,0x635e57,0,0,-slope)
    for(let k=0;k<2;k++)box('brass',x+side*(-.036+.072*k),H+.009,z,.023,.033,.892,0xa48e68,0,0,-slope)
    if(j%3===2){
      const px=side*7.23,py=ground(px,z)
      put('rod','brass',px,py+.447,z,.168,.816,.168,0x48463c)
      put('rod','light',px,py+.816,z,.159,.142,.159,0xe8d4ae)
      put('rod','brass',px,py+.922,z,.217,.065,.217,0x726045)
    }
   }
   for(const [x,z,h] of [[side*19.34,10.2,7.73],[side*8.3,17.9,7.66]]){
    const tree=flamboyant(Math.round(x*501),h+.83*r(),clock,side>0?.176:.247)
    const y=ground(x,z);tree.position.set(x,y,z);root.add(tree)
    const stone=0x95856b
    put('rod','stone',x,y+.225,z,2.786,.428,2.786,stone)
    put('rod','stone',x,y+.461,z,2.576,.061,2.576,0x534426)
    for(let j=0;j<17;j++)planting(x+.854*Math.cos(j*.37),y+.515,z+.862*Math.sin(j*.37),.637+.31*r(),j%3===0)
   }
 }
 for(let [x,z,h,seed] of [[-27.9,4.76,9.3,57],[24.84,4.55,8.81,67],[28.2,21.3,10.92,543],[-27,26.1,10,23]]){
   const tree=flamboyant(seed,h,clock,.187);tree.position.set(x,ground(x,z),z);root.add(tree)
 }
 for(let sign of [-1,1])for(let x of [4.1,9.23]){
  for(let j=0;j<4;j++)put('rod','brass',sign*x,21.205-j*.123,3.25+j*.549,.056,.988,.056,0x8f7756)
  const p0=V(sign*x,21.19+.52,3.05),p1=V(sign*x,20.784+.52,5.165)
  const q=p0.clone().lerp(p1,.5)
  put('rod','brass',...q.toArray(),.073,p0.distanceTo(p1),.073,0xb39466,0,0,Math.atan2(p1.z-p0.z,p1.y-p0.y))
 }
 for(const {name,key,list}of batches.values()){
  const mesh=new T.InstancedMesh(gs[name],mats[key],list.length)
  list.forEach(([mat,col],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,new T.Color(col))})
  mesh.name='前庭 · '+key;mesh.receiveShadow=true;mesh.castShadow=!['leaf','light','bloom'].includes(key);mesh.computeBoundingSphere();root.add(mesh)
 }
 for(const mat of [paver,mats.stone,mats.brass,mats.leaf,mats.bloom,mats.wood]){
  mat.onBeforeCompile=s=>{
    s.uniforms.dusk=u.clock
    s.vertexShader='varying vec3 courtXYZ;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     #ifdef USE_INSTANCING
        courtXYZ=(instanceMatrix*vec4(transformed,1.)).xyz;
     #else
        courtXYZ=transformed;
     #endif`)
    s.fragmentShader='varying vec3 courtXYZ;uniform vec4 dusk;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    if(dusk.x>.002){
     vec2 pt=vec2(abs(courtXYZ.x),courtXYZ.z);
     vec2 delta=pt-vec2(7.23,7.50+2.85*clamp(floor(.5+(pt.y-7.5)/2.85),0.,3.));
     float lamp=.464/(1.08+dot(delta,delta)*1.67);
     vec2 w=vec2(max(pt.x-5.,0.),pt.y-1.93);
     float hall=.431/(1.+dot(w,w)*.073);
     float shrubs=exp(-.69*abs(pt.y-8.35))*(1.-smoothstep(3.,4.8,abs(pt.x-15.)));
     outgoingLight+=dusk.x*vec3(1.,.649,.337)*(hall+lamp+.113*shrubs)*(.046+.87*diffuseColor.rgb);
    }
    #include <opaque_fragment>`)
  }
  mat.customProgramCacheKey=()=> 'court-light'
 }
 scene.add(root)
 return function update(t,cam){
   clock.value=t
   const d=cam.position.distanceTo(root.position)
   root.visible=d<745
   if(!root.visible)return
   mats.light.emissiveIntensity=.119+2.74*u.clock.value.x
   paver.roughness=.777-u.base.value.x*.52
 }
}
