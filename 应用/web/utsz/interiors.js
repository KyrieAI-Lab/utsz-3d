import {scalarShadow} from './sunlight.js'
import * as T from 'three'
import {campusDays,roomSpots,turningBook} from './campusDays.js'
import {bakeRoom} from './roomlight.js'
const PI=Math.PI, tau=PI*2, V=(...p)=>new T.Vector3(...p)
const dark=0x263037,iron=0x465354,gold=0xc49556,oak=0xc89b66,walnut=0x784329,cream=0xfff8df,ivory=0xeadec4,paper=0xfaf3df,teal=0x255553
function interiorBounce(materials,name,code) {
 for(const m of materials) {
  m.customProgramCacheKey=()=>name
  m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vLocal;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vLocal=(instanceMatrix*vec4(transformed,1.0)).xyz;')
   shader.fragmentShader='varying vec3 vLocal;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',code+'\n#include <opaque_fragment>')
  }
 }
}
const hues=[0x8a5837,0x846559,0xd4a251,0x85564e,0x9d4d2f,0x234039,0x24455a,0x3d777d,0x7c9588,0xeacda3,0xe6e0cc,0xd6be9f,0x91755c,0x38656a,0x303945,0x9a3427,0x271e22]
function atelier(kind){
 let seed=438911
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const pick=a=>a[Math.floor(rnd()*a.length)]
 const group=new T.Group(), cache=new Map(), buckets=new Map(),anim=[]
 function paint(w,h,fn){
  const can=document.createElement('canvas');can.width=w;can.height=h
  const c=can.getContext('2d');fn(c,w,h)
  const tex=new T.CanvasTexture(can);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
 }
 const grain=paint(1024,256,(c,w,h)=>{
  c.fillStyle='#fff7ed';c.fillRect(0,0,w,h)
  for(let i=0;i<1300;i++){
   let s=rnd()*h,x=rnd()*1600-600
   c.strokeStyle='rgba(82,45,16,'+(.015+rnd()*.092)+')';c.lineWidth=rnd()*1.5+.25;c.beginPath();c.moveTo(x,s)
   c.bezierCurveTo(x+195,s-8*rnd(),x+370,s+5*rnd(),x+470+rnd()*460,s+3*rnd());c.stroke()
  }
 })
 const stone=paint(512,512,(c,w,h)=>{
  c.fillStyle='#f8f6f2';c.fillRect(0,0,w,h)
  for(let i=0;i<35000;i++){c.fillStyle='rgba(79,73,67,'+(.02+rnd()*.19)+')';c.fillRect(rnd()*w,rnd()*h,1+rnd()**4*2.5,1+rnd()**3*1.25)}
  c.strokeStyle='#968d82';c.lineWidth=1.5;c.strokeRect(0,0,w,h)
 })
 const fall=paint(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);for(let [p,a] of [[0,1],[.34,.7],[.65,.18],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')');c.fillStyle=g;c.fillRect(0,0,128,128)})
 const solid=(extra={})=>new T.MeshPhongMaterial({fog:false,specular:0x171614,shininess:26,...extra})
 const simple=(extra={})=>new T.MeshBasicMaterial({fog:false,...extra})
 const mat={s:solid(),fabric:solid({specular:0x09090b}),wood:solid({map:grain,shininess:39,specular:0x282521}),stone:solid({map:stone,specular:0x262728,shininess:58}),light:simple(),glass:simple({transparent:true,opacity:.043,depthWrite:false,side:T.DoubleSide,
    blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendEquationAlpha:T.AddEquation,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}),ao:simple({map:fall,transparent:true,opacity:.49,depthWrite:false}),pool:simple({map:fall,transparent:true,opacity:.18,blending:T.AdditiveBlending,depthWrite:false}),leaf:solid({side:T.DoubleSide}),spine:solid()}
 const geo={box:new T.BoxGeometry(),cyl:new T.CylinderGeometry(.5,.5,1,16),taper:new T.CylinderGeometry(.5,.365,1,18),ring:new T.TorusGeometry(.5,.012,6,56),ball:new T.SphereGeometry(.5,12,8),plane:new T.PlaneGeometry(),disk:new T.CylinderGeometry(.5,.5,1,44)}
 function shape(g,fn){
  const p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setXYZ(i,...fn(p.getX(i),p.getY(i),p.getZ(i)))
  g.computeVertexNormals();return g
 }
 function cushion(x,y,z){
  const cx=Math.max(-.38,Math.min(.38,x)),cz=Math.max(-.37,Math.min(.37,z)),cy=Math.min(.34,Math.max(-.34,y))
  const delta=V(x-cx,y-cy,z-cz).normalize()
  return [cx+delta.x*.125,cy+delta.y*.16-.24*(x*x+z*z),cz+.13*delta.z]
 }
 geo.seat=shape(new T.BoxGeometry(1,1,1,6,4,6),cushion)
 geo.back=shape(new T.BoxGeometry(1,1,1,12,4,2),(x,y,z)=>{
  let [u,v,w]=cushion(x,z,y)
  return [u,w+.24*u*u,v-5.8*u*u]
 })
 geo.blade=shape(new T.PlaneGeometry(1,1,6,10),(x,y)=>{
  const t=.5+y,b=Math.pow(Math.max(.001,Math.sin(PI*t)),.67)
  return [x*b*(.91+.12*Math.sin(t*9+x))+.07*Math.sin(t*6),y,.118*Math.cos(t*PI*2)+.21*x*x-.064*Math.abs(x)+.026*Math.sin(x*10+t*16)]
 })
 geo.mug=new T.LatheGeometry([[0,-.48],[.32,-.49],[.42,-.43],[.455,-.39],[.49,.44],[.493,.476],[.47,.5],[.428,.484],[.425,.42],[.417,-.34],[.32,-.39],[0,-.39]].map(([x,y])=>new T.Vector2(x,y)),28)
 geo.handle=new T.TorusGeometry(.41,.062,8,28)
 mat.veneer=solid({side:T.DoubleSide,map:paint(160,384,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,'#faf9c4');g.addColorStop(.49,'#e9edcf');g.addColorStop(1,'#66705a')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  c.strokeStyle='rgba(239,255,170,.69)';c.lineWidth=2.4;c.beginPath();c.moveTo(80,0);c.lineTo(80,h);c.stroke()
  for(let k=0;k<30;k++)for(let s of [-1,1]){
   const y=22+k*12.8
   c.strokeStyle='rgba(96,112,72,.36)';c.lineWidth=.91;c.beginPath();c.moveTo(80,y)
   c.bezierCurveTo(80+25*s,y-25,80+56*s,y-21,80+88*s,y-65);c.stroke()
  }
 })})
 const dummy=new T.Object3D(),up=V(0,1,0)
 function put(type,m,x,y,z,w,h,d,c,yaw=0,rz=0,rx=0,rot=null){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d)
  if(rot)dummy.quaternion.copy(rot);else dummy.rotation.set(rx,yaw,rz,'YXZ')
  dummy.updateMatrix()
  let key=type+'/'+m,b=buckets.get(key)
  if(!b){b={type,m,trans:[],colors:[]};buckets.set(key,b)}
  b.trans.push(dummy.matrix.clone());b.colors.push(c)
 }
 const box=(x,y,z,w,h,d,c,m='s',a=0,r=0,u=0)=>put('box',m,x,y,z,w,h,d,c,a,r,u)
 const rod=(x,y,z,d,h,c,m='s')=>put('cyl',m,x,y,z,d,h,d,c)
 const disk=(x,y,z,d,h,c,m='s')=>put('disk',m,x,y,z,d,h,d,c)
 const shadow=(x,y,z,w,d,angle=0)=>put('plane','ao',x,y+.003,z,w,d,1,0x24170e,angle,0,-PI/2)
 const pool=(x,y,z,w,d)=>put('plane','pool',x,y+.004,z,w,d,1,0xffb547,0,0,-PI/2)
 const ell=(x,y,z,w,h,d,c,a=0,r=0,u=0)=>put('ball','s',x,y,z,w,h,d,c,a,r,u)
 function beam(a,b,w,d,c,m='s',type='box'){
  let v=V(...b).sub(V(...a)),len=v.length(),p=V(...a).lerp(V(...b),.5)
  put(type,m,p.x,p.y,p.z,w,len,d,c,0,0,0,new T.Quaternion().setFromUnitVectors(up,v.normalize()))
 }
 function finish(){
  bakeRoom(kind,buckets,mat)
  for(const {type,m,trans,colors} of buckets.values()){
   const b=new T.InstancedMesh(geo[type],mat[m],trans.length),color=new T.Color()
   for(let i=0;i<trans.length;i++){b.setMatrixAt(i,trans[i]);b.setColorAt(i,color.set(colors[i]))}
   b.name='indoor/'+type+'/'+m
   b.castShadow=['s','wood','leaf','fabric','veneer'].includes(m);b.receiveShadow=!mat[m].transparent;b.computeBoundingSphere();group.add(b)
  }
  buckets.clear()
 }
 function panel(x,y,z,w,h,str,fg='#fffbd6',bg='',font='bold',a=0,emit=true){
  let id=[w/h,str,fg,bg,font,emit].join('/'),m=cache.get(id)
  if(!m){
   let ww=Math.round(Math.max(300,Math.min(2048,230*w/h)))
   let tex=paint(ww,Math.round(ww*h/w),(c,w,h)=>{
    if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h)}
    c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font=font+' '+Math.round(h*.70)+'px "Microsoft YaHei",sans-serif';c.fillText(str,w/2,h/2,w*.94)
   })
   m=(emit?simple:solid)({map:tex,transparent:!bg,alphaTest:.03,depthWrite:!!bg})
   cache.set(id,m)
  }
  let plane=new T.Mesh(geo.plane,m);plane.scale.set(w,h,1);plane.position.set(x,y,z);plane.rotation.y=a;group.add(plane)
 }
 function roomLights(radius,top,px=15,py=22,pz=-18){
  const fill=new T.HemisphereLight(0xe4efff,0xd8bfa5,1.43)
  const sun=new T.DirectionalLight(0xffefda,3.66)
  sun.position.set(px,py,pz);sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  scalarShadow(sun.shadow)
  let cam=sun.shadow.camera
  Object.assign(cam,{left:-radius,right:radius,top:radius,bottom:-radius,near:.1,far:100});cam.updateProjectionMatrix()
  sun.shadow.bias=-.000042;sun.shadow.normalBias=.008;sun.shadow.radius=2.4
  const bounce=new T.DirectionalLight(0xffe6bf,.45);bounce.position.set(-4,6,10)
  group.add(fill,sun,bounce)
  const daylight=new T.Color(0xe2eeff),lamp=new T.Color(0xffe4c4)
  const bright=new T.Color(0xfff6e4),cool=new T.Color(0x869ed6)
  fill.userData.indoorLight=t=>{
    fill.color.lerpColors(daylight,lamp,t);sun.color.lerpColors(bright,cool,t)
    fill.intensity=1.74-.27*t;sun.intensity=1.15-1.02*t;bounce.intensity=.86+.34*t
  }
  fill.userData.indoorLight(0)
 }
 function plant(x,y,z,h=.95,clay=ivory){
  let pot=h*.26
  shadow(x,y,z,pot*2,pot*1.7)
  put('taper','s',x,y+pot/2,z,pot,pot,pot,clay);rod(x,y+pot,z,pot*1.05,pot*.08,clay);rod(x,y+pot*1.05,z,pot*.91,pot*.03,0x30271c)
  for(let k=0;k<5;k++)rod(x,y+pot*(.88+k*.026),z,pot*(1.018+k*.005),pot*.009,k%2?clay:walnut)
  for(let i=0;i<23;i++){
   let a=i*2.4,s=Math.sin(a),c=Math.cos(a),dist=h*(.033+rnd()*.18),ht=h*(.22+rnd()*.47)
   beam([x,y+pot,z],[x+dist*s,y+pot+ht,z+dist*c],.006*h,.006*h,0x50663a)
   const tilt=.46+rnd()*1.21,L=h*(.18+rnd()*.25),off=.41*L*Math.sin(tilt)
   put('blade','veneer',x+(dist+off)*s,y+pot+ht+L*.4*Math.cos(tilt),z+(dist+off)*c,h*(.067+rnd()*.096),L,.269*h,pick([0x517339,0x669041,0x365733,0x295c36,0x859a48]),a,.32*rnd()-.15,tilt)
  }
 }
 function chair(x,y,z,a=0,col=teal,s=1){
  const place=(u,v)=>[x+(u*Math.cos(a)+v*Math.sin(a))*s,z+(-u*Math.sin(a)+v*Math.cos(a))*s]
  shadow(x,y,z,.84*s,.83*s)
  for(let i of [-1,1])for(let j of [-1,1]){
   let [u,v]=place(i*.197,j*.18),[u1,v1]=place(i*.228,j*.214)
   beam([u1,y,v1],[u,y+.44*s,v],.041*s,.041*s,walnut,'wood','taper')
   rod(u1,y+.01,v1,.031,.018,dark);shadow(u1,y,v1,.13,.13)
   if(j==1)beam([u,y+.41*s,v],[u1,y+.84*s,v1],.032*s,.028*s,walnut)
  }
  box(x,y+.425*s,z,.46*s,.048*s,.44*s,oak,'wood',a)
  put('seat','fabric',x,y+.475*s,z,.47*s,.083*s,.464*s,col,a)
  let [u,v]=place(0,.215)
  put('back','wood',u,y+.712*s,v,.483*s,.243*s,.049*s,oak,a,0,.13)
  put('back','fabric',u-.011*Math.sin(a),y+.71*s,v-.011*Math.cos(a),.467*s,.226*s,.05*s,col,a,0,.13)
  for(let j of [-1,1]){
   const [u1,v1]=place(j*.2,.191)
   ell(u1,y+.704*s,v1,.014,.014,.017,gold)
  }
 }
 function book(x,y,z,a=0,n=1){
  shadow(x,y,z,.355,.445,a)
  for(let i=0;i<n;i++){
   const b=a+i*.23,w=.213+rnd()*.035,d=.28+rnd()*.048,c=pick(hues)
   box(x,y+.018,z,w,.03,d,0xe8dbc3,'s',b)
   for(let h of [.002,.034])box(x,y+h,z,w+.008,.004,d+.009,c,'s',b)
   box(x-.5*w*Math.cos(b),y+.017,z+.5*w*Math.sin(b),.01,.034,d,c,'s',b)
   const mark=(u,v,ww,hh,co)=>box(x+u*Math.cos(b)+v*Math.sin(b),y+.0365,z-u*Math.sin(b)+v*Math.cos(b),ww,.001,hh,co,'s',b)
   mark(0,-.033,.137,.113,0xefe1bc)
   mark(-.014,-.061,.091,.009,c);mark(-.02,-.041,.077,.005,c)
   mark(-.049,.106,.055,.005,gold);mark(.075,.104,.021,.018,ivory)
   y+=.036
  }
 }
 function cup(x,y,z,c=ivory){
  shadow(x,y,z,.2,.19)
  put('mug','s',x,y+.056,z,.089,.109,.089,c)
  rod(x,y+.095,z,.076,.004,0x452510)
  put('handle','s',x+.041,y+.059,z,.063,.083,.085,c)
  put('ring','s',x,y+.107,z,.087,.087,.11,gold,0,0,PI/2)
 }
 function tile(x0,z0,y,nx,nz,sx,sz,cols){
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)box(x0+(i+.5)*sx,y-.035,z0+(j+.5)*sz,sx,.07,sz,pick(cols),'stone')
 }
 mat.fieldnotes=solid({map:paint(1024,680,(g,w,h)=>{
   g.fillStyle='#f7efdf';g.fillRect(0,0,w,h)
   const gr=g.createLinearGradient(432,0,592,0)
   for(let [v,c] of [[0,'#f7efdf'],[.4,'#d6cbb6'],[.5,'#746754'],[.6,'#e7deca'],[.8,'#fffaf1'],[1,'#f7efdf']])gr.addColorStop(v,c)
   g.fillStyle=gr;g.fillRect(432,0,160,h)
   g.fillStyle='#144455';g.font='bold 38px serif';g.fillText('City & Water',65,86);g.font='bold 21px serif';g.fillText('02    /   UNIVERSITY   TOWN',563,73)
   g.fillStyle='#4c7669';g.fillRect(65,108,314,8)
   g.fillStyle='#617172';g.font='18px Microsoft YaHei';g.fillText('岭南河谷与滨水建筑研究',65,147)
   for(let i=0;i<14;i++){
    g.fillStyle='#546063'
    for(let j=0;j<4;j++)g.fillRect(68+j*93,178+i*14,54+((i*7+j*13)%33),5)
   }
   g.strokeStyle='#236772';g.lineWidth=4;g.beginPath();g.moveTo(70,561);g.bezierCurveTo(140,343,317,680,453,433);g.stroke()
   for(let i=0;i<7;i++){g.save();g.translate(258+i*17,508);g.rotate(.56);g.fillStyle=i%2?'#426765':'#ab6837';g.fillRect(-6,-61,10,126);g.restore()}
   for(let j=0;j<4;j++)for(let k=0;k<6;k++){g.fillStyle=(k+j)%3?'#ae8a5f':'#536758';g.fillRect(559+68*k,108+j*58,61,48)}
   g.fillStyle='#818c86';for(let i=0;i<16;i++)for(let j=0;j<4;j++)g.fillRect(562+j*96,382+i*14,62+((i*3+j*5)%28),5)
   g.fillStyle='#c9873e';g.fillRect(568,447,262,8)
 })})
 mat.phone=simple({map:paint(180,350,(c,w,h)=>{
   const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#0d213a');g.addColorStop(.69,'#226479');g.addColorStop(1,'#dc743f');c.fillStyle=g;c.fillRect(0,0,w,h)
   c.fillStyle='#f5f7ed';c.textAlign='center';c.font='43px sans-serif';c.fillText('16:09',90,88)
   c.font='13px sans-serif';c.fillText('星期五    12 月 18 日',90,119)
   c.fillRect(66,335,48,3);c.fillStyle='#090e11';c.fillRect(68,8,44,10)
 })})
 function notes(x,y,z,yaw=0){
   const cs=Math.cos(yaw),sn=Math.sin(yaw)
   const p=(u,v)=>[x+u*cs+v*sn,z+v*cs-u*sn]
   shadow(x,y,z,.54,.39,yaw)
   box(x,y+.006,z,.387,.009,.271,0x3b594f,'s',yaw)
   box(x,y+.017,z,.384,.014,.265,paper,'s',yaw)
   put('plane','fieldnotes',x,y+.025,z,.385,.263,1,0xffffff,yaw,0,-PI/2)
   const [px,pz]=p(.078,.02),pen=yaw+.3
   box(px,y+.032,pz,.009,.01,.154,teal,'s',pen)
   box(px-.052*Math.sin(pen),y+.032,pz-.052*Math.cos(pen),.011,.011,.025,gold,'s',pen)
   const [ax,az]=p(-.12,.118);box(ax,y+.026,az,.047,.003,.052,0xd98348,'s',yaw-.16)
 }
 function phone(x,y,z,a=0){
   shadow(x,y,z,.181,.235,a)
   box(x,y+.006,z,.083,.011,.169,0x191e21,'s',a)
   put('plane','phone',x,y+.012,z,.075,.156,1,0xffffff,a,0,-PI/2)
 }
 function windowWall(x,z,w,h,a=0,bays=15){
  const p=(u,y,w,h,d,c,m='s')=>box(x+Math.cos(a)*u,y,z-Math.sin(a)*u,w,h,d,c,m,a)
  for(let i=0;i<=bays;i++){
   const u=-w/2+i*w/bays
   p(u,h*.5,.086,h,.19,iron)
   p(u,h*.5,.048,h,.215,0x717a7d)
   for(let s of [-1,1])p(u+s*.052,h*.5,.013,h,.059,dark)
   for(let y=1.1;y<h;y+=4.6)p(u,y,.129,.24,.213,dark)
  }
  for(let y=.12;y<h;y+=2.2){p(0,y,w,.073,.17,iron);p(0,y+.044,w,.015,.153,0xaeae9a)}
  p(0,h/2,w,h,.018,0xa7dded,'glass');p(0,.10,w,.2,.4,ivory);p(0,.217,w,.034,.5,oak,'wood');p(0,.03,w,.06,.418,dark)
 }
 return {rnd,pick,group,mat,geo,put,box,rod,disk,shadow,pool,ell,beam,panel,roomLights,plant,chair,book,cup,notes,phone,tile,windowWall,finish,paint,simple,solid,anim}
}

function dorm(d){
 const {group,mat,geo,put,rnd,pick,box,beam,rod,disk,ell,pool,shadow,roomLights,plant,chair,cup,book,tile,windowWall,panel,paint,simple,solid}=d
 const y=3.59,wallWhite=0xebe8d9,bed=0x98623f,linen=[0x548697,0xc58c6e,0x959379,0x485976],creamWood=0xe3c09c
 roomLights(7,y,4.14,6.87,-18.52)
 interiorBounce([mat.s,mat.wood,mat.stone],'dorm-soft',`
  float dx=abs(vLocal.x);
  float dy=abs(vLocal.y-.759);
  float dz=abs(abs(vLocal.z)-1.516);
  float desk=smoothstep(1.20,1.83,dx)*(1.-smoothstep(.89,1.09,dz));
  float glint=exp(-3.5*abs(vLocal.y-1.48));
  float grad=smoothstep(-3.95,3.59,vLocal.z);
  outgoingLight*=(1.18-.44*grad)*(1.-.48*smoothstep(2.18,2.47,dx))*(1.-.32*desk*(1.-smoothstep(.09,.45,vLocal.y)));
  outgoingLight+=vec3(.86,.48,.17)*glint*desk*diffuseColor.rgb;
  float keySky=exp(-4.9*abs(vLocal.y-1.345))*.48+exp(-2.8*abs(vLocal.y-.79))*.44;
  outgoingLight+=vec3(1.,.66,.32)*keySky*diffuseColor.rgb*desk;
  float deskLamp=length(vec2(dx-1.73,abs(vLocal.z-.22)-1.518));
  outgoingLight+=vec3(1.45,.78,.22)*exp(-7.*deskLamp)*exp(-3.*dy)*diffuseColor.rgb;
  outgoingLight+=diffuseColor.rgb*vec3(.53,.43,.22)*smoothstep(3.1,3.65,vLocal.y)*exp(-2.*dx);
  outgoingLight+=diffuseColor.rgb*vec3(.26,.24,.23)*smoothstep(3.26,3.9,-vLocal.z);
 `)
 box(0,-.054,0,4.82,.09,7.88,0x614735)
 const boards=[0xd4b890,0xdfc59f,0xe4cba5,0xd2b998,0xe2c099]
 for(let i=0;i<20;i++)for(let j=0;j<8;j++){
   const end=Math.min(3.9,-3.9+(j+1)*1.226-(i%3)*.401),begin=Math.max(-3.9,-3.9+j*1.226-(i%3)*.401)
   if(end>begin)box(-2.28+.24*i,-.005,(end+begin)/2,end-begin-.0018,.01,.238,pick(boards),'wood',PI/2)
 }
 for(let s of [-1,1]){
  box(s*2.44,y/2,0,.08,y,7.8,wallWhite)
  box(s*2.37,.05,0,.07,.1,7.8,walnut,'wood')
  box(s*1.93,y/2,-3.91,.94,y,.14,wallWhite)
  box(s*1.52,y/2,3.93,1.78,y,.09,wallWhite)
 }
 box(0,3.612,0,4.81,.07,7.82,wallWhite)
 box(0,2.994,3.93,1.31,1.24,.11,wallWhite)
 box(0,1.186,3.898,1.29,2.37,.149,dark)
 box(0,1.171,3.789,1.18,2.342,.069,0x426560)
 box(-.42,1.03,3.738,.091,.27,.034,iron);box(-.361,1.056,3.707,.168,.042,.051,gold)
 box(0,1.984,3.726,.41,.293,.03,ivory)
 for(let u of [-1,1]){
  box(u*.626,1.184,3.788,.061,2.39,.135,walnut,'wood')
  for(let y of [.31,1.72])box(0,y,3.751,1.13,.015,.015,dark)
  for(let y of [.21,1.99])rod(.588,y,3.729,.026,.117,gold)
 }
 for(let j=0;j<9;j++)box(0,.122+j*.031,3.746,.65,.012,.023,iron)
 box(.799,1.23,3.853,.147,.171,.073,cream)
 for(let j of [-1,1])box(.798+j*.031,1.227,3.81,.048,.087,.02,ivory)
 panel(0,1.984,3.706,.39,.15,'LIYUAN','#624b39','','bold',PI)
 box(0,.012,3.35,1.36,.016,.684,0x955a3c,'wood')
 box(0,.348,-3.916,3,.696,.13,wallWhite);box(0,3.247,-3.911,3,.69,.13,wallWhite)
 box(0,.698,-3.72,3.08,.082,.47,creamWood,'wood')
 for(let x of [-1.442,-.46,.477,1.442])box(x,1.81,-3.826,.047,2.21,.081,iron)
 for(let Y of [.771,2.41,2.886])box(0,Y,-3.826,2.93,.043,.08,iron)
 box(0,1.848,-3.852,2.92,2.22,.01,0xd7efed,'glass')
 for(let x of [-.51,.51]){
   box(x,1.58,-3.782,.027,1.625,.031,dark)
   box(x,1.606,-3.754,.038,.091,.051,iron)
   box(x,1.55,-3.707,.023,.127,.032,ivory)
 }
 for(let y of [.761,2.365])box(0,y,-3.805,2.93,.017,.084,0xb9ada0)
 for(let s of [-1,1]){
  if(s===-1)plant(s*.803,.751,-3.691,.56,s===1?teal:0xac5d2c)
 }
 beam([-1.86,3.163,-3.585],[1.86,3.163,-3.585],.048,.048,walnut,'s','cyl')
 for(let z of [-1.555,1.563]){
  box(0,3.551,z,.288,.092,1.36,ivory)
  box(0,3.497,z,.252,.026,1.31,0xfff4cb,'light')
 }
 for(let x of [-.75,.75])box(x,3.513,0,.085,.098,7.79,ivory)
 for(let i=-15;i<=15;i++)box(i*.024,3.536,-3.235,.021,.158,.38,oak,'wood')
 const clothTex=paint(512,512,(c,w,h)=>{
  c.fillStyle='#fffaf1';c.fillRect(0,0,w,h);c.strokeStyle='rgba(85,57,45,.105)'
  for(let i=0;i<512;i+=3){c.beginPath();c.moveTo(i,0);c.lineTo(i,512);c.stroke()}
  for(let i=0;i<512;i+=2){c.beginPath();c.moveTo(0,i);c.lineTo(512,i);c.stroke()}
  c.fillStyle='#d7d4cb';for(let i=0;i<512;i+=85){c.fillRect(i,0,3,512);c.fillRect(0,i,512,2)}
  c.fillStyle='#fff';c.fillRect(0,49,512,19);c.fillRect(0,80,512,6)
 })
 function cover(x,z,s,cl){
  const mesh=new T.PlaneGeometry(1.47,1.67,58,46),pos=mesh.attributes.position
  for(let i=0;i<pos.count;i++){
   let a=pos.getX(i),b=pos.getY(i),fall=Math.max(0,.28-s*a-.589)
   const u=a+s*fall*.83
   const r=.009*Math.sin(b*35+a*12)+.011*Math.cos(a*26-b*4)+.012*Math.sin(a*5+b*15)+.044*Math.sin(a*3+b*2)
   pos.setXYZ(i,u,.05+r-fall*1.29,b+.046*Math.sin(a*7-b*3))
  }
  mesh.computeVertexNormals()
  let m=new T.Mesh(mesh,solid({map:clothTex,color:cl,side:T.DoubleSide}));m.position.set(x,2.171,z);m.receiveShadow=true;m.castShadow=true;group.add(m)
 }
 const screens=[]
 for(let i=0;i<4;i++){
  let tex=paint(720,440,(c,w,h)=>{
   c.fillStyle='#192a3a';c.fillRect(0,0,w,h)
   c.fillStyle='#213750';c.fillRect(0,0,146,h)
   c.fillStyle='#e9b568';c.fillRect(0,1,w,12)
   for(let l=0;l<24;l++){
    let x=l%5*14+177
    c.fillStyle='#78a4b6';c.fillRect(13,27+l*17,30+rnd()*86,5)
    for(let p=0;p<3;p++){
     let sw=15+rnd()*84;c.fillStyle=pick(['#db9681','#69bc9c','#baa8d4','#639dac','#94a7c1']);c.fillRect(x,37+l*16,sw,5);x+=sw+6
    }
   }
   c.fillStyle='#0e1d29';c.fillRect(497,22,214,390)
   for(let i=0;i<12;i++){c.fillStyle='#467d8e';c.fillRect(515+i*14,230,10,-rnd()*138)}
   c.fillStyle='#eee9d2';c.font='bold 19px sans-serif';c.fillText(['Design Lab','Urban Studio','Data Lab','Field Study'][i],516,53)
  })
  screens.push(simple({map:tex}))
 }
 let k=-1
 for(let s of [-1,1]){
  for(let i=0;i<2;i++){
   k++
   let z=-1.516+i*3.037,x=s*1.823,ang=-s*PI/2,cl=linen[k],dir=i===0?-1:1
   shadow(s*1.83,0,z,2.29,3.13)
   for(let j of [-1,1])for(let u of [-1,1]){
    box(x+j*.496,1.204,z+u*1.061,.071,2.408,.077,bed,'wood')
    box(x+j*.496,.068,z+u*1.061,.094,.12,.094,iron)
   }
   box(x,1.93,z,1.129,.132,2.215,oak,'wood')
   box(x,2.063,z,1.058,.136,2.08,paper)
   ell(x,2.207,z-.787,.795,.18,.388,paper)
   ell(x+s*.143,2.248,z-.846,.562,.189,.352,0xe6e0d5)
   cover(x,z+.219,s,cl)
   for(let u of [2.211,2.429])beam([x-s*.551,u,z-1.044],[x-s*.551,u,z+.463],.038,.038,iron,'s','cyl')
   for(let u of [-.95,-.5,-.04,.427])rod(x-s*.55,2.19,z+u,.028,.48,iron)
   for(let u of [-.171,.171])rod(x-s*.593,1.094,z+.818+u,.044,2.19,iron)
   for(let h=0;h<7;h++)box(x-s*.6,.24+h*.279,z+.818,.127,.033,.36,oak,'wood')
   box(x+s*.453,1.306,z,.063,1.085,2.071,0xad8258,'wood')
   box(x+s*.403,1.211,z,.031,.79,1.121,0xb5976d,'wood')
   for(let j=0;j<6;j++){
    let zz=z-.435+j*.17,h=1.433-rnd()*.159
    box(x+s*.381,h,zz,.007,.171,.142,pick([cream,0xece1b0,0xdca996,0xb4d7cf]),'s',0,0,.24*rnd()-.12)
    ell(x+s*.373,h+.062,zz,.019,.019,.019,juiceColour(j))
    for(let l=0;l<4;l++){
     const ll=.046+rnd()*.048
     box(x+s*.373,h+.024-l*.022,zz+s*(.049-ll/2),.001,.002,ll,0x887865)
    }
   }
   for(let h of [1.561,1.851])box(x+s*.263,h,z,.391,.044,2.08,oak,'wood')
   box(x+s*.081,1.53,z,.036,.02,1.92,0xffdf9a,'light')
   let iCard=String(k+1)
   box(x+s*.139,1.718,z+.46,.06,.263,.351,0x373a3b)
   panel(x+s*.106,1.735,z+.46,.341,.14,['NANSHAN','OCEAN','CAMPUS','SHENZHEN'][k],'#fff6df',['#1a6970','#b54a2a','#346050','#a28252'][k],'bold',ang)
   for(let u of [-.078,.078])box(x+s*.289,1.665,z+.138+u,.29,.159,.148,cl)
   for(let j=0;j<17;j++){
    let ht=.14+rnd()*.099
    box(x+s*.275,1.583+ht/2,z-.963+j*.049,.263,ht,.044,pick(hues),'s',0,0,-.013)
   }
   box(x+s*.145,.746,z,.761,.07,2.093,creamWood,'wood')
   box(x+s*.134,.375,z+.751,.709,.744,.53,oak,'wood')
   for(let j=0;j<4;j++){
    box(x-s*.24,.119+j*.175,z+.751,.049,.16,.499,creamWood,'wood')
    box(x-s*.267,.144+j*.175,z+.757,.048,.016,.124,iron)
   }
   pool(x+.08*s,.782,z,1.03,1.9)
   const lap=x-.009*s
   box(lap,.798,z-.12,.277,.025,.391,0x40484b)
   for(let r=0;r<5;r++)for(let u=0;u<14;u++)box(lap+s*(.063-r*.025),.815,z-.267+u*.022,.019,.006,.019,0x11171c)
   box(lap-s*.081,.815,z-.12,.079,.003,.102,0x73858a)
   box(lap+s*.147,.931,z-.12,.022,.258,.393,dark,'s',0,-s*.1)
   let monitor=new T.Mesh(geo.plane,screens[k])
   monitor.name='laptop/'+k;monitor.scale.set(.367,.222,1);monitor.rotation.order='YXZ';monitor.rotation.y=ang
   monitor.position.set(lap+s*.124,.935,z-.12);group.add(monitor)
   cup(lap+s*.054,.782,z-.608,cl)
   if(k%2)d.notes(lap+s*.027,.782,z+.618,ang+.14)
   else book(lap+s*.027,.782,z+.59,.11,k%3+1)
   d.phone(lap-s*.092,.782,z-.427,ang+.26)
   let zz=z+.862
   rod(lap+s*.193,.839,zz,.078,.114,teal)
   for(let j=0;j<7;j++){
    const h=.952+rnd()*.049,sx=lap+s*.192+(rnd()-.5)*.054
    beam([lap+s*.192,.868,zz],[sx,h,zz+(j-3)*.017],.009,.009,[gold,cream,0xa93629,dark,0x387aa4,oak,teal][j],'s','cyl')
   }
   box(lap-s*.027,.785,z+.228,.207,.004,.209,0x475555,'fabric')
   ell(lap-s*.027,.805,z+.224,.125,.037,.073,0xe3e2dd);ell(lap-.004*s,.819,z+.224,.036,.01,.009,dark)
   shadow(lap-s*.031,.788,z+.224,.15,.112)
   box(lap+s*.361,.932,z-.566,.031,.115,.175,cream)
   for(let h of [.932,.948])for(let l of [-.601,-.54])box(lap+s*.339,h,l,.014,.018,.006,dark)
   for(let j=0;j<2;j++)box(lap+s*.358,.917,z-.55+j*.036,.01,.015,.015,iron)
   plant(lap+s*.196,.782,z-.876,.491,ivory)
   chair(s*1.146,0,z-.113,ang+(rnd()-.5)*((k===1||k===2)?.052:.43),cl)
   rod(lap+s*.19,.811,z+.303,.127,.041,iron)
   beam([lap+s*.19,.821,z+.303],[lap+s*.26,1.247,z+.304],.021,.021,iron)
   beam([lap+s*.26,1.247,z+.304],[lap-s*.081,1.281,z+.218],.021,.021,gold)
   ell(lap-s*.081,1.259,z+.218,.14,.105,.148,cl)
   rod(lap-s*.081,1.22,z+.218,.128,.029,0xffe4ab,'light')
   pool(lap-s*.083,.78,z+.253,.643,.775)
  }
  let x=s*1.857
  box(x,1.22,0,1.063,2.44,.764,oak,'wood')
  for(let j of [-1,1]){
   box(x-s*.556,1.234,j*.19,.052,2.39,.368,creamWood,'wood')
   rod(x-s*.596,1.178,j*.051,.021,.316,iron)
   box(x,2.584,j*.189,.775,.276,.346,teal)
   box(x-s*.392,2.582,j*.191,.025,.083,.107,ivory)
  }
  box(x,.543,3.266,1.014,1.078,.51,oak,'wood')
  plant(x,1.092,3.235,.696)
 }
 function juiceColour(j){return j%3?0xb94c34:0x656e44}
 box(0,.016,-2.989,1.56,.029,.98,0x617872,'wood')
 for(let j=-3;j<=3;j++)box(j*.194,.033,-2.985,.023,.008,.939,ivory)
 rod(-.703,.287,-3.235,.036,.57,iron);disk(-.703,.596,-3.235,.669,.058,oak,'wood');disk(-.703,.043,-3.235,.4,.055,iron)
 shadow(-.703,.036,-3.235,.71,.58);book(-.768,.635,-3.205,.13,2);cup(-.489,.635,-3.15,cream)
 for(let i=0;i<16;i++){
  const x=-1.48+i*.195,h=2.764+.31*(x*x/2.3)
  if(i)beam([x-.195,2.764+.31*((x-.195)**2/2.3),-3.475],[x,h,-3.475],.009,.01,walnut)
  ell(x,h-.037,-3.475,.053,.072,.053,0xffdf99);rod(x,h-.02,-3.475,.012,.038,iron)
 }
 const path=[[[.1,1.523,3.35],[-.22,1.623,-2.87]],[[.22,1.46,1.47],[-.664,1.33,-2.74]],[[.112,1.43,-.48],[-.73,1.32,-3.12]],[[.064,1.56,-2.2],[-.02,1.28,-4.65]],[[.131,1.538,-3.062],[.153,.698,-5.45]]]
 return{path,bounds:[-.682,.682,-3.036,3.605],}
}


function library(d,floor){
 const {group,mat,put,rnd,pick,box,beam,rod,disk,ell,pool,shadow,roomLights,plant,chair,book,cup,tile,windowWall,panel,simple,paint}=d
 const step=4.6,top=step*3,wall=(z,t=0)=>10.92+1.10*Math.cos(.225*z+t*.5)
 roomLights(25,top,12,39,-19)
 for(const m of [mat.s,mat.wood,mat.stone,mat.spine]){
  m.customProgramCacheKey=()=>'lib-ao'
  m.onBeforeCompile=sh=>{
   sh.vertexShader='varying vec3 viPos;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n viPos=(instanceMatrix*vec4(transformed,1.0)).xyz;')
   sh.fragmentShader='varying vec3 viPos;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
     float rack=abs(viPos.x)-1.1*cos(.225*viPos.z);
     float lv=mod(viPos.y,4.60);
     float upper=smoothstep(2.9,4.4,lv);
     float warm=exp(-2.24*abs(lv-2.7))+.5*exp(-2.01*abs(lv-1.14));
     outgoingLight+=diffuseColor.rgb*vec3(.78,.59,.34)*warm*smoothstep(9.6,10.45,rack);
     float deskY=1.-smoothstep(.05,.63,abs(viPos.y-.82));
     outgoingLight+=diffuseColor.rgb*vec3(.49,.31,.18)*deskY*exp(-2.89*abs(abs(viPos.x)-3.58));
     float nearwall=smoothstep(6.05,11.,rack);
     outgoingLight*=vec3(.98,1.,1.08)*(.98-.32*nearwall-.19*upper*nearwall-.26*nearwall*(1.-smoothstep(.0,.48,lv)));
     outgoingLight+=diffuseColor.rgb*vec3(.68,.395,.171)*smoothstep(8.5,10.6,rack)*(exp(-7.*abs(lv-3.49))+.43*exp(-3.5*abs(lv-3.2))+.34*exp(-8.*abs(lv-.31)));
     outgoingLight+=diffuseColor.rgb*vec3(.75,.39,.135)*exp(-10.*abs(lv-4.25))*smoothstep(5.1,6.15,abs(viPos.x))*(1.-smoothstep(7.,9.,abs(viPos.x)));
     #include <opaque_fragment>`)
  }
 }
 tile(-13,-21,0,26,42,1,1,[0xcabca5,0xd4c7b2,0xd0c3ad,0xd0c5b1])
 for(let s of [-1,1]){
  windowWall(0,s*20.91,26,top,s<0?0:PI,17)
  box(s*12.85,top/2,0,.3,top,42,walnut,'wood')
  for(let dx of [1.38,1.45,5.4])box(s*dx,.006,0,.019,.007,41,gold)
  box(s*9.35,top+.11,0,7.4,.31,42,cream)
  for(let i=0;i<36;i++)box(s*(5.77+i*.2),top-.14,0,.07,.38,42,i%9===0?walnut:oak,'wood')
  box(s*5.64,top-.18,0,.093,.11,42,0xffe59c,'light')
 }
 box(0,top+.54,0,11.48,.038,42,0xa5dbfb,'glass')
 for(let j=-10;j<=10;j++){
  box(0,top+.19,j*2.07,11.63,.27,.088,ivory)
  for(let s of [-1,1]){
   beam([s*5.91,top-.47,j*2.07],[0,top+.51,j*2.07],.148,.136,cream)
   beam([s*5.87,top-.47,j*2.07],[s*3.25,top+.18,j*2.07],.089,.073,oak)
  }
 }
 for(let j=-3;j<=3;j++)box(j*1.52,top+.45,0,.075,.13,42,ivory)
 mat.spine.map=paint(64,256,(c,w,h)=>{
  c.fillStyle='#eceae5';c.fillRect(0,0,w,h)
  for(let i=0;i<12;i++){c.fillStyle='rgba(25,17,9,'+((12-i)*.045)+')';c.fillRect(i,0,1,h);c.fillRect(w-i,0,1,h)}
  c.fillStyle='#564939';for(let y of [21,26,172,222,227])c.fillRect(0,y,w,2)
  for(let i=0;i<6;i++)c.fillRect(18,60+i*11,16+rnd()*30,4)
  c.fillStyle='#fcfcf8';c.fillRect(4,181,54,31)
 })
 for(let level=0;level<3;level++){
  const y=level*step
  for(let s of [-1,1]){
   for(let k=-20;k<20;k++){
    const z=k+.5,xx=wall(z),bx=wall(z,level+1)-4.2
    if(level){
     const slab=(yy,off,depth,w,c,m)=>box(s*(bx+off),y+yy,z,w,depth,1.03,c,m)
     slab(-.256,(13-bx+.166)/2,.385,13-bx-.166,ivory,'s')
     slab(-.055,(13-bx+.166)/2,.11,13-bx-.166,oak,'wood')
     if(k%2===0){
      disk(s*(bx+1.33),y-.46,z,.37,.065,gold)
      disk(s*(bx+1.33),y-.502,z,.278,.023,0xffedd0,'light')
      pool(s*(bx+1.33),y-step,z,2.57,3.03)
     }
     const edgeZ=wall(z+.5,level+1)-4.2,pl=wall(z-.5,level+1)-4.2
     let a=Math.atan2(s*(edgeZ-pl),1),len=Math.hypot(1,edgeZ-pl)
     const belt=(yy,off,w,h,c,m='s')=>box(s*(bx+off),y+yy,z,w,h,len+.018,c,m,a)
     belt(-.276,.19,.45,.343,ivory)
     belt(-.055,.188,.448,.11,oak,'wood')
     belt(-.196,0,.125,.455,oak,'wood')
     belt(-.343,-.069,.04,.038,0xffd588,'light')
     belt(-.083,-.069,.033,.025,walnut)
     if(z>-13.9||z<-17){
      belt(.584,.02,.027,1.08,0xb0dbd6,'glass')
      belt(1.107,0,.086,.074,walnut,'wood')
      belt(.158,.006,.037,.042,gold)
      rod(s*pl,y+.555,z-.5,.036,1.11,iron)
      for(let q=1;q<6;q++)rod(s*(pl+(edgeZ-pl)*q/6),y+.589,z-.5+q/6,.012,.99,gold)
     }
    }
    if(k%6===0){
     rod(s*(xx-1.33),y+step*.5,z,.24,step,cream)
     rod(s*(xx-1.33),y+.104,z,.282,.21,gold)
     rod(s*(xx-1.33),y+4.146,z,.34,.129,oak)
    }
   }
   for(let k=-10;k<10;k++){
    const z=k*2+1,xx=wall(z),a=Math.atan2(s*(wall(z+1)-wall(z-1)),2),sa=Math.sin(a),ca=Math.cos(a),len=Math.hypot(2,wall(z+1)-wall(z-1))
    function shelf(side,h,t,w,hh,depth,c,m='wood'){
     box(s*xx+s*side*ca+t*sa,y+h,z-s*side*sa+t*ca,w,hh,depth,c,m,a)
    }
    shelf(.67,2.14,0,1.27,4.35,len+.23,0x40251c)
    for(let j=-1;j<=1;j++)shelf(-.19,2.19,j*len/2,.53,4.38,.079,oak)
    shelf(-.19,.161,0,.47,.32,len,walnut)
    shelf(-.342,.32,0,.26,.06,len,0xffd789,'light')
    shelf(-.28,3.8,0,.5,.7,len+.01,oak)
    shelf(-.46,3.485,0,.12,.046,len,0xffecbd,'light')
    for(let j=0;j<=8;j++){
     const h=.41+j*.375
     shelf(-.195,h,0,.46,.045,len,oak)
     if(j===8)continue
     for(let col=0;col<2;col++){
      let p=-len/2+col*len*.5+.043,hi=p+len/2-.09,base=pick(hues)
      if(rnd()<.08){
       let side=p+.25
       for(let b=0;b<5;b++){
        shelf(-.203,h+.051+b*.044,side-.03+b*.006,.299,.032,.334,ivory,'s')
        shelf(-.204,h+.069+b*.044,side-.03+b*.006,.306,.008,.349,pick(hues),'s')
       }
       shelf(-.163,h+.186,p+.685,.02,.311,.257,pick(hues),'s')
       shelf(-.177,h+.206,p+.685,.015,.145,.151,paper,'s')
       shelf(-.19,h+.23,p+.685,.012,.012,.119,walnut,'s')
       shelf(-.19,h+.209,p+.685,.012,.007,.083,walnut,'s')
       continue
      }
      const height=.187+rnd()*.115
      while(p<hi-.064){
       const w=Math.min(hi-p,.041+rnd()*.056),ht=Math.min(.34,height+rnd()*.058)
       shelf(-.183-rnd()*.053,h+.024+ht/2,p+w*.5,.276,ht,w-.003,rnd()<.62?base:pick(hues),'spine')
       p+=w
      }
     }
    }
    if(k%4===0)panel(s*(xx-.56*ca),y+3.837,z+.56*sa*s,1.66,.282,['文　史  /  LITERATURE','艺　术  /  ARTS','科　技  /  SCIENCE'][level],'#fff3cd','', 'bold',-s*PI/2+a)
   }
  }
  if(level){
   for(let s of [-1,1]) {
    let zz=s*18.292
    box(0,y-.21,zz,18,.4,5.15,ivory)
    box(0,y-.014,zz,18,.041,5.14,oak,'wood')
    if(s===1){
     box(0,y-.182,15.67,16,.42,.11,walnut,'wood')
     box(0,y-.306,15.6,16,.04,.035,0xffdf9a,'light')
     box(0,y+1.08,15.73,15,.063,.075,oak,'wood')
     for(let i=-38;i<=38;i++)rod(i*.183,y+.55,15.73,.024,1.09,gold)
    }
   }
  }
 }
 for(let l=0;l<2;l++){
  const direction=l?-1:1,cz=l?-15.042:-13.768
  box(direction*6.632,(l+1)*step-.185,-14.52,1.71,.367,2.62,oak,'wood')
  box(direction*6.632,(l+1)*step-.275,-13.211,1.71,.023,.049,0xffdf9a,'light')
  for(let j=-5;j<=5;j++)rod(j*1.039,(l+1)*step+.575,-15.847,.028,1.15,iron)
  box(0,(l+1)*step+1.137,-15.847,11.52,.069,.091,walnut,'wood')
  box(0,(l+1)*step-.23,-15.73,11.52,.37,.068,oak,'wood')
  box(0,(l+1)*step-.298,-15.68,11.52,.029,.037,0xffd999,'light')
  for(let j=-34;j<=34;j++)rod(j*.165,(l+1)*step+.561,-15.847,.015,1.073,gold)
  for(let j=-3;j<=3;j++)rod(direction*6.635+j*.257,(l+1)*step+.54,-13.246,.031,1.09,iron)
  box(direction*6.65,(l+1)*step+1.094,-13.246,1.76,.057,.071,walnut,'wood')
  for(let i=0;i<38;i++){
   let x=direction*(-5.78+(i+.5)*11.56/38),y=l*step+(i+1)*step/38
   box(x,y-.093,cz,.31,.193,1.228,oak,'wood')
   box(x-direction*.149,y-.022,cz,.014,.026,1.204,gold)
   if(i%2===0)box(x,y-.058,cz+.618,.22,.035,.025,0xffd99e,'light')
   for(let z of [cz-.571,cz+.571])rod(x,y+.522,z,.029,1.057,iron)
  }
  for(let z of [cz-.571,cz+.571]){
   beam([-direction*5.78,l*step+1.13,z],[direction*5.78,(l+1)*step+1.13,z],.081,.081,walnut,'wood','cyl')
   beam([-direction*5.78,l*step-.162,z],[direction*5.78,(l+1)*step-.162,z],.29,.151,walnut)
   beam([-direction*5.78,l*step-.213,z+.075],[direction*5.78,(l+1)*step-.213,z+.075],.029,.019,0xffe7ab,'light')
  }
 }
 for(let l of [1,2])for(let s of [-1,1])for(let j of [-10.33,-3.64,5.55]){
   const x=s*(wall(j,l+1)-3.96),y=step*l,z=j
   let yaw=Math.atan2(s*(wall(z+.6,l+1)-wall(z-.6,l+1)),1.2)
   box(x,y+.938,z,.589,.065,2.104,oak,'wood',yaw)
   box(x,y+.887,z,.562,.043,2.046,walnut,'wood',yaw)
   for(let t of [-.73,.73]){
    let u=x+Math.sin(yaw)*t,v=z+Math.cos(yaw)*t
    rod(u,y+.455,v,.049,.91,gold)
    disk(u,y+.014,v,.212,.023,iron)
   }
   for(let t of [-.49,.49]){
    const xx=x+s*.557+t*Math.sin(yaw),zz=z+t*Math.cos(yaw)
    shadow(xx,y,zz,.64,.61)
    disk(xx,y+.029,zz,.409,.057,iron);rod(xx,y+.344,zz,.044,.645,iron)
    put('ring','s',xx,y+.23,zz,.345,.345,.61,gold,0,0,PI/2)
    disk(xx,y+.642,zz,.405,.047,oak,'wood')
    put('seat','fabric',xx,y+.692,zz,.396,.081,.391,l===2?teal:0x733920,yaw)
   }
   if(s*l>0)book(x,y+.972,z,.113,2)
   else d.notes(x,y+.972,z,s*PI/2)
   cup(x+.041,y+.972,z+.483,ivory)
 }
 for(let s of [-1,1]){
  const x=s*3.474,z=-11.987
  shadow(x,0,z,1.57,1.05)
  box(x,.055,z,.84,.11,.577,dark);box(x,.512,z,.731,.861,.49,teal)
  box(x,.958,z,.921,.07,.668,oak,'wood')
  box(x,1.17,z-.137,.146,.42,.101,iron)
  box(x,1.384,z-.131,.647,.412,.07,dark)
  panel(x,1.433,z-.093,.604,.225,'自 助 借 还','#f7ecda','#24595b','bold')
  panel(x,1.253,z-.091,.604,.106,'L I B R A R Y    /    S E L F    C H E C K','#ffd993','#1d4849')
  box(x,.995,z+.023,.426,.014,.269,dark)
  box(x,.761,z+.254,.566,.056,.019,iron)
  box(x,.766,z+.264,.38,.009,.01,0x76eead,'light')
  book(x+s*.317,1.002,z,.087,1)
 }
 function desk(x,z,y,n){
  shadow(x,y,z,2.86,n*1.47)
  for(let u of [-.54,.54])for(let a of [-1,1]){
   let zz=z+a*(n*.58-.22)
   box(x+u,y+.36,zz,.074,.73,.074,walnut,'wood')
   beam([x+u,y+.07,zz],[x,y+.63,zz],.046,.043,gold)
  }
  box(x,y+.721,z,1.47,.085,n*1.16,oak,'wood')
  box(x,y+.659,z,1.414,.057,n*1.145,walnut,'wood')
  for(let j=0;j<n;j++){
   let zz=z+(j-.5*(n-1))*1.16
   rod(x,y+.78,zz,.17,.028,gold);rod(x,y+.995,zz,.024,.44,gold)
   box(x,y+1.194,zz,.135,.041,.72,0xffefb3,'light')
   box(x,y+1.232,zz,.226,.062,.758,teal)
   rod(x,y+1.263,zz,.035,.035,gold)
   for(let dx of [-.093,.093])box(x+dx,y+1.258,zz,.011,.013,.762,gold)
   for(let s of [-1,1])box(x+s*.112,y+1.201,zz,.017,.09,.77,teal,'s',0,-s*.3)
   pool(x,y+.764,zz,2.06,1.42)
   for(let s of [-1,1]){
    let ang=s*PI/2
    const busy=(x>0&&(z===8&&s<0&&j===2||z===1&&s>0&&j===1||z===-6&&s<0&&j===1))||
      (x<0&&(z===8&&s>0&&j===1||z===1&&s>0&&j===2||z===-6&&s<0&&j===0))
    chair(x+s*(busy?1.042:1.02+rnd()*.167),y,zz+.047*rnd(),ang+(rnd()-.5)*(busy?.066:.42),pick([teal,teal,0x875141,0x555243]))
    let q=rnd()
    if(busy)turningBook(d,x+s*.517,y+.764,zz+.02,ang,2+Math.sign(x)+j+z*.25)
    else if(q<.32)book(x+s*.423,y+.764,zz+.06,ang+rnd()*.4,1+Math.floor(rnd()*3))
    else if(q<.69)d.notes(x+s*.441,y+.764,zz+.045,ang+.13*rnd()-.08)
    if(rnd()<.31)d.phone(x+s*.46,y+.764,zz+.348,ang+rnd()*.55-.26)
    if(rnd()<.28)cup(x+s*.48,y+.764,zz-.308,pick([cream,teal,walnut]))
   }
  }
 }
 for(let s of [-1,1]){
  for(let j=-1;j<=1;j++)desk(3.58*s,7*j+1,0,4)
  for(let z of [-10.3,-2.53,4.56,12.4])plant(3.65*s,0,z,1.6+rnd()*.33)
  for(let l=1;l<=2;l++)for(let z of [-7,1,10])plant(s*(wall(z,l+1)-3.74),l*step,z,1.24,teal)
 }
 const gp=new T.BufferGeometry()
 gp.setAttribute('position',new T.Float32BufferAttribute([0,0,-.4,-.08,.1,.03,0,.07,.37,0,0,-.4,0,.07,.37,.08,.1,.03,-.08,.1,.03,-.58,.25,-.18,0,.06,.24,.08,.1,.03,0,.06,.24,.58,.25,-.18],3));gp.computeVertexNormals();d.geo.crane=gp
 for(let i=0;i<119;i++){
  const u=i/119,x=Math.sin(u*8.42)*2.99+(rnd()-.5)*2.6,y=5.42+5.31*u+.79*Math.sin(u*13)+(rnd()-.5)*1.29,z=10-u*21+rnd()*2.33,w=.41+rnd()*.63
  put('crane','leaf',x,y,z,w,w,w,i%4===0?0xe5a244:0xfff4db,.92*Math.cos(u*8.42),rnd()-.35,rnd()*.5-.4)
  if(i%4===0)rod(x,y+(top-y)/2,z,.006,top-y,iron)
 }
 panel(0,4.44,15.593,6.81,.54,'深圳大学城图书馆    /    UTSZ LIBRARY','#fff4d8','','bold',PI)
 const f=Math.min(3,Math.max(1,Math.round(floor)))
 const fly1=[[[.28,1.58,13.75],[-.48,5.67,-4]],[[.21,2.1,8.5],[-1.6,5.18,-4]],[[-.16,2.6,2.3],[1.96,4.7,-7]],[[.25,3.5,-4.4],[3.8,5.65,-10.9]],[[.74,4.86,-9.53],[6.15,6.83,-12.4]]]
 const fly2=[[[7.05,6.37,14.07],[-3.54,4.33,5.17]],[[6.72,6.28,9.61],[-1.53,5.77,1.2]],[[5.9,6.69,4.4],[-2.82,5.53,-3.99]],[[4.89,7.05,-1.77],[-1.9,4.8,-7.51]],[[2.31,6.62,-7],[-2.84,4.96,-13.96]]]
 const fly3=[[[.18,10.99,16.11],[.56,4.32,-2.99]],[[2.06,10.86,13.4],[-1.54,4.79,-4.25]],[[2.45,11.74,7.33],[-2.28,3.76,-2.55]],[[1.02,11.85,1.29],[-2.52,4.33,-9.21]],[[-1.47,11.23,-4.26],[.76,5.53,-12.22]]]
 const routes=[fly1,fly2,fly3]
 const path=routes[f-1]
 return {routes,path,bounds:[-10.26,10.26,-20.35,20.35],}
}
export function interior(kind='library',floor=1){
 const a=atelier(kind)
 const res=kind==='dining'?dining(a):kind==='dorm'?dorm(a):library(a,floor)
 const animation=campusDays(kind,a,res,floor)
 return {...animation,kind,group:a.group,eye:res.path[0][0],aim:res.path[0][1],...res,update:(t,p)=>a.anim.forEach(fn=>fn(t,p))}
}

function dining(d){
 const {group,mat,put,rnd,pick,box,beam,rod,disk,ell,pool,shadow,roomLights,plant,chair,cup,tile,windowWall,panel,paint}=d
 const green=0x11524d,lime=0x92a085,juice=0xc35422,zinc=0x8c9a96
 roomLights(17,6,-32,16,8)
 interiorBounce([mat.s,mat.wood,mat.stone],'dining-soft',`
  float side=smoothstep(-10.,10.,vLocal.x);
  float clipY=smoothstep(0.,.55,vLocal.y);
  float atten=(1.-smoothstep(9.,12.,abs(vLocal.x))*.35)*(1.-.27*(1.-clipY));
  outgoingLight*=vec3(.9,.94,1.05)*(.99-.18*side)*atten;
  float back=smoothstep(5.6,6.64,-vLocal.z);
  float mag=exp(-3.2*abs(vLocal.y-1.25))*back;
  float signlight=exp(-2.4*abs(vLocal.y-3.35))*back;
  float x=abs(mod(vLocal.x+2.5,5.)-2.5);
  float post=1.-smoothstep(.06,.49,x);
  outgoingLight*=1.-.32*post*back;
  outgoingLight+=diffuseColor.rgb*vec3(.91,.61,.36)*(mag*.73+signlight*.44)*(1.-post);
  outgoingLight+=diffuseColor.rgb*vec3(.69,.36,.138)*exp(-7.1*abs(vLocal.y-.79))*exp(-3.*abs(vLocal.z+6.53));
  float xx=min(min(abs(vLocal.x+8.69),abs(vLocal.x+4.365)),min(abs(vLocal.x-3.59),abs(vLocal.x-7.69)));
  float zz=abs(mod(vLocal.z+4.547,3.82)-1.91);
  float lightpool=exp(-1.31*(xx*xx+.91*zz*zz))*(1.-back);
  float covelight=exp(-1.66*abs(vLocal.y-1.86))*exp(-.76*abs(vLocal.z+6.9));
  outgoingLight+=diffuseColor.rgb*vec3(2.21,1.61,.83)*covelight;
  outgoingLight+=diffuseColor.rgb*vec3(1.05,.78,.43)*exp(-1.91*abs(vLocal.y-1.42))*exp(-2.21*abs(vLocal.z+7.08));
  outgoingLight+=diffuseColor.rgb*vec3(.89,.61,.38)*smoothstep(1.,2.,vLocal.y)*exp(-1.16*abs(vLocal.z+10.2));
  outgoingLight+=diffuseColor.rgb*vec3(.36,.28,.17)*smoothstep(10.,11.,vLocal.x)*exp(-1.41*abs(vLocal.y-3.32));
  outgoingLight+=lightpool*diffuseColor.rgb*vec3(.79,.54,.281)*exp(-.55*abs(vLocal.y-.76))*.87;
  outgoingLight+=diffuseColor.rgb*vec3(.34,.22,.085)*smoothstep(5.4,6.3,vLocal.y)*pow(abs(cos((vLocal.x+.98)*1.487)),8.);
 `)
 windowWall(-11.9,0,23.5,6,PI/2,15);windowWall(0,11.7,24,6,PI,15)
 tile(-12,-12,0,30,30,.8,.8,[0xcbc5ae,0xd4d0bb,0xd6cdbc,0xcac3b4])
 box(0,6.16,0,24,.3,24,cream)
 box(11.96,3,0,.2,6,24,ivory)
 box(0,3,-11.94,24,6,.2,ivory)
 for(let i=-33;i<=33;i++){
  let x=.352*i,h=.45+.32*Math.cos(x*1.52)
  box(x,6.06-h*.5,-.35,.108,h,23.5,pick([0xbf8c58,0xb98959,0xd5a065]),'wood')
  if((i+3)%6===0)box(x,5.965-h,-.28,.055,.04,22.75,0xffefcd,'light')
 }
 for(let i=-3;i<=3;i++)box(-12,2.8,i*3.73,.63,5.72,.43,green)
 for(let y of [.38,1.28,5.03])box(-11.72,y,0,.31,.073,23.7,oak,'wood')
 for(let x of [-10,-5,0,5,10])box(x,2.9,-7.51,.32,5.8,.37,green)
 function lamp(x,y,z,c){
  rod(x,(y+6)/2,z,.016,6-y,iron);rod(x,y+.176,z,.118,.23,gold)
  put('taper','s',x,y,z,.204,.249,.204,c)
  ell(x,y-.138,z,.568,.325,.568,c)
  disk(x,y-.237,z,.521,.085,c);disk(x,y-.285,z,.438,.033,0xffebc2,'light')
  ell(x,y-.3,z,.09,.074,.09,0xffd4a9)
  put('ring','s',x,y-.269,z,.509,.509,.42,gold,0,0,PI/2)
  rod(x,y+.25,z,.122,.022,walnut)
 }
 const names=['粤式烧味','潮汕汤粉','荔园小炒','鲜果茶饮']
 const en=['CANTONESE  ROAST','TEOCHEW  NOODLES','HOUSE  SPECIALS','TEA  &  FRUIT']
 const menus=[['蜜汁叉烧','豉油鸡饭','脆皮烧鹅'],['牛肉粿条','鱼丸汤粉','鲜虾云吞'],['客家酿豆腐','荷塘小炒','豉汁排骨'],['茉莉冰茶','青柠苏打','鲜榨橙汁']]
 for(let k=0;k<4;k++){
  const x=-7.5+k*5,c=[juice,green,0x922f24,0x38704b][k]
  box(x,1.75,-10.68,4.86,3.42,.2,0x47716e)
  box(x,.773,-10.035,4.78,1.44,.931,0x566969)
  box(x,1.391,-10.11,4.82,.151,1.018,zinc)
  for(let j=0;j<9;j++){
   box(x-2.11+j*.53,.84,-9.541,.51,1.01,.044,0x425151)
   box(x-2.11+j*.53,1.27,-9.514,.195,.056,.029,zinc)
  }
  for(let j=0;j<7;j++)box(x,1.6+j*.18,-10.554,4.71,.008,.032,0x879a96)
  for(let j=-8;j<=8;j++)box(x+.29*j,1.973,-10.554,.009,1.05,.03,0x879a96)
  for(let j of [-1,1]){
   box(x+j*1.981,1.842,-8.468,.371,1.914,.128,0x17483d)
   panel(x+j*1.981,2.473,-8.391,.313,.41,'0'+(k+1),'#ffdb7c')
   for(let h=0;h<9;h++)box(x+j*1.981,1.47+h*.088,-8.399,.241,.013,.028,0xd2c3a2)
  }
  box(x,3.61,-7.43,4.76,1.17,.39,c)
  for(let y of [3.04,4.17])box(x,y,-7.19,4.71,.041,.072,gold)
  panel(x,3.765,-7.214,3.07,.68,names[k])
  panel(x,3.29,-7.207,3.18,.33,en[k],'#ffd598','','500')
  panel(x-1.93,3.67,-7.202,.55,.51,'0'+(k+1),'#fff6d8')
  for(let i=-10;i<=10;i++)box(x+i*.216,2.935,-7.12,.196,.233,.43,(i%2)?ivory:c)
  for(let i=-1;i<=1;i++){
   let xx=x+i*1.47
   box(xx,2.459,-7.51,1.444,.681,.099,iron)
   box(xx,2.459,-7.451,1.411,.648,.028,cream,'light')
   panel(xx,2.584,-7.429,1.32,.245,menus[k][i+1],'#2f3d32','','bold')
   panel(xx,2.357,-7.429,1.21,.214,'¥ '+[[15,13,18],[12,10,15],[14,9,16],[8,7,10]][k][i+1]+'.00','#b84921')
   if(i!==0)lamp(xx+i*.527,2.989,-6.988,c)
   rod(xx,1.67,-10.25,.45,.52,zinc);rod(xx,1.95,-10.25,.49,.047,iron)
  }
  for(let i=0;i<16;i++)for(let j=0;j<3;j++)box(x-2.25+i*.3,.16+j*.289,-6.93,.293,.281,.74,pick([0x22605b,0x256966,0x35655b,0x286559]))
  box(x,.895,-7.07,4.91,.113,1.27,ivory,'stone')
  box(x,.803,-6.404,4.89,.022,.052,0xffcd76,'light')
  box(x,1.07,-7.07,4.12,.22,.688,zinc)
  for(let j=-1;j<=1;j++){
   rod(x+j*2.05,1.53,-6.775,.043,1.08,gold)
   beam([x+j*2.05,2.042,-7.29],[x+j*2.05,2.042,-6.70],.042,.042,iron)
  }
  box(x,1.68,-6.772,4.1,.72,.017,0xbeeeec,'glass')
  box(x,2.023,-6.943,4.25,.038,.649,iron)
  box(x,1.997,-6.702,4.2,.021,.068,0xffe9b0,'light')
  for(let j=-3;j<=3;j++){
   let xx=x+j*.539
   box(xx,1.183,-7.093,.513,.023,.52,0xc7d4cf)
   for(let dz of [-.24,.24])box(xx,1.228,-7.093+dz,.515,.091,.037,ivory)
   for(let dx of [-.25,.25])box(xx+dx,1.23,-7.093,.023,.09,.49,zinc)
   box(xx,1.201,-7.093,.462,.014,.466,dark)
   for(let q=0;q<12;q++)ell(xx+(rnd()-.5)*.386,1.228+rnd()*.04,-7.093+(rnd()-.5)*.36,.108,.066,.111,pick(k===3?[0xd7491b,0xf2ae26,0x75a341]:[0xcd6d23,0x954526,0x789d3a,0xb93814,0xe5b34b]))
  }
  box(x+1.49,1.139,-6.52,.356,.31,.058,dark,'s',0,0,-.18)
  panel(x+1.49,1.167,-6.473,.308,.184,'校园卡','#a7ffe8','#133638')
  if(k===3){
   for(let i=0;i<5;i++){
    let u=x-1.967+i*.142
    put('taper','s',u,1.067,-6.59,.118,.204,.118,[0xedd3a6,0xff9b29,0xb27c40,0x84aa56,0x982f1a][i])
    rod(u,1.179,-6.589,.13,.029,0xeee5d4)
    beam([u,1.16,-6.59],[u+.022,1.271,-6.591],.012,.012,green,'s','cyl')
    rod(u,1.081,-6.59,.116,.059,teal)
    ell(u,1.08,-6.532,.027,.027,.005,ivory)
    shadow(u,.952,-6.59,.19,.21)
   }
   for(let i=-3;i<=3;i++){
    const u=x+i*.491
    rod(u,1.689,-9.664,.359,.449,[0xb2602d,0xdcb44b,0x7a8482,0x62835c,0xb05534,0xe18342,0xbb9747][i+3])
    rod(u,1.945,-9.664,.376,.053,iron)
    rod(u,1.711,-9.664,.372,.116,cream)
    rod(u,1.522,-9.482,.043,.039,dark)
   }
  } else for(let i=0;i<7;i++){
   put('taper','s',x-1.762,.954+i*.031,-6.598,.28,.037,.28,ivory)
   rod(x-1.762,.973+i*.031,-6.598,.28,.008,0xffffff)
   put('ring','s',x-1.762,.978+i*.031,-6.598,.271,.271,.19,teal,0,0,PI/2)
  }
  for(let j=-8;j<=8;j++)box(x+j*.268,.416,-6.545,.016,.751,.04,0x568f80)
  for(let f of [-1,1])box(x+f*2.398,.427,-6.518,.041,.759,.076,gold)
  box(x,.063,-6.467,4.82,.118,.049,0x26362f)
  box(x+1.49,.979,-6.522,.391,.046,.174,dark)
  if(k!==3)put('taper','s',x-1.327,1.047,-6.577,.144,.196,.144,teal)
  if(k!==3)for(let q=0;q<15;q++)beam([x-1.327,.99,-6.577],[x-1.327+(rnd()-.5)*.151,1.196+rnd()*.087,-6.577+(rnd()-.5)*.117],.011,.011,walnut,'s','cyl')
  pool(x,0,-6.1,5,2)
 }
 for(let x of [-10.91,10.91]){
  plant(x,0,-6,2.02,ivory)
  plant(x,0,10.55,1.84,juice)
 }
 for(let z of [-4,.6,5.2,9.8]){
  for(let sign of [-1,1])box(11.59,1.53,z+sign*1.83,.53,3.1,.23,oak,'wood')
  for(let i=0;i<25;i++){
   let a=i*PI/25,b=(i+1)*PI/25
   beam([11.59,3.04+1.83*Math.sin(a),z+1.83*Math.cos(a)],[11.59,3.04+1.83*Math.sin(b),z+1.83*Math.cos(b)],.53,.23,oak,'wood')
  }
  box(11.78,1.325,z,.175,2.65,3.48,0x3b6758)
  for(let i=-9;i<=9;i++)box(11.651,1.24,z+i*.17,.026,2.55,.081,0x488170)
  panel(11.42,3.47,z,1.52,1.42,{'-4':'荔','0.6':'园','5.2':'食','9.8':'堂'}[String(z)],'#3a6252','', 'bold',-PI/2,false)
  box(10.6,.481,z,1.05,.943,3.45,0xc09970,'wood')
  for(let j=-2;j<=2;j++)plant(10.65,.964,z+j*.563,.73,green)
 }
 function meal(x,z,t=0){
  shadow(x,.782,z,.626,.454)
  box(x,.792,z,.412,.026,.341,0xc5b391)
  for(let s of [-1,1]){
   box(x,.812,z+s*.166,.416,.028,.01,0xdbbb92)
   box(x+s*.202,.812,z,.012,.028,.322,0xdbbb92)
  }
  rod(x-.062,.813,z,.228,.016,ivory)
  put('ring','s',x-.062,.822,z,.225,.225,.17,teal,0,0,PI/2)
  ell(x-.094,.847,z-.024,.131,.078,.17,paper)
  for(let q=0;q<=8;q++)ell(x-.01+.045*rnd(),.843,z+(rnd()-.5)*.117,.039,.04,.04,pick([0xb55924,0x53823e,0xa32620,0x8f552c]))
  put('taper','s',x+.124,.846,z,.113,.079,.113,teal)
  rod(x+.124,.886,z,.088,.003,0xe1a047)
  for(let j of [-1,1])box(x,.813,z+.145+j*.009,.284,.008,.008,walnut,'s',-.05)
 }
 for(let row=0;row<4;row++)for(let col=0;col<4;col++){
  let x=[-8.69,-4.365,3.59,7.69][col],z=-2.637+3.82*row
  shadow(x,0,z,3.52,1.99)
  box(x,.737,z,2.33,.085,1.054,oak,'wood');box(x,.668,z,2.24,.097,.944,walnut,'wood')
  for(let s of [-1,1]){
   box(x+s*.91,.368,z,.084,.681,.79,green)
   box(x+s*.91,.053,z,.397,.109,.877,green)
   for(let i=-1;i<=1;i++)chair(x+i*.718,0,z+s*(.755+rnd()*.153),s===1?.12*rnd():PI-.18*rnd(),pick([juice,green,0xbe7931,green]),1.05)
  }
  lamp(x,2.721,z,col%2?green:juice);pool(x,.784,z,3.25,1.91)
  if(rnd()<.63||col===2||col===3&&row===3||col===1&&row===1||col===0&&row===0){
   meal(x+.67,z+.279);meal(x-.52,z-.276)
   cup(x+.34,.789,z-.28,juice)
  }
  if(rnd()<.49)plant(x,.786,z,.36,green)
  else {
   box(x,.856,z,.198,.15,.135,0xd8c187,'wood')
   box(x,.936,z,.186,.019,.131,0xad784b,'wood')
   box(x,.949,z,.132,.009,.023,dark)
   for(let q=0;q<3;q++)box(x+.008*q,.956+q*.007,z,.083,.043,.009,paper,'s',q*.42-.6,q*.18)
  }
  if(rnd()<.41)d.phone(x+.327,.784,z+.221,rnd()-.56)
  for(let j=0;j<2;j++){
    let u=x-.156-j*.086
    rod(u,.843,z,.072,.127,j?0x8a3114:0xe1c694);rod(u,.911,z,.064,.023,iron);rod(u,.939,z,.02,.043,j?0xde7a2a:ivory)
    rod(u,.839,z,.074,.042,ivory)
  }
 }
 for(let x of [-8,-3,3,8])box(x,5.148,-7.65,4.56,1.56,.243,oak,'wood')
 panel(0,5.073,-7.28,7.58,.98,'荔 园 一 食 堂  /  LIYUAN','#fff6d6','#163f3a')
 for(let y of [.012])for(let x of [-1.42,1.42])box(x,y,3,.031,.015,17,green)
 for(let z of [-5.15,-4.29])box(0,.012,z,19,.016,.041,green)
 const path=[[[.61,1.647,9.81],[-1.48,1.82,-6.29]],[[-.42,1.444,5.09],[-2.36,1.6,-5.63]],[[-.69,1.62,-.64],[-1.8,2,-7.49]],[[.26,1.65,-3.61],[1.65,2.09,-7.42]],[[3.41,1.49,-4.61],[6.36,1.48,-7.02]],[[5.64,1.64,-4.43],[7.87,1.82,-7.08]]]
 return {path,bounds:[-11.32,11.05,-6.18,11.39],}
}
export function onFloor(base,floor){
 const path=base.routes[floor-1]
 if(!path)throw new RangeError('该楼层未开放')
 const next={...base,floor,path,spot:0,curves:null,eye:path[0][0],aim:path[0][1]}
 next.spots=roomSpots(base.kind,next,floor)
 return next
}
