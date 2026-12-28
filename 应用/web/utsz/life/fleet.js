import {trafficKey} from './motion.js'
import * as T from 'three'
import {u} from '../view/lighting.js'
import {lamps} from './lamps.js'
import {coachwork,evForms} from './coachwork.js'
const specs=[[4.69,1.82,1.45,.88,.318],[4.53,1.90,1.74,1.0,.369],[4.78,1.82,1.54,.91,.335],[5.30,1.99,2.23,1.07,.374],[10.68,2.46,3.18,1.19,.491],[6.47,2.16,3.11,1.18,.414],[4.18,1.78,1.52,.857,.308],...evForms]
const trim=['ffffff','1a344a','191d22','bcc4c8','bd1126','cde5f0','e79013','181d20','dadcd9','4ac99f','202529','0a0e12','7f8991','fbba38','e01e27','e5f5ff','16232b','222d37','41434a','424e52','83beb1','22ad76','14232a','e0f5d6']
const lines=trim.map((c,n)=>n?'if (abs(finish-'+n+'.)<.25) vColor.rgb = vec3('+new T.Color('#'+c).toArray().map(x=>x.toFixed(5)).join(',')+');':'').join('\n')
const finish=new T.MeshPhongMaterial({shininess:72,specular:0x45474c,side:T.DoubleSide})
const environment={value:null},late={value:0}
finish.onBeforeCompile=s=>{
 s.vertexShader='attribute float track;flat varying float car;attribute float finish;attribute float wheel;attribute float twist;varying float vCoat;\n'+s.vertexShader
 .replace('#include <color_vertex>','#include <color_vertex>\ncar=track;vCoat=finish;\n'+lines)
 .replace('#include <begin_vertex>',`#include <begin_vertex>
   if(abs(wheel)>0.1){
    vec2 hub=vec2(wheel,hubHeight);
    float sn=sin(twist),cs=cos(twist);
    transformed.xy=hub+mat2(cs,-sn,sn,cs)*(position.xy-hub);
   }`)
 s.vertexShader='attribute float hubHeight;\n'+s.vertexShader
 s.uniforms.horizon=environment;s.uniforms.late=late;s.uniforms.dusk=u.clock;
 s.fragmentShader='flat varying float car;uniform vec4 dusk;varying float vCoat;uniform sampler2D horizon;uniform float late;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
  if(vCoat<1.5||abs(vCoat-19.)<.1||abs(vCoat-11.)<.1){
   vec3 N=inverseTransformDirection(normal,viewMatrix);
   vec3 E=inverseTransformDirection(normalize(-vViewPosition),viewMatrix);
   vec3 R=reflect(E,N);
   float f=pow(max(.0,1.-abs(dot(N,E))),3.);
   vec3 rx=dFdx(R),ry=dFdy(R);
   float footprint=min(.099,.25*(dot(rx,rx)+dot(ry,ry)));
   float smoothness=1./(1.+89.*footprint);
   vec2 pt=vec2(fract(atan(R.z,R.x)*.159155+.5-.285),.5+asin(clamp(R.y,-1.,1.))*.31831);
   vec3 panorama=texture2D(horizon,pt,.68).rgb;
   vec3 tint=mix(vec3(.76,.87,.98),vec3(1.,.65,.41),late);
   vec3 sun=normalize(mix(vec3(.58,1.,.716),vec3(-.58,.33,.49),late));
   vec3 reflection=mix(vec3(.022,.032,.04),panorama*tint*(1.-.761*dusk.x),smoothstep(-.36,.4,R.y));
   reflection+=vec3(.17,.175,.18)*exp(-20.*abs(R.y-.21));
   reflection+=tint*pow(clamp(dot(R,sun),.0,1.),155.*smoothness)*1.26*smoothness*(1.-.91*dusk.x);
   if(vCoat>.5)outgoingLight=mix(outgoingLight*.57,reflection*vec3(.64,.79,.93),.36+.51*f);
   else outgoingLight=mix(outgoingLight*.89,reflection,.11+.45*f);
  }
  if(abs(vCoat-4.)<.1||abs(vCoat-15.)<.1)outgoingLight+=diffuseColor.rgb*.16;
  if(abs(vCoat-5.)<.1)outgoingLight*=.61;
  if(abs(vCoat-13.)<.1)outgoingLight+=vec3(.46,.19,.015);
  float on=min(1.,dusk.x);
  if(abs(vCoat-15.)<.1)outgoingLight+=on*vec3(1.94,2.11,2.49);
  if(abs(vCoat-5.)<.1)outgoingLight+=on*vec3(.681,.756,.882);
  if(abs(vCoat-4.)<.1)outgoingLight+=on*vec3(1.284,.038,.006);
  if(abs(vCoat-7.)<.1)outgoingLight+=vec3(.012,.046,.059)*dusk.x;
  #include <opaque_fragment>`).replace('#include <dithering_fragment>','#include <dithering_fragment>\n gl_FragColor.a=car;')
}
const tint=['edeee9','ced6d5','eeeae3','888f97','d8d8d5','253446','f6f6f3','344554','a54539','92b7af','42444e','1f2834','5e717e','597991','eee7df','403d3e'].map(c=>new T.Color('#'+c))
function batch(kind,lod){
 const spec=specs[kind],raw=coachwork(kind,spec,lod),geo=new T.BufferGeometry(),cap=192
 for(const name in raw.attributes)geo.setAttribute(name,raw.attributes[name])
 geo.setIndex(raw.index)
 const p=geo.attributes.position,n=p.count,a=spec[0]*.5,r=spec[4]
 let [u,v]=(kind===1?[-.654,.642]:kind===4?[-.545,.57]:kind===5?[-.548,.718]:kind===6?[-.618,.622]:[-.621,.63]).map(f=>f*a)
 if(kind>=7){v=a-[.885,.96,.73][kind-7];u=v-[2.92,2.92,2.50][kind-7]}
 const wheels=new Float32Array(n),height=new Float32Array(n).fill((kind>=7?1.004:1.014)*r)
 if(lod===2)for(let i=0;i<n;i++){
  const center=p.getX(i)<0?u:v
  if(Math.abs(p.getZ(i))>spec[1]*.335&&Math.hypot(p.getX(i)-center,p.getY(i)-height[i])<.707*r)wheels[i]=center
 }
 const axle=new T.InterleavedBuffer(new Float32Array(n*2),2)
 for(let i=0;i<n;i++){axle.array[i*2]=wheels[i];axle.array[i*2+1]=height[i]}
 geo.setAttribute('wheel',new T.InterleavedBufferAttribute(axle,1,0))
 geo.setAttribute('hubHeight',new T.InterleavedBufferAttribute(axle,1,1))
 geo.setAttribute('track',new T.InstancedBufferAttribute(new Float32Array(cap),1).setUsage(T.DynamicDrawUsage))
 geo.setAttribute('twist',new T.InstancedBufferAttribute(new Float32Array(cap),1))
 const mesh=new T.InstancedMesh(geo,finish,cap)
 mesh.name='校园车流 · '+kind+' · '+lod;mesh.receiveShadow=true;mesh.count=0
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false
 return mesh
}
export function fleet(group,shade,scene){
 const sky=scene.children.find(o=>o.material?.uniforms?.env?.value?.isTexture)
 const beams=lamps(group)
 environment.value=scene.userData.horizonTexture||sky?.material.uniforms.env.value||scene.background
 const groups=new Map(),obj=new T.Object3D(),cyan=new T.Color('#55b8bf'),cab=new T.Color('#2185b9')
 return {
  reset(){beams.reset();late.value=u.tint.value;for(let m of groups.values())m.count=0},
  put(vehicle,kind,idx,dist,x,y,z,yaw,grade,t){
   let lod=dist<61?2:dist<145?1:0,key=kind+lod*10
   if(!groups.has(key)){let m=batch(kind,lod);group.add(m);groups.set(key,m)}
   const m=groups.get(key),k=m.count
   if(k===m.instanceMatrix.count)return
   const [L,W,H,B,R]=specs[kind]
   beams.add(L,W,H,dist,x,y,z,yaw,grade)
   obj.position.set(x,y,z);obj.rotation.set(0,yaw,grade,'YXZ');obj.updateMatrix()
   m.geometry.attributes.track.setX(k,trafficKey(vehicle,obj.matrix,dist,lod))
   m.setMatrixAt(k,obj.matrix);m.setColorAt(k,kind===4?cyan:kind===2?cab:tint[idx%tint.length])
   m.geometry.attributes.twist.setX(k,t/R%(2*Math.PI));m.count++
   if(dist<246){
    shade(x,y+.051,z,L*1.25,W*1.32,yaw,grade)
    let dx=H*(late.value?.55:-.34),dz=H*(late.value?-.5:-.39)
    const u=dx*Math.cos(yaw)-dz*Math.sin(yaw),v=dx*Math.sin(yaw)+dz*Math.cos(yaw)
    shade(x+dx,y+.053+grade*u,z+dz,L*1.06+Math.abs(u)*1.37,W*1.16+Math.abs(v)*1.66,yaw,grade)
   }
  },
  flush(){beams.flush();for(let m of groups.values()){
   m.visible=!!m.count
   if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.geometry.attributes.twist.needsUpdate=true;m.geometry.attributes.track.needsUpdate=true}
  }}
 }
}
