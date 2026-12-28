import * as T from 'three'
const PI=Math.PI,TAU=2*PI, V=(...a)=>new T.Vector3(...a)
const A=55.66*PI/180,C=Math.cos(A),S=Math.sin(A),desk=.318,turf=.421,mid=68.93
const world=([u,h,v])=>[-376.34+u*C+v*S,23.8+h,887.30-u*S+v*C].map(k=>+k.toFixed(4))
export function hitplaza(scene,height){
 let state=213421
 const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const pick=a=>a[Math.floor(rand()*a.length)]
 const root=new T.Group(),near=new T.Group()
 root.name='哈工大 · 主楼前草坪与两翼步行庭院'
 const brown=0x6a5242, basalt=0x646564,stone=0xcec8b7,brass=0xbd955a,graphite=0x344044,pale=0xe9e5d7
 function texture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c);t.anisotropy=8;t.colorSpace=T.SRGBColorSpace
  t.wrapS=t.wrapT=T.RepeatWrapping;return t
 }
 const paving=texture(1024,1024,(g,w,h)=>{
  g.fillStyle='#8d8c88';g.fillRect(0,0,w,h)
  for(let i=0;i<8;i++)for(let j=0;j<16;j++){
   const x=i*128,y=j*64
   g.fillStyle=pick(['#c9c8c0','#d0cdc8','#d5d1cc','#cac9c3','#cfccc7','#d0cfc7','#cccac7'])
   g.fillRect(x+.65,y+.65,127.2,63.2)
   g.fillStyle='rgba(255,255,255,.47)';g.fillRect(x+1,y+1,126,.8)
  }
  let dat=g.getImageData(0,0,w,h)
  for(let i=0;i<dat.data.length;i+=4){
   const p=(rand()-.5)*31+(rand()<.02?-31:0)
   for(let j=0;j<3;j++)dat.data[i+j]+=p
  }
  g.putImageData(dat,0,0)
 })
 const lawn=texture(2048,2048,(g,w,h)=>{
  const d=g.createImageData(w,h)
  for(let i=0;i<w*h;i++){
   const x=(i%w)/w-.5,z=(i/w|0)/h-.5,edge=Math.max(0,4.3*(Math.hypot(x,z)-.31))
   let k=7*Math.sin(9*x+4*z)+4*Math.cos(26*z-15*x)+3*Math.sin(15*x-48*z)+3*Math.cos(82*x+51*z)
   k+=5*Math.sin(123*z)+3*Math.sin(580*z+6*x)+2.5*Math.sin(78*x)
   k+=26*(rand()-.5)+15*(rand()-.5)-edge*16
   d.data[4*i]=128+k;d.data[4*i+1]=166+k;d.data[4*i+2]=64+k*.64;d.data[4*i+3]=255
  }
  g.putImageData(d,0,0)
  for(let i=0;i<61000;i++){
   const x=w*rand(),y=h*rand(),s=.8+rand()*2
   g.fillStyle=rand()<.52?'rgba(42,75,14,.36)':'rgba(240,235,134,.44)'
   g.fillRect(x,y,s*.56,s)
  }
 })
 const fall=texture(128,128,g=>{
  let f=g.createRadialGradient(64,64,0,64,64,64)
  for(const [x,c] of [[0,'#0e190ce7'],[.43,'#192518ab'],[.71,'#2d362954'],[1,'#262e2700']])f.addColorStop(x,c)
  g.fillStyle=f;g.fillRect(0,0,128,128)
 })
 const solid=opts=>new T.MeshPhongMaterial({shininess:16,specular:0x161818,...opts})
 const M={
  wall:solid(),pave:solid({map:paving}),grass:solid({map:lawn,shininess:7,specular:0x060708}),
  leaf:solid({side:T.DoubleSide,shininess:15,specular:0x101c09}),
  steel:new T.MeshStandardMaterial({envMap:scene.background,metalness:.62,roughness:.33}),
  art:new T.MeshStandardMaterial({envMap:scene.background,metalness:.73,roughness:.196,envMapIntensity:1.52}),
  ao:new T.MeshBasicMaterial({map:fall,transparent:true,opacity:.61,depthWrite:false}),
  lit:new T.MeshBasicMaterial()
 }
 const G={block:new T.BoxGeometry(),rod:new T.CylinderGeometry(.5,.5,1,9),disc:new T.CylinderGeometry(.5,.5,1,32),orb:new T.SphereGeometry(.5,32,24),plane:new T.PlaneGeometry(),leaf:new T.PlaneGeometry(1,1,2,3),shrub:new T.IcosahedronGeometry(.5,1),petal:new T.IcosahedronGeometry(.5,0)}
 const leaf=G.leaf.attributes.position
 for(let j=0;j<leaf.count;j++){
  let x=leaf.getX(j),t=leaf.getY(j)+.5
  leaf.setXYZ(j,x*Math.sin(t*PI)**.63,t,t*t*.79-x*x*.43)
 }
 G.leaf.computeVertexNormals()
 const shrub=G.shrub.attributes.position
 for(let i=0;i<shrub.count;i++){
  let x=shrub.getX(i),y=shrub.getY(i),z=shrub.getZ(i)
  const s=.96+.09*Math.sin(29*x+14*y)*Math.sin(27*z-12*x)
  shrub.setXYZ(i,x*s,y*s,z*s)
 }
 const q=new T.Object3D(),B=new Map(),up=V(0,1,0)
 function inst(type,m,x,y,z,w,h,t,col,a=0,b=0,r=0,fine=false,rot=null){
  const key=type+' '+m+(fine?' small':'')
  let batch=B.get(key)
  if(!batch){batch={type,m,fine,t:[],c:[]};B.set(key,batch)}
  q.position.set(x,y,z);q.scale.set(w,h,t)
  if(rot)q.quaternion.copy(rot);else q.rotation.set(b,a,r,'YXZ')
  q.updateMatrix();batch.t.push(q.matrix.clone());batch.c.push(col)
 }
 const box=(x,y,z,w,h,t,c,m='wall',a=0)=>inst('block',m,x,y,z,w,h,t,c,a)
 const disc=(x,y,z,r,h,c,m='wall')=>inst('disc',m,x,y,z,r,h,r,c)
 const rod=(x,y,z,r,h,c,m='steel')=>inst('rod',m,x,y,z,r,h,r,c)
 const shade=(x,y,z,w,t,a=0)=>inst('plane','ao',x,y+.014,z,w,t,1,0xffffff,a,-PI/2)
 function bar(from,to,w,c,m='steel'){
  const v=V(...to).sub(V(...from)),p=V(...from).lerp(V(...to),.5)
  inst('rod',m,p.x,p.y,p.z,w,v.length(),w,c,0,0,0,false,new T.Quaternion().setFromUnitVectors(up,v.normalize()))
 }
 function bed(x,y,z,w,t){
  shade(x,y,z,w+1.61,t+1.5)
  box(x,y+.097,z,w,.189,t,basalt)
  box(x,y+.189,z,w+.043,.12,t+.041,stone)
  box(x,y+.257,z,w-.29,.033,t-.29,0x68553b)
 }
 function bush(x,y,z,r,flower=false){
  const c=pick([0x3b672e,0x365831,0x467532,0x365e28,0x52732a,0x61873d])
  inst('shrub','wall',x,y+r*.227,z,r*.965,r*.654,r*.87,c,TAU*rand(),.123*rand(),.17*rand())
  for(let j=0;j<24;j++){
   const a=2.4*j+rand()*.31,m=Math.sqrt(rand()),s=Math.sin(a),k=Math.cos(a),ht=Math.sqrt(1-m*m)*.32+.20
   const u=x+.387*r*m*s,v=z+.36*r*m*k
   inst('leaf','leaf',u,y+r*(ht-.09),v,r*(.107+rand()*.14),r*(.121+rand()*.20),r*.13,pick([0x6f973d,0x4d832d,0x507c35,0x8d9f4a,0x406b30]),a,rand()*.97,rand()*.31,true)
   if(flower&&j%3===0)inst('petal','leaf',u,y+r*(ht+.12),v,.118*r,.092*r,.126*r,pick([0xdb3770,0xef5482,0xb73854,0xf99fbb]),a,.68,0,true)
  }
 }
 function seat(x,z,yaw=0,n=2.46){
  const pos=(u,v)=>[x+u*Math.cos(yaw)+v*Math.sin(yaw),z-u*Math.sin(yaw)+v*Math.cos(yaw)]
  const seg=(u,v,h,w,ht,t,col,m='wall')=>{let [a,b]=pos(u,v);box(a,desk+h,b,w,ht,t,col,m,yaw)}
  shade(x,desk,z,n+1.1,1.33,yaw)
  for(let s of [-1,1]){
   seg(s*n*.39,0,.218,.156,.421,.494,graphite,'steel')
   seg(s*n*.39,-.216,.592,.056,.512,.048,graphite,'steel')
   seg(s*n*.39,0,.61,.057,.041,.481,graphite,'steel')
   seg(s*n*.39,.22,.527,.057,.17,.057,graphite,'steel')
  }
  for(let j=0;j<6;j++)seg(0,j*.087-.213,.447,n,.047,.073,j%3===0?0xb67540:0x965934)
  for(let j=0;j<3;j++)seg(0,-.173,.597+j*.106,n,.088,.046,0xa4673d)
 }
 function lights(x,z){
  shade(x,desk,z,.89,.78)
  disc(x,.398,z,.395,.142,graphite);rod(x,2.787,z,.079,4.927,graphite)
  rod(x,.917,z,.153,1.22,graphite);disc(x,5.23,z,.552,.091,graphite)
  disc(x,5.138,z,.447,.1,0xffefc9,'lit');rod(x,4.978,z,.122,.287,graphite)
 }
 function graniteSlab(x,z,w,d){
  let g=new T.BoxGeometry(w,.393,d),uv=g.attributes.uv
  for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*w/7.68,uv.getY(k)*d/7.68)
  const slab=new T.Mesh(g,M.pave);slab.receiveShadow=true;slab.position.set(x,desk-.1965,z);root.add(slab)
 }
 graniteSlab(1.81,73.283,83.54,103.78)
 for(let i=0;i<2;i++)box(1.81,.082,125.46+i*.47,83.54,.22-.135*i,.528,stone)
 for(let s of [-1,1]){
  for(let x of [32.712,33.138,37.18,37.616])box(s*x,desk+.007,73.21,.155,.022,103.61,0x817e75)
  if(s===1)for(let z of [22.046,25.085,112.38,121.0,124.44])box(1.81,desk+.014,z,83.51,.022,.186,0x908a7d)
  for(let j=0;j<21;j++)box(s*35.11,desk+.004,26.61+j*4.8,8.48,.013,.073,0x9a9585)
  for(let i=0;i<=8;i++){
   let u=s*(2.32+i*3.58)
   for(let p of [-.123,.123]){
    box(u+p,desk+.011,117.68,.097,.018,14.83,0x827f76)
    box(u+p,desk+.011,26.96,.097,.018,10.884,0x827f76)
   }
  }
  for(let z of [26.6,42,57.4,72.8,88.2,103.6,119]){
   lights(s*38.89,z)
   box(s*38.88,desk+.008,z+1.04,.486,.016,.908,graphite)
   for(let j=0;j<10;j++)box(s*38.88,desk+.023,z+.643+j*.088,.452,.021,.027,basalt,'steel')
  }
 }
 const green=new T.CircleGeometry(1,176);green.rotateX(-PI/2)
 const grass=new T.Mesh(green,M.grass);grass.scale.set(29.68,1,41.79);grass.position.set(0,turf,mid);grass.receiveShadow=true;root.add(grass)
 function ellipse(rx,rz,y,w,h,col){
  let pos=[],colours=[],inds=[]
  for(let j=0;j<240;j++){
   const a=j*TAU/240,b=(j+.994)*TAU/240,k=pos.length/3,cc=new T.Color(col).multiplyScalar(.93+.135*rand())
   for(let t of [a,b])for(let r of [-1,1])for(let u of [0,1]){
    pos.push((rx+r*w*.5)*Math.cos(t),y+h*u,(rz+r*w*.5)*Math.sin(t)+mid)
    colours.push(cc.r,cc.g,cc.b)
   }
   for(let [a0,a1]of [[0,1],[1,3],[3,2],[2,0]])inds.push(k+a0,k+a1,k+a1+4,k+a0,k+a1+4,k+a0+4)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colours,3));g.setIndex(inds);g.computeVertexNormals()
  const ring=new T.Mesh(g,solid({vertexColors:true,side:T.DoubleSide,flatShading:true}));ring.receiveShadow=true;root.add(ring)
 }
 ellipse(29.73,41.824,.25,.239,.229,0xe2dfce);ellipse(30.045,42.13,.281,.327,.063,0x767a72);ellipse(31.73,43.67,.312,.158,.029,0x898783)
 const trees=[[19,28],[26,30],[24.7,37.5],[17.8,42],[21.5,50],[23.5,59],[24.4,mid],[23.5,79],[21.5,88],[17.8,96],[23.3,104.7],[27.5,111],[23.1,117.5],[30.6,121],[30,24.5],[37,24.5],[42,31]]
 for(let s of [-1,1]){
  for(let [u,v] of trees){
   const x=s*u,green=(u/29.72)**2+((v-mid)/41.82)**2<.99,y=green?turf:desk
   if(u===42&&s===-1){
    const [xx,,zz]=world([x,0,v]),base=height(xx,zz)-23.8
    disc(x,(base+desk)*.5,v,2.135,desk-base+.02,basalt)
   }
   disc(x,y+.021,v,2.04,.041,green?0x80865b:basalt)
   disc(x,y+.051,v,1.76,.047,0x51412a)
   shade(x,y+.015,v,5.87,5.43)
   for(let j=0;j<3;j++){
    const a=j*TAU/3+.47
    bar([x+.97*Math.sin(a),y,v+.97*Math.cos(a)],[x+.097*Math.sin(a),y+2.45,v+.097*Math.cos(a)],.047,0x83785b)
   }
   for(let j=0;j<18;j++){
    let a=j*2.4,w=.37+.49*rand()
    inst('leaf','leaf',x+w*Math.sin(a),y+.071,v+w*Math.cos(a),.113,.24+rand()*.21,.128,0x507832,a,.43,0,true)
   }
  }
  for(let j=0;j<85;j++){
   const t=(j-42)/42,v=mid+t*26.4,x=s*(28.82*Math.sqrt(1-((v-mid)/40.9)**2)-.47*(1+Math.sin(t*11)))
   if(j%21<3)continue
   shade(x,turf,v,2.64,2.84)
   bush(x,turf,v,.54+rand()*.48,j%23<8)
   bush(x-s*.49,turf,v+.216,.36+rand()*.34,j%23<4)
  }
  for(let [x,z,w,t]of [[22.71,30.99,12.57,5.49],[30.05,34.71,3.52,8.49],[27.71,111.86,6.538,13.17],[22.21,116.49,4.63,6.13],[25.56,101.95,4.883,6.45],[30.09,120.74,3.26,4.612]]){
   bed(s*x,desk,z,w,t)
   for(let i=0;i<Math.floor(w*.89);i++)for(let j=0;j<Math.floor(t*.97);j++){
    let u=x-w/2+.71+i*1.09+rand()*.15,v=z-t*.5+.733+j*.971
    bush(u*s,.561,v,.93+rand()*.534,j===0||i%7===2)
   }
  }
  for(let [u,v]of [[23.1,35.37],[24.32,107.09],[24.36,121.39],[31.54,42.68],[31.55,97.86]])seat(s*u,v,v>119?PI:v<36?0:-s*PI/2,2.686)
  const outer=s>0?42.08:39.124
  const width=s===1?4.66:3.21,edge=s===1?43.57:39.948
  for(let j=0;j<4;j++){
    const v=44.313+16.1*j,u=s*(edge+width*.5)
    graniteSlab(u,v,width,16.082)
    bed(u,desk,v-.85,width-.224,12.02)
    for(let k=0;k<10;k++)for(let row=0;row<2;row++){
     const x=u+s*(row-.5)*width*.415,z=v-5.613+1.079*k+rand()*.21
     bush(x,.554,z,row===0?1.34+rand()*.24:1.87+rand()*.63,row===0&&k%7===0)
    }
  }
  {
    const x=s*31.92,z=18.91
    graniteSlab(x,18.913,11,4.941)
    bed(x,desk,z,7.865,2.329)
    for(let k=0;k<7;k++)bush(x-3.225+k*1.093,.555,z,1.13+rand()*.515,k%3===0)
  }
  for(let j=0;j<5;j++){
   let z=46.86+j*11.567,x=s*outer
   bed(x,desk,z,1.46,7.99)
   for(let k=0;k<8;k++)bush(x,.56,z-3.431+.967*k,1.059+rand()*.371,k%5===0)
   seat(x-s*1.06,z,-s*PI/2,3.405)
   const tx=x-s*.58,v=z+4.637
   box(tx,.786,v,.41,.9,.84,graphite,'steel');box(tx,1.245,v,.523,.06,.876,basalt)
   for(let q of [-1,1])box(tx-s*.215,.832,v+q*.196,.025,.72,.348,q===1?0x4d7167:0x486276)
   shade(tx,desk,v,1.57,1.76)
  }
 }
 const display=103.785
 box(0,turf+.143,display,8.29,.286,.855,pale)
 shade(0,turf,display,11.09,2.044)
 function glyph(ch,x,w,clr){
  const tex=texture(192,192,(g,w,h)=>{
   g.fillStyle='#fff';g.font='900 165px "Microsoft YaHei", sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(ch,w/2,90,188)
  })
  const face=new T.Mesh(G.plane,new T.MeshPhongMaterial({map:tex,color:clr,alphaTest:.43,side:T.DoubleSide}))
  face.position.set(x,1.443,display+.169);face.scale.set(w,1.845,1)
  const rear=face.clone();rear.position.z=display-.169;root.add(face,rear)
  const px=tex.image.getContext('2d').getImageData(0,0,192,192).data
  let pts=[],last=0
  for(let v=0;v<192;v++)for(let u=0;u<192;u++)if(px[(u+v*192)*4+3]>172)last=v+1
  const centerY=turf+.279-(.5-last/192)*1.845
  rear.position.y=face.position.y=centerY
  function line(a,b,c,d){
   const x=w*(a/192-.5),y=1.845*(.5-b/192),u=w*(c/192-.5),v=1.845*(.5-d/192)
   pts.push(x,y,-.167,x,y,.167,u,v,.167,x,y,-.167,u,v,.167,u,v,-.167)
  }
  const on=(x,y)=>x>=0&&y>=0&&x<192&&y<192&&px[4*(x+y*192)+3]>127
  for(let j=0;j<192;j++)for(let i=0;i<192;i++)if(on(i,j)){
   if(!on(i-1,j))line(i,j,i,j+1)
   if(!on(i+1,j))line(i+1,j,i+1,j+1)
   if(!on(i,j-1))line(i,j,i+1,j)
   if(!on(i,j+1))line(i,j+1,i+1,j+1)
  }
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals()
  let side=new T.Mesh(g,solid({color:clr,side:T.DoubleSide}));side.position.set(x,centerY,display);side.castShadow=true
  root.add(side);face.castShadow=true;rear.castShadow=true
 }
 Array.from('@哈工大人').forEach((ch,i)=>glyph(ch,(i-2)*1.61,1.758,i===0?0xdc1933:0xfffefa))
 for(let s of [-1,1])for(let [x,z,d,c]of [[12.061,95.87,1.763,0x1b998d],[14.72,86.93,1.787,0x14a2b4],[14.167,63.44,1.451,0x44aaac],[12,55.91,2.0,0x17a1b7]]){
  shade(s*x,turf,z,d*2,d*1.57)
  if(z<57)inst('block','art',s*x,turf+1.69,z,d,d,d,c,.53,.767,.65)
  else inst('orb','art',s*x,turf+d*.485,z,d,d,d,c)
 }
 for(const {type,m,fine,t,c} of B.values()){
  const node=new T.InstancedMesh(G[type],M[m],t.length),color=new T.Color()
  for(let j=0;j<t.length;j++){node.setMatrixAt(j,t[j]);node.setColorAt(j,color.set(c[j]))}
  node.receiveShadow=m!=='ao';node.castShadow=!fine&&m!=='ao'
  node.computeBoundingSphere();(fine?near:root).add(node)
 }
 const lod=new T.LOD(),detail=new T.LOD()
 lod.position.fromArray(world([0,0,mid]));lod.rotation.y=A;root.position.z=-mid
 lod.addLevel(root,0);lod.addLevel(new T.Group(),991,.09)
 detail.position.z=mid;near.position.z=-mid;detail.addLevel(near,0);detail.addLevel(new T.Group(),177,.071);root.add(detail);scene.add(lod)
 const path=[[[1.8,48.5,169.46],[0,25.31,49.24]],[[-4.7,33.8,156.3],[1.5,21.4,42]],[[-7.24,18.21,145.9],[2.65,20.57,27.3]],[[-4.8,8.11,132.59],[0.65,24.27,14.7]],[[-1.32,3.38,121.64],[0.12,27.81,10]],[[0,1.875,114.3],[0,28.89,10]]].map(([e,a])=>[world(e),world(a)])
 return {name:'主楼前广场',fov:62,eye:path[0][0],aim:path[0][1],path}
}
