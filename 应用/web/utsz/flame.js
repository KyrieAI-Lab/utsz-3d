import * as T from 'three'
import {u} from './view/lighting.js'
const V=(...p)=>new T.Vector3(...p)
const pi=Math.PI,tau=pi*2,up=V(0,1,0)
export const noise=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
function pinnae(){
 const tex=document.createElement('canvas')
 tex.width=tex.height=1024
 const c=tex.getContext('2d'),r=noise(787),green=['#54752a','#719438','#709437','#437436','#4e7529','#a4bf62','#375c31']
 function leaf(x,y,w,h,a,t){
  c.fillStyle=t;c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fill()
 }
 function brush(i){
  const flowers=i>1
  c.save();c.translate((i%2)*512+256,Math.floor(i/2)*512+493)
  for(let j=0;j<8;j++){
   c.save();c.rotate((j-3.5)*.212+.06*r())
   let length=(354+120*r())*(1-.074*Math.abs(j-3.5))
   let drift=45*(r()-.5)
   c.lineWidth=4.;c.strokeStyle='#607139'
   c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(drift*.28,-length*.42,drift,-length);c.stroke()
   for(let n=0;n<13;n++){
    let k=(n+1)/14
    for(let s of [-1,1]){
     let y=-k*length+3*s,x=drift*k*k
     c.save();c.translate(x,y);c.rotate(s*(.68+r()*.41))
     let span=25+42*Math.sin(k*pi),l=10+3*r()
     c.beginPath();c.moveTo(0,0);c.lineTo(0,-span);c.lineWidth=1.45;c.stroke()
     let color=green[Math.floor(r()*7)]
     for(let n=0;n<6;n++){
      for(let j of [-1,1])leaf(j*l*.48,-(n+1)*span/6.6,l*(.456+r()*.329),2.96,-j*.58,color)
     }
     c.restore()
    }
   }
   c.restore()
  }
  if(flowers)for(let i=0;i<6;i++){
    const x=254*(r()-.5),y=-90-243*r()
    for(let j=0;j<13;j++){
     let u=x+(r()-.5)*91,v=y+(r()-.5)*93
     for(let b=0;b<5;b++){
      let a=b*tau/5+j*.4
      leaf(u+Math.sin(a)*9,v+Math.cos(a)*9,10+r()*5,6,pi*.5-a,['#ff5226','#e9511d','#bb2b1f','#ed3b12','#ff7326'][b])
     }
     leaf(u,v,4,4,0,'#ffbd54')
    }
  }
  c.restore()
 }
 for(let i=0;i<4;i++)brush(i)
 const t=new T.CanvasTexture(tex)
 t.anisotropy=4;t.colorSpace=T.SRGBColorSpace
 return t
}
let leaves,bark
export function flamboyant(seed,size,cameraClock,flowers=.2){
 const r=noise(seed),root=new T.Group()
 if(!leaves){
   const map=pinnae()
   leaves=new T.MeshLambertMaterial({map,side:T.DoubleSide,vertexColors:true,alphaTest:.23,alphaToCoverage:true,forceSinglePass:true,emissive:0x081508,emissiveIntensity:.375})
   Object.assign(leaves,{blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.ZeroFactor,blendEquationAlpha:T.AddEquation,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
   leaves.onBeforeCompile=s=>{
    s.uniforms.timer=cameraClock;s.uniforms.wind=u.wind
    s.vertexShader='attribute vec2 flutter;uniform float timer;uniform vec2 wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     float t=timer*(1.221+min(length(wind),4.)*.37);
     transformed.xz+=flutter.x*(sin(t+flutter.y)*.042+.018*sin(t*2.7+position.z))*vec2(.818,1.);
     transformed.y+=flutter.x*.021*sin(t*1.7+position.x+flutter.y*.23);
    `)
   }
   bark=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 }
 const pts=[],st=[],norm=[],col=[],wind=[],id=[]
 const b=[],bn=[],bc=[],bi=[]
 function branch(start,to,r1,r2,level){
  const a=to.clone().sub(start).normalize(),h=V().crossVectors(a,up).normalize(),k=V().crossVectors(a,h).normalize(),n=level<1?11:level<2?8:5
  const base=b.length/3
  for(let i=0;i<n;i++){
    let j=base+2*i,next=base+2*((i+1)%n)
    const vx=h.clone().multiplyScalar(Math.sin(i*tau/n)).addScaledVector(k,Math.cos(i*tau/n))
    let m=.72+.41*r(),scale=.94+.16*r()
    for(const [z,rad]of [[start,r1],[to,r2]]){
     b.push(...z.clone().addScaledVector(vx,rad*scale).toArray())
     bn.push(...vx.toArray());bc.push(.107*m,.069*m,.041*m)
    }
    bi.push(j,j+1,next+1,next+1,next,j)
  }
 }
 function spray(p,scale,heading,tilt,bloom){
  const X=V(Math.cos(heading),0,-Math.sin(heading)),Y=V(Math.sin(heading)*Math.cos(tilt),Math.sin(tilt),Math.cos(heading)*Math.cos(tilt))
  const light=V().crossVectors(Y,X).lerp(up,.39).normalize(),base=pts.length/3
  const atlas=(bloom?0:2)+(r()>.49?1:0),bias=r()*.37+.82,phase=r()*pi+heading
  for(const [x,y]of [[0,0],[0,1],[1,1],[1,0]]){
   const q=p.clone().addScaledVector(X,(x-.5)*scale*1.26).addScaledVector(Y,(y-.05)*scale)
   pts.push(...q.toArray());norm.push(...light.toArray());wind.push(y,phase)
   st.push(((atlas%2)+.02+x*.96)*.5,(Math.floor(atlas/2)+.02+y*.96)*.5)
   const tone=bias*(.78+y*.34)
   col.push(tone*.986,tone*.984,tone*.922)
  }
  id.push(base,base+1,base+2,base+2,base+3,base)
 }
 let p=V(0,-.22,0)
 for(let i=0;i<5;i++){
   const v=V(.23*Math.sin(i*.57),.47*(i+1),-.017*i)
   branch(p,v,.246-.013*i,.235-.013*i,0);p=v
 }
 for(let i=0;i<9;i++){
  const az=i*2.399+r()*.36
  let from=p.clone();from.y-=.41*r()
  const radius=1.47+r()*2.24
  const apex=V(Math.cos(az)*radius,5.58+r()*1.03-.26*radius,Math.sin(az)*radius)
  let joint=from.clone().lerp(apex,.426);joint.y+=.53*r()
  branch(from,joint,.13+r()*.037,.085,1);branch(joint,apex,.093,.042,1)
  for(let j=0;j<5;j++){
   const root=joint.clone().lerp(apex,j*.233)
   const d=az+(j%2?1:-1)*(.29+r()*1.43)
   const fork=root.clone().add(V(1.14*Math.cos(d),.78+r()*.746,1.14*Math.sin(d)))
   branch(root,fork,.047,.019,2)
   for(let k=0;k<4;k++){
    let ang=k*1.571+d+.27*r()
    const tip=fork.clone().add(V(.772*Math.cos(ang),.22+r()*.69,.772*Math.sin(ang)))
    branch(fork,tip,.018,.005,2)
    for(let m=0;m<5;m++){
     const s=ang+m*1.255
     spray(tip,.69+r()*.73,s,r()*1.402-.356,r()<flowers&&tip.y>5)
    }
   }
  }
 }
 for(const [points,normals,colors,index,leaf] of [[pts,norm,col,id,true],[b,bn,bc,bi,false]]){
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  if(leaf){g.setAttribute('uv',new T.Float32BufferAttribute(st,2));g.setAttribute('flutter',new T.Float32BufferAttribute(wind,2))}
  g.setIndex(index);g.computeBoundingSphere()
  const node=new T.Mesh(g,leaf?leaves:bark)
  node.receiveShadow=node.castShadow=true
  root.add(node)
 }
 root.scale.setScalar(size/8);root.rotation.y=r()*tau;root.name='凤凰木 · 复叶与花簇'
 return root
}
