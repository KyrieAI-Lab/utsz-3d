import * as T from 'three'
import {u} from '../view/lighting.js'

export function lamps(group){
 const array=new T.InstancedInterleavedBuffer(new Float32Array(232*9),9).setUsage(T.DynamicDrawUsage)
 const p=[],f=[],ii=[]
 for(let s of [-1,1])for(let j of [0,1]){
  const i=p.length/3
  for(let [u,v] of [[0,-1],[1,-1],[1,1],[0,1]]){p.push(u,v,s);f.push(j)}
  ii.push(i,i+1,i+2,i,i+2,i+3)
 }
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ii);g.setAttribute('rear',new T.Float32BufferAttribute(f,1))
 for(let [name,dim,off]of [['scenePos',3,0],['spin',3,3],['body',3,6]])g.setAttribute(name,new T.InterleavedBufferAttribute(array,dim,off))
 const m=new T.ShaderMaterial({uniforms:{night:u.clock,road:u.base},depthWrite:false,transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,
 vertexShader:`
 attribute vec3 scenePos,spin,body;attribute float rear;
 varying vec3 coord;varying float weight;
 void main(){
   float h=body.z;
   float d=length(scenePos-cameraPosition);
   float z=position.z*body.y*.366;
   float extent=mix(10.91,3.43,rear);
   float a=position.x;
   float x=(body.x*.474+.18+a*extent)*(1.-2.*rear);
   float y=.061+spin.z*x;
   z+=position.y*(.591+a*1.76);
   z+=position.z*.83*a;
   vec3 point=scenePos+vec3(dot(vec2(x,z),spin.xy),y,dot(vec2(z,-x),spin.xy));
   gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
   coord=vec3(position.xy,rear);
   weight=(1.-smoothstep(68.,128.,d))*min(1.13,h);
 }`,
 fragmentShader:`
 uniform vec4 night,road;
 varying vec3 coord;varying float weight;
 void main(){
  float a=coord.x;
  float intensity=exp2(-7.3*coord.y*coord.y)*smoothstep(0.,.13,a)*(1.-smoothstep(.16,1.,a))*weight;
  vec3 beam=mix(vec3(.785,.85,1.),vec3(1.,.092,.018),coord.z);
  float strength=mix(.252,.126,coord.z)*night.x+road.x*.096;
  gl_FragColor=vec4(beam,intensity*strength);
 }`
 })
 const mesh=new T.Mesh(g,m);mesh.name='往来 · 路面近光';mesh.frustumCulled=false;mesh.renderOrder=4
 group.add(mesh)
 return {
  reset(){g.instanceCount=0;mesh.visible=(u.clock.value.x>.017||u.base.value.x>.046)},
  add(L,W,H,dist,x,y,z,yaw,grade){
   if(!mesh.visible||dist>131||g.instanceCount>=232)return
   array.array.set([x,y,z,Math.cos(yaw),Math.sin(yaw),Math.tan(grade),L,W,H],g.instanceCount++*9)
  },
  flush(){if(g.instanceCount)array.needsUpdate=true;else mesh.visible=false}
 }
}
