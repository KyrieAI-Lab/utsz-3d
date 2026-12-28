import * as T from 'three'
const PI=Math.PI, dark=0x293539, inox=0xbbc5c5, slate=0x345052, bronze=0xb7884d, stone=0xd9d7c9, oak=0xaa673d
export function architecture(scene,height){
 const shots=[],dummy=new T.Object3D(),B=new T.BoxGeometry(),C=new T.CylinderGeometry(.5,.5,1,12)
 const leafGeometry=new T.PlaneGeometry(1,1,3,5),lp=leafGeometry.attributes.position
 for(let j=0;j<lp.count;j++){
  let t=lp.getY(j)+.5,x=lp.getX(j)
  lp.setXYZ(j,x*Math.sin(PI*t)**.66,t,.4*t*t+.19*x*x)
 }
 leafGeometry.computeVertexNormals()
 function stamp(w,h,draw){
  let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return t
 }
 const falloff=stamp(128,128,g=>{
  let grad=g.createRadialGradient(64,64,1,64,64,64)
  grad.addColorStop(0,'#111111');grad.addColorStop(.52,'#12161c94');grad.addColorStop(1,'#13141a00')
  g.fillStyle=grad;g.fillRect(0,0,128,128)
 })
 const wood=stamp(512,128,(g,w,h)=>{
  g.fillStyle='#f5ede3';g.fillRect(0,0,w,h)
  for(let j=0;j<670;j++){
   let t=j*43.81%128
   g.strokeStyle='rgba(62,31,4,.071)';g.beginPath();g.moveTo(j%256-110,t)
   g.quadraticCurveTo(j%128+252,t+2*Math.cos(j*.27),j*18.8%610,t+2.2*Math.sin(j));g.stroke()
  }
 })
 const mat={
  body:new T.MeshPhongMaterial({specular:0x1d1c19,shininess:24}),
  metal:new T.MeshStandardMaterial({envMap:scene.background,metalness:.44,roughness:.32,envMapIntensity:.96}),
  wood:new T.MeshPhongMaterial({map:wood,specular:0x27251c,shininess:33}),
  lamp:new T.MeshBasicMaterial(),
  leaf:new T.MeshPhongMaterial({side:T.DoubleSide,specular:0x171d15}),
  shadow:new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:falloff,opacity:.61}),
  glass:new T.MeshBasicMaterial({transparent:true,opacity:.16,depthWrite:false})
 }
 function entrance(index,name,english,ox,oz,y,angle,d,eye,aim){
  const isLib=index===0,hit=index===1,ph=index===2
  const a=angle*PI/180,group=new T.Group(),batches=new Map(),c=Math.cos(a),s=Math.sin(a)
  const offset=ph?-8.232:0 // Three original PHBS bays to clear the courtyard tree.
  const pos=([u,h,v])=>[ox+c*(u+offset)+s*(v+d),y+h,oz-s*(u+offset)+c*(v+d)].map(x=>+x.toFixed(3))
  group.position.fromArray(pos([0,0,0]));group.rotation.y=a;group.name='入口 · '+name
  const ground=(x,z)=>{const [X,_,Z]=pos([x,0,z]);return height(X,Z)-y}
  let seed=34671*(index+1)
  function random(){return ((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296}
  function part(geom,key,x,y,z,w,h,t,color,ry=0,rx=0,rz=0){
   let id=geom.id+'-'+key
   if(!batches.has(id))batches.set(id,{geom,key,list:[]})
   dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.scale.set(w,h,t);dummy.updateMatrix()
   batches.get(id).list.push([dummy.matrix.clone(),color])
  }
  const box=(x,y,z,w,h,t,col,k='body')=>part(B,k,x,y,z,w,h,t,col)
  const rod=(x,y,z,w,h,col,k='metal')=>part(C,k,x,y,z,w,h,w,col)
  const plane=new T.PlaneGeometry()
  function shadow(x,z,w,t,h=0){part(plane,'shadow',x,h+.008,z,w,t,1,0xffffff,0,-PI/2)}
  function text(x,h,z,w,t,label,color=0xffedbf,raised=false){
   const W=Math.min(2048,Math.ceil((raised?80:118)*w/t)),H=raised?80:118
   let tex=stamp(W,H,g=>{
    g.font=(raised?'700 68px "Microsoft YaHei",sans-serif':'600 85px "Microsoft YaHei",sans-serif')
    g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';g.fillText(label,W/2,H*.48,W*.98)
   })
   const face=new T.Mesh(plane,new T.MeshBasicMaterial({map:tex,color,transparent:true,alphaTest:.18,depthWrite:true}))
   face.scale.set(w,t,1);face.position.set(x,h,z+(raised?.063:0));group.add(face)
   if(!raised)return
   const pixels=tex.image.getContext('2d').getImageData(0,0,W,H).data
   const filled=(u,v)=>u>=0&&v>=0&&u<W&&v<H&&pixels[(v*W+u)*4+3]>127
   const pts=[]
   function edge(u,v,i,j){
    let l=w*(u/W-.5),b=t*(.5-v/H),r=w*(i/W-.5),q=t*(.5-j/H)
    pts.push(l,b,0,l,b,.061,r,q,.061,l,b,0,r,q,.061,r,q,0)
   }
   for(let v=0;v<H;v++)for(let u=0;u<W;u++)if(filled(u,v)){
    if(!filled(u-1,v))edge(u,v,u,v+1)
    if(!filled(u+1,v))edge(u+1,v,u+1,v+1)
    if(!filled(u,v-1))edge(u,v,u+1,v)
    if(!filled(u,v+1))edge(u,v+1,u+1,v+1)
   }
   let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals()
   let returns=new T.Mesh(g,new T.MeshLambertMaterial({color:0x987c4e,side:T.DoubleSide}))
   returns.position.set(x,h,z);group.add(returns)
  }
  function portal(x,w,div,trim){
   const chrome=hit?0x928974:inox
   shadow(x,.43,w*1.37,1.8)
   box(x,.057,.21,w,.094,.451,chrome,'metal')
   for(let sign of [-1,1]){
    box(x+sign*w/2,1.743,.14,.136,3.48,.37,trim)
    box(x+sign*w/2,1.743,.337,.093,3.48,.042,chrome,'metal')
   }
   box(x,3.444,.135,w+.18,.187,.351,trim)
   box(x,2.725,.164,w,.153,.199,chrome,'metal')
   for(let j=0;j<div;j++){
    const l=w/div,xx=x-w/2+(j+.5)*l
    if(j>0)box(xx-l/2,1.72,.177,.062,3.43,.14,dark,'metal')
    const dir=j%2===0?1:-1,handle=xx+dir*(l*.5-.137)
    part(plane,'glass',xx,1.388,.141,l-.08,2.589,1,j%2?0x76a5af:0x8bb5b6)
    for(let s of [-1,1]){
     box(xx+s*(l-.084)*.5,1.387,.2,.037,2.552,.063,chrome,'metal')
     box(xx,1.13+s*.038,.241,l-.091,.023,.013,stone)
     box(handle,1.236+s*.331,.318,.034,.051,.172,chrome,'metal')
    }
    rod(handle,1.236,.395,.042,.834,chrome)
    box(xx,.185,.199,l-.074,.152,.073,chrome,'metal')
    box(xx,2.624,.212,l-.048,.091,.1,trim)
    box(xx-dir*(l*.5-.198),2.537,.242,.246,.075,.08,chrome,'metal')
   }
   box(x,2.865,.277,.541,.1,.088,dark);box(x,2.863,.322,.056,.027,.007,0xa6e8bb,'lamp')
   box(x,3.129,.295,w-.109,.337,.073,trim)
   text(x,3.129,.336,w*.79,.25,'入 口    /    ENTRANCE',0xfffbeb)
   box(x,.016,1.252,w-.164,.018,1.41,0x445052)
   for(let j=0;j<22;j++)box(x,.029,.593+j*.063,w-.189,.009,.013,0x687172)
  }
  function planter(x,z,w,h=.632){
   const cl=hit?0x9d978d:0xa5acaa
   shadow(x,z,w*1.46,2.43)
   box(x,.065,z,w-.165,.13,.74,dark)
   box(x,h*.5+.034,z,w,h-.03,.852,cl)
   for(let i of [-1,1]){
    box(x,h+.067,z+i*.404,w+.077,.078,.086,stone)
    box(x+i*w*.5,h+.067,z,.082,.078,.829,stone)
   }
   box(x,h+.05,z,w,.016,.712,0x38261a)
   for(let i=0;i<w*123;i++){
    const a=random()*6.28,q=random(),u=x+(random()-.5)*(w-.19),v=z+(random()-.5)*.512
    part(leafGeometry,'leaf',u,h+.057,v,.062+random()*.098,.29+q*.498,.302,[0x346343,0x5d872d,0x426f31,0x798a34,0x365530,0x8b9f48][i%6],a,.18+random()*.86,.16*random())
    if(i%13===0)part(leafGeometry,'leaf',u,h+.382,v,.129,.211,.145,0xcb4d37,a,.27)
   }
  }
  function bench(x,z){
   shadow(x,z,3.45,1.36)
   for(let s of [-1,1]){
    box(x+s*.937,.213,z,.111,.425,.52,slate,'metal')
    box(x+s*.937,.021,z,.164,.042,.583,dark,'metal')
    box(x+s*.937,.602,z-.251,.063,.544,.047,slate,'metal')
    box(x+s*.958,.605,z,.049,.038,.55,slate,'metal')
    rod(x+s*.958,.527,z+.217,.043,.185,slate)
   }
   for(let k=0;k<6;k++)box(x,.452,z-.231+k*.092,2.355,.055,.079,k%3?oak:0xb8784b,'wood')
   for(let k=0;k<3;k++)box(x,.61+k*.106,z-.204,2.328,.091,.047,k===1?oak:0xbb754c,'wood')
  }
  const theme=isLib?0x234745:hit?0x772727:0x192d3b
  if(isLib){
   portal(0,4.47,4,slate)
   for(let sign of [-1,1])portal(sign*4.487,4.39,4,slate)
   for(let j=-7;j<=7;j++)for(let h of [3.667,4.281,5.392])box(j*1.036,h,.018,.993,.047,.062,inox,'metal')
  }else if(hit){
   for(let u of [-6,0,6])portal(u,4.092,4,bronze)
   for(let x of [-9.08,-3.01,3.01,9.08]){
    box(x,2.46,3.948,.58,1.49,.082,theme)
    box(x,3.19,3.999,.616,.025,.022,bronze,'metal')
    text(x,2.65,4.01,.435,.416,'H')
    text(x,2.204,4.01,.433,.189,'主 楼')
   }
  }else{
   portal(0,5.49,4,slate)
   for(let s of [-1,1])portal(s*4.114,2.651,2,slate)
   box(0,-.496,1.612,20.72,.997,3.215,stone)
   for(let j=0;j<5;j++){
    let z=3.446+j*.383,top=-.089*(j+1)
    const bottom=Math.min(ground(-9.6,z),ground(0,z),ground(9.6,z))-.2
    box(0,(top+bottom)/2,z,20.72,top-bottom,.413,0xbcbab0)
    box(0,top+.002,z+.147,20.68,.012,.044,0x8a8c83)
   }
   box(0,4.63,2.118,15.54,.209,4.34,slate,'metal')
   for(let j=-12;j<=12;j++)box(j*.607,4.489,2.119,.077,.138,4.34,bronze,'metal')
   for(let x of [-7.37,7.37]){
    rod(x,2.23,2.71,.211,4.47,inox);rod(x,.224,2.71,.311,.446,dark)
   }
  }
  const labelH=hit?7.857:isLib?4.695:4.612,front=hit?5.712:isLib?2.542:4.309,w=hit?15.712:isLib?11.09:15.631
  if(hit){
   for(let x of [-6.71,-2.22,2.22,6.71])rod(x,8.456,5.564,.061,1.023,dark)
   box(0,8.357,4.927,w,.092,1.484,slate)
  }
  box(0,labelH,front-.107,w,1.084,.213,theme,'metal')
  for(let s of [-1,1])box(0,labelH+s*.54,front+.009,w,.037,.033,bronze,'metal')
  text(0,labelH+.127,front+.009,w*.76,.728,name,0xffedc9,true)
  text(0,labelH-.332,front+.011,w*.78,.243,english,0xeadab8)
  for(let j=-4;j<=4;j++){
   const x=w*j*.106
   rod(x,labelH-.542,front-.124,.151,.034,bronze)
   rod(x,labelH-.563,front-.124,.104,.012,0xffe5aa,'lamp')
  }
  for(let s of [-1,1]){
   if(isLib){planter(s*6.951,2.19,2.83);bench(s*7.368,3.374);planter(s*10.91,3.374,2.664)}
   if(hit){planter(s*5.969,4.921,3.353);bench(s*11.724,4.743);planter(s*11.73,3.696,2.979)}
   if(ph){planter(s*8.669,1.15,2.79);bench(s*8.817,2.31)}
   const u=(hit?2.007:isLib?4.168:5.969)*s,z=hit?4.984:isLib?3.28:2.522
   shadow(u,z,.75,.91)
   box(u,.044,z,.593,.088,.383,dark)
   box(u,.907,z,.498,1.741,.187,theme,'metal')
   box(u,1.729,z+.103,.509,.06,.216,bronze,'metal')
   text(u,1.479,z+.098,.412,.322,s<0?'↑':'↖')
   text(u,1.198,z+.098,.453,.161,s<0?'入 口':'服 务 台')
   text(u,1.046,z+.098,.45,.074,s<0?'ENTRANCE':'INFORMATION')
   for(let j=0;j<8;j++)box(u,.297+j*.035,z+.098,.336,.009,.017,inox)
  }
  for(const {geom,key,list}of batches.values()){
   const m=new T.InstancedMesh(geom,mat[key],list.length)
   for(let i=0;i<list.length;i++){m.setMatrixAt(i,list[i][0]);m.setColorAt(i,new T.Color(list[i][1]))}
   m.castShadow=['body','metal','wood'].includes(key);m.receiveShadow=!mat[key].transparent;m.computeBoundingSphere();group.add(m)
  }
  const lod=new T.LOD();lod.position.copy(group.position);group.position.set(0,0,0)
  lod.addLevel(group,0);lod.addLevel(new T.Group(),295,.085);scene.add(lod);shots.push({name,eye:pos(eye),aim:pos(aim)})
 }
 entrance(0,'深圳大学城图书馆','UNIVERSITY TOWN OF SHENZHEN LIBRARY',-442.94,276.52,19.82,-154.246,22.66,[4.86,1.74,13.72],[.44,3.056,1.1])
 entrance(1,'哈尔滨工业大学（深圳）','HARBIN INSTITUTE OF TECHNOLOGY, SHENZHEN',-376.34,887.30,24.77,55.66,11.84,[-3.08,1.308,20.74],[.24,4.99,2.1])
 entrance(2,'北京大学汇丰商学院','PEKING UNIVERSITY HSBC BUSINESS SCHOOL',-411.607,538.63,21.19,204.31,40.76,[5.41,1.715,15.414],[.84,3.14,1.794])
 return shots
}
