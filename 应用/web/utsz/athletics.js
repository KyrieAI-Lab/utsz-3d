import * as T from 'three'
import {u} from './view/lighting.js'
const vec=(...v)=>new T.Vector3(...v)
export function floodlights(scene){
 const rails=[[283.1392,653.7277,288.9963,649.8397],
  [285.5527,811.3896,291.526,815.0964],[386.734,648.3436,392.7073,652.0504],
  [389.2637,813.6003,395.1208,809.7123]]
 const p=[],n=[],c=[],lamp=[]
 const face=(pts,col,L=0)=>{
   const N=vec().crossVectors(pts[1].clone().sub(pts[0]),pts[2].clone().sub(pts[0])).normalize()
   const rgb=new T.Color(col)
   for(let j=2;j<pts.length;j++)for(let v of [pts[0],pts[j-1],pts[j]]){
    p.push(...v);n.push(...N);c.push(...rgb);lamp.push(L)
   }
 }
 const ring=(z,x,y,k)=>{
   const corners=[[-x+k,-y],[x-k,-y],[x,-y+k],[x,y-k],[x-k,y],[-x+k,y],[-x,y-k],[-x,-y+k]]
   return corners.map(([u,v])=>vec(u,v,z))
 }
 const tube=(a,b,col,L=0)=>{for(let j=0;j<a.length;j++){
    let k=(j+1)%a.length
    face([a[j],a[k],b[k],b[j]],col,L)
 }}
 const core=ring(-.183,.19,.126,.042),shell=ring(.111,.322,.237,.054)
 const seal=ring(.121,.293,.206,.051),glass=ring(.075,.248,.174,.039)
 face(core.slice().reverse(),0x3c484e)
 tube(core,shell,0x516165)
 tube(shell,seal,0x212e36)
 tube(seal,glass,0xb4c5c9,.28)
 face(glass,0xdbe4e7,1.)
 const g=new T.BufferGeometry()
 for(const [key,vs,w]of [['position',p,3],['normal',n,3],['color',c,3],['litRim',lamp,1]])g.setAttribute(key,new T.Float32BufferAttribute(vs,w))
 const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:38,specular:0x192533})
 mat.onBeforeCompile=s=>{
   s.uniforms.floodNight=u.clock
   s.vertexShader='attribute float litRim;varying float strength;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstrength=litRim;')
   s.fragmentShader='varying float strength;uniform vec4 floodNight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float faceLight=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float throwLight=mix(.19,1.,smoothstep(.18,.83,faceLight));
    outgoingLight=outgoingLight*(1.-.52*strength)+vec3(2.14,2.46,2.69)*throwLight*strength*smoothstep(.14,.61,floodNight.x);
    #include <opaque_fragment>`)
 }
 const mesh=new T.InstancedMesh(g,mat,200),frame=new T.Matrix4(),y=vec(0,1,0)
 mesh.name='大学城体育场 · 四座塔灯和分层反射器'
 let j=0
 for(const [a,b,x,z]of rails){
   const v=vec(a,57.5,b),w=vec(x,57.5,z),side=w.clone().sub(v).normalize(),front=vec().crossVectors(side,y)
   if(front.dot(vec(339.13,0,731.72).sub(v))<0)front.negate()
   for(let h=0;h<5;h++)for(let k=0;k<10;k++){
     const point=v.clone().lerp(w,(k+.5)/10).addScaledVector(front,.215)
     point.y+=h*1.0225
     const target=front.clone().addScaledVector(side,(k-4.5)*.084).addScaledVector(y,-.546+h*.052).normalize()
     const right=vec().crossVectors(y,target).normalize(),up=vec().crossVectors(target,right)
     mesh.setMatrixAt(j++,frame.makeBasis(right,up,target).setPosition(point))
   }
 }
 mesh.computeBoundingSphere();scene.add(mesh)
}
