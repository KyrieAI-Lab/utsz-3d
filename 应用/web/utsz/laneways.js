import * as T from 'three'
export async function laneways(scene){
 const [[parts,places],buf]=await Promise.all([fetch('./mesh/walk.json').then(r=>r.json()),fetch('./mesh/walk.bin.gz').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())])
 const g=new T.Group(),batches=[],items=new Map(),txt=new Map()
 g.name='校内步行网 · 花岗岩、砖铺与街具';scene.add(g)
 const paving=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1})
 paving.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 course;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n course=uv;')
  s.fragmentShader='varying vec2 course;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 k=course/vec2(.334,.641);k.x+=.5*mod(floor(k.y),2.);
   vec2 fw=max(vec2(.001),fwidth(course)/vec2(.334,.641)),t=abs(fract(k+.5)-.5);
   vec2 j=(1.-smoothstep(.009-.52*fw,.009+.52*fw,t))*(1.-smoothstep(.022,.38,fw));
   vec3 v=fract(vec3(floor(k),floor(k.y)+.4)*.1031);v+=dot(v,v.yxz+33.33);
   float shade=fract((v.x+v.y)*v.z);
   diffuseColor.rgb*=.965+.087*(shade-.53)*(1.-smoothstep(.08,.75,fw.y))-.401*max(j.x,j.y);
  `)
 }
 let start=0
 for(let [x,z,n] of parts){
  const geo=new T.BufferGeometry(),v=new Float32Array(buf,start,n*6),ib=new T.InterleavedBuffer(v,6),rgb=new Uint8Array(n*3)
  start+=24*n
  geo.setAttribute('position',new T.InterleavedBufferAttribute(ib,3,0));geo.setAttribute('uv',new T.InterleavedBufferAttribute(ib,2,3))
  for(let i=0;i<n;i++){let c=v[6*i+5];rgb[i*3]=255*((c>>16)/255)**2.2;rgb[i*3+1]=255*(((c>>8)&255)/255)**2.2;rgb[i*3+2]=255*((c&255)/255)**2.2}
  geo.setAttribute('color',new T.BufferAttribute(rgb,3,true));geo.computeVertexNormals();geo.computeBoundingSphere()
  let mesh=new T.Mesh(geo,paving);mesh.receiveShadow=true;g.add(mesh);batches.push([mesh,geo.boundingSphere,650])
 }
 let steel=new T.MeshPhongMaterial({shininess:30,specular:0x242822}),set=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,10)
 function add(geo,mat,M,col){
  let key=geo.uuid+mat.uuid
  if(!items.has(key))items.set(key,{geo,mat,list:[]})
  items.get(key).list.push([M,new T.Color(col)])
 }
 const english={'丽康路':'LIKANG RD','丽水路':'LISHUI RD','冬和路':'DONGHE RD','创业路':'CHUANGYE RD','南科一路':'NANKE 1ST RD','夏青路':'XIAQING RD','大学路':'DAXUE RD','学苑大道':'XUEYUAN AVE','平山二路':'PINGSHAN 2ND RD','惟品路':'WEIPIN RD','惟文路':'WEIWEN RD','惟新路':'WEIXIN RD','惟理路':'WEILI RD','春华路':'CHUNHUA RD','春园路':'CHUNYUAN RD','祥瑞二路':'XIANGRUI 2ND RD','秋实路':'QIUSHI RD'}
 function plate(label){
  if(txt.has(label))return txt.get(label)
  const c=document.createElement('canvas');c.width=1024;c.height=288
  const k=c.getContext('2d');k.fillStyle='#155983';k.fillRect(0,0,1024,288);k.strokeStyle='#f2eedb';k.lineWidth=10;k.strokeRect(9,9,1006,270)
  k.textAlign='center';k.font='600 138px Microsoft YaHei';k.fillStyle='#fffcf4';k.fillText(label.split('').join(' '),512,165)
  k.font='500 52px Arial';k.fillText(english[label]||'',512,243)
  const t=new T.CanvasTexture(c);t.anisotropy=8;t.colorSpace=T.SRGBColorSpace
  let m=new T.MeshLambertMaterial({map:t});txt.set(label,m);return m
 }
 const face=new T.PlaneGeometry(1,1)
 const areas=new Map()
 for(let o of places){const key=(Math.floor(o[0]/180)*1000+Math.floor(o[2]/180));if(!areas.has(key))areas.set(key,[]);areas.get(key).push(o)}
 let black=0x2d3c42,rail=0x455351,chestnut=0x9f6941
 for(const entries of areas.values()){
  items.clear()
  for(let [X,Y,Z,r,type,name]of entries){
   const base=new T.Matrix4().makeRotationY(r).setPosition(X,Y,Z)
   function at(x,h,z,w,l,d,theta=0){
    const s=new T.Matrix4().makeRotationY(theta);s.scale(new T.Vector3(w,l,d));s.setPosition(x,h,z)
    return base.clone().multiply(s)
   }
   function box(x,h,z,w,l,d,c){add(set,steel,at(x,h,z,w,l,d),c)}
   function post(x,h,z,r,l,c){add(cylinder,steel,at(x,h,z,r,l,r),c)}
   if(type===1){
    for(let q of [-.53,.53]){
     box(q,.14,0,.08,.61,.39,black);box(q,.57,-.205,.05,.49,.055,rail)
    }
    for(let k=0;k<6;k++)box(0,.451,k*.079-.2,1.47,.052,.069,k%2?0x855936:chestnut)
    for(let k=0;k<3;k++)box(0,.572+k*.098,-.19,1.46,.086,.037,0xa97549)
   }else if(type===2){
    post(0,.27,0,.059,.9,rail);post(0,.665,0,.068,.15,0xead6a4);post(0,.77,0,.084,.064,black)
    post(0,.09,0,.084,.267,black)
   }else if(type===3){
    post(0,1.15,0,.05,2.94,0x859291);post(0,.21,0,.078,.61,0x637073)
    box(0,2.533,0,1.806,.546,.079,rail)
    for(let d of [1,-1])add(face,plate(name),at(0,2.533,d*.041,1.777,.513,1,d===1?0:Math.PI),0xffffff)
    for(let y of [2.036,2.103,2.17])post(0,y,0,.054,.032,0xc9d3cf)
   }else{
    box(0,.305,0,.708,.85,.32,black);box(0,.975,0,.806,.064,.419,0x405454)
    for(let n of [-1,1]){
     box(.186*n,.774,0,.039,.374,.26,rail)
     box(.177*n,.691,.166,.307,.074,.012,n===1?0x2a9384:0x3579a5)
     for(let i=0;i<5;i++)box(.181*n-.12+.058*i,.367,.17,.045,.466,.026,i%2?chestnut:0xa87e4c)
    }
   }
  }
  for(let {geo,mat,list} of items.values()){
   const m=new T.InstancedMesh(geo,mat,list.length)
   for(let j=0;j<list.length;j++){m.setMatrixAt(j,list[j][0]);m.setColorAt(j,list[j][1])}
   m.receiveShadow=true;m.castShadow=true;m.computeBoundingSphere()
   g.add(m);batches.push([m,m.boundingSphere,176])
  }
 }
 return camera=>{let eye=camera.position;for(let [obj,s,r] of batches)obj.visible=s.center.distanceToSquared(eye)<(r+s.radius)**2}
}
