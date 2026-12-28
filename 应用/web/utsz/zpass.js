import * as T from 'three'
const depth=new T.ShaderMaterial({
 side:T.DoubleSide,colorWrite:false,blending:T.NoBlending,
 vertexShader:`attribute float offsetCode;
 void main(){
  #include <begin_vertex>
  #include <project_vertex>
  #ifdef USE_REVERSEDEPTHBUF
   gl_Position.z+=(offsetCode*255.-18.)*1.27e-7*max(abs(gl_Position.z),.0001);
  #else
   gl_Position.z-=(offsetCode*255.-18.)*2.7e-8*gl_Position.w;
  #endif
 }`,
 fragmentShader:'void main(){gl_FragColor=vec4(1.);}'
})
export function coverPass(scene,buildings){
 const nodes=[]
 const thresholds=[65536,16384,4096,625,144,16,4]
 for(let o of buildings){
  if(o.userData.k!==0)continue
  const g=o.geometry,p=g.attributes.position.array,i=g.index.array
  const bins=thresholds.map(()=>[])
  const end=new Uint32Array(bins.length)
  for(let k=0;k<i.length;k+=3){
   const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3
   const x1=p[b]-p[a],y1=p[b+1]-p[a+1],z1=p[b+2]-p[a+2]
   const x2=p[c]-p[a],y2=p[c+1]-p[a+1],z2=p[c+2]-p[a+2]
   const area4=(y1*z2-y2*z1)**2+(x1*z2-x2*z1)**2+(x1*y2-x2*y1)**2
   if(area4<=4)continue
   let rank=0
   while(rank<6&&area4<=thresholds[rank])rank++
   bins[rank].push(i[k],i[k+1],i[k+2])
  }
  let size=0
  for(let b=0;b<bins.length;b++){size+=bins[b].length;end[b]=size}
  if(!size)continue
  const index=new i.constructor(size)
  let offset=0
  for(const part of bins){index.set(part,offset);offset+=part.length}
  const q=new T.BufferGeometry(),off=g.attributes.profile
  q.setAttribute('position',g.attributes.position)
  q.setAttribute('offsetCode',new T.InterleavedBufferAttribute(off.data,1,off.offset+1,off.normalized))
  q.setIndex(new T.BufferAttribute(index,1))
  q.boundingBox=g.boundingBox;q.boundingSphere=g.boundingSphere
  const m=new T.Mesh(q,depth)
  m.matrixAutoUpdate=false;m.renderOrder=-600;m.name='实体轮廓'
  m.raycast=()=>{}
  scene.add(m)
  nodes.push({source:o,m,end})
 }
 const flags=new URLSearchParams(location.search)
 const requested=!flags.has('noCover')
 const factor=Number(flags.get('prepass')??540)
 return function update(inside,eye,height){
   const on=requested&&!inside
   const relative=Math.max(1,height*.5*eye.projectionMatrix.elements[5])
   const scale=factor/(relative*relative)
   for(const {source,m,end}of nodes){
     if(!on||!source.visible||!source.geometry.drawRange.count){m.visible=false;continue}
     const g=m.geometry,b=g.boundingSphere
     const reach=Math.max(g.boundingBox.distanceToPoint(eye.position),b.center.distanceTo(eye.position)-.6*b.radius)
     const min=scale*reach*reach
     const rank=factor===0?4:min<1.6?6:min<3.6?5:min<9?4:min<21?3:min<49?2:min<98?1:0
     g.drawRange.count=end[rank]
     m.visible=!!end[rank]
   }
 }
}
