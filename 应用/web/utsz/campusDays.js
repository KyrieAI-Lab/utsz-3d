import {keepCoverage} from './life/motion.js'
import * as T from 'three'
import {u} from './view/lighting.js'
const {sin,cos,PI,min,max}=Math
const V=(...x)=>new T.Vector3(...x)
const cloth=0xf1e3c9
function curtains(a,state){
 const {group,anim,solid,paint}=a
 const mat=solid({color:cloth,side:T.DoubleSide,specular:0x0e1214,map:paint(1024,512,(c,w,h)=>{
  c.fillStyle='#ece9da';c.fillRect(0,0,w,h)
  const stripe=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  for(let i=0;i<w;i+=3)stripe(i,0,1,h,'rgba(100,88,71,.14)')
  for(let i=0;i<h;i+=2)stripe(0,i,w,.76,'rgba(77,60,42,.13)')
  for(let i of [4,6,446,449,472,474,501])stripe(0,i,w,2,'#c0ac8e')
  stripe(0,456,w,10,'#8d9a88')
  for(let x=10;x<w;x+=21)stripe(x,452,13,11,'#d3cbb4')
 })})
 const sheets=[]
 for(const s of [-1,1]){
  const geo=new T.PlaneGeometry(1,1,104,26)
  const uv=geo.attributes.uv,pos=geo.attributes.position
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=true
  mesh.name='棉麻帘';group.add(mesh);state.targets.push(mesh)
  const ring=new T.InstancedMesh(new T.TorusGeometry(.039,.005,7,28).rotateY(Math.PI/2),solid({color:0x9d7852}),10)
  ring.frustumCulled=false;group.add(ring)
  const matrix=new T.Matrix4()
  sheets.push((t,width,v)=>{
   const w=width+.013*sin(.87*t)
   for(let i=0;i<10;i++)ring.setMatrixAt(i,matrix.makeTranslation(s*(1.692-w*i/9),3.165,-3.585))
   ring.instanceMatrix.needsUpdate=true
   for(let j=0;j<pos.count;j++){
    let node=uv.getX(j),d=1-uv.getY(j)
    let arc=PI*2*(8.996*node+.028*sin(d*5.4+2.1*node+t)+.033*d*d*sin(12.65*node+t*1.04+s))
    const wave=(.039+.035*v)*d*d*(1.24*sin(1.19*t+node*4.14+s)+.61*cos(1.77*t-node*3.6+.47*d))
    let x=1.692-node*w+.016*sin(arc)*d+.025*d*sin(2.33*node+t+s)+.74*wave
    let y=3.139-2.604*d+.012*cos(arc)*d+.47*wave
    let z=-3.56+.069*sin(arc)+.007*cos(arc*2)+.018*sin(d*7+node*3.14)+wave
    pos.setXYZ(j,s*x,y,z)
   }
   pos.needsUpdate=true;geo.computeVertexNormals()
  })
 }
 anim.push((t,p)=>{
  let phase=T.MathUtils.smootherstep(t-state.start,0,1.72)
  state.draw=T.MathUtils.lerp(state.from,state.closed?1:0,phase)
  for(let s of sheets)s(t,.645+1.058*state.draw,.36)
 })
}

function fan(a,state){
 const {group,anim,solid,rod,disk,beam,shadow}=a
 const x=.808,y=.75,z=-3.617,c=0xe4e1d9,accent=0x2d5d56
 rod(x,y+.126,z,.029,.248,c);disk(x,y+.014,z,.238,.018,c)
 disk(x,y+.026,z,.201,.012,accent);shadow(x,y,z,.33,.33)
 for(let i=-1;i<=1;i++)disk(x+.044*i,y+.037,z+.076,.018,.011,c)
 const stand=new T.Group();stand.position.set(x,y+.247,z);group.add(stand)
 const guard=solid({color:c,shininess:51}),rib=new T.Mesh(new T.TorusGeometry(.147,.008,10,52),guard)
 rib.rotation.z=1.37;stand.add(rib)
 for(const [r,z0] of [[.145,.049],[.145,-.035],[.08,.07],[.028,.077]]){
  let ring=new T.Mesh(new T.TorusGeometry(r,.0026,6,52),guard)
  ring.position.z=z0;stand.add(ring)
 }
 const wire=new T.InstancedMesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(.029,0,.076),V(.097,0,.068),V(.145,0,.043),V(.147,0,-.021),V(.038,0,-.061)]),14,.00134,5,false),guard,33)
 const m=new T.Matrix4()
 for(let j=0;j<33;j++)wire.setMatrixAt(j,m.makeRotationZ(j*PI*2/33))
 stand.add(wire)
 const hub=new T.Mesh(new T.CylinderGeometry(.032,.038,.12,30).rotateX(PI/2),solid({color:accent}))
 hub.position.z=.021;stand.add(hub)
 const blades=new T.Group(),blade=solid({color:0x8faeaa,shininess:64,side:2})
 for(let j=0;j<5;j++){
  const leaf=new T.Mesh(new T.SphereGeometry(1,24,10).scale(.043,.069,.006).rotateY(.31).rotateZ(.21).translate(.002,.079,.007),blade)
  leaf.rotation.z=j*2*PI/5;blades.add(leaf)
 }
 stand.add(blades)
 anim.push(t=>{
  stand.rotation.order='YXZ'
  stand.rotation.x=.146;stand.rotation.y=-.38+.765*sin(.767*t)
  blades.rotation.z=t*4.67
 })
}

function screens(a){
 let monitors=[]
 for(let q of a.group.children)if(q.name.startsWith('laptop/')){
  const j=+q.name.slice(-1),w=640,h=394
  const tex=a.paint(w,h,()=>{}),c=tex.image.getContext('2d')
  q.material.map=tex;q.material.needsUpdate=true
  const bar=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  const label=(x,y,s,size,color)=>{c.fillStyle=color;c.font=size+'px Microsoft YaHei';c.fillText(s,x,y)}
  const palette=['#5ba9a2','#dd9758','#6eaed3','#de7d68']
  let hue=palette[j],last=-1
  monitors.push(t=>{
   let tick=Math.floor(t*5)
   if(last===tick)return
   last=tick
   const time=.18*t+j*1.51
   bar(0,0,w,h,'#14232e');bar(0,0,w,35,'#26394a');bar(0,35,138,h,'#192b36')
   label(16,24,['校园数据   /   路网','建筑设计   /   三维','海洋科学   /   观测','荔园手记   /   日照'][j],16,'#e0e2da')
   for(let k=0;k<8;k++){bar(15,58+k*25,7,7,k===2?hue:'#516776');bar(31,59+k*25,50+26*(1+cos(k*188.77)),5,k===2?'#a2d3ca':'#425967')}
   for(let k=0;k<5;k++)bar(154,61+47*k,456,1,'#28404c')
   for(let k=0;k<4;k++){
    c.beginPath();c.strokeStyle=palette[k];c.lineWidth=2
    for(let x=0;x<455;x+=3){
     let r=x/452+time
     c.lineTo(154+x,166+58*sin(r*6.32+k)+33*sin(r*14.532+4.126*k)+13*cos(r*55.08+k))
    }
    c.stroke()
   }
   for(let k=0;k<51;k++){
    let amp=35+20*cos(k*.758+2*time)+16*sin(.472*k-3.1*time)
    bar(154+k*9,362-amp,6,amp,k%4?hue:'#a5c6cc')
   }
   label(162,55,'UB  2026   /   '+Math.floor(264+time*3),12,'#cee0ee')
   bar(0,382,w,12,hue);tex.needsUpdate=true
  })
 }
 a.anim.push(t=>monitors.forEach(draw=>draw(t)))
}

function origami(a,state){
 const flock=a.group.getObjectByName('indoor/crane/leaf')
 if(!flock)return
 const base=Array.from({length:flock.count},(_,i)=>{let m=new T.Matrix4();flock.getMatrixAt(i,m);return m})
 const tmp=new T.Matrix4(),r=new T.Matrix4()
 state.targets.push(flock)
 a.anim.push(t=>{
  const burst=T.MathUtils.smootherstep(t-state.start,0,1.31)*(1.-T.MathUtils.smootherstep(t-state.start,1.8,5.636))
  for(let i=0;i<base.length;i++){
   const u=i*.163+t*1.828,n=(.086+.32*burst)
   tmp.copy(base[i])
   tmp.multiply(r.makeRotationY((.126+.45*burst)*sin(.653*t+i*1.616)))
   tmp.multiply(r.makeRotationX(n*sin(u+i*4.93)))
   tmp.multiply(r.makeRotationZ(n*1.1*cos(u*.731)))
   if(i%4)tmp.elements[13]+=sin(i*.32+t*.874)*.078+burst*.168*cos(u)
   flock.setMatrixAt(i,tmp)
  }
  flock.instanceMatrix.needsUpdate=true
 })
}

function leaves(a){
 const v=a.group.getObjectByName('indoor/blade/veneer')
 if(!v||v.count>2500)return
 const base=Array.from({length:v.count},(_,i)=>{let m=new T.Matrix4();v.getMatrixAt(i,m);return m})
 const tmp=new T.Matrix4(),r=new T.Matrix4()
 a.anim.push((t,p)=>{
  for(let i=0;i<base.length;i++){
   let m=base[i],wave=.042*sin(2.6*t+.7*m.elements[12]+.12*i)*sin(1.05*t+i*.37)
   tmp.copy(m);tmp.multiply(r.makeRotationZ(wave));tmp.multiply(r.makeRotationX(.032*sin(.83*t+.92*i)))
   v.setMatrixAt(i,tmp)
  }
  v.instanceMatrix.needsUpdate=true
 })
}

export function turningBook(a,x,y,z,yaw,num){
 const {box,paint,solid,group,anim}=a,off=(u,v)=>[x+u*cos(yaw)+v*sin(yaw),z-u*sin(yaw)+v*cos(yaw)]
 box(x,y+.004,z,.366,.007,.252,0x26544d,'s',yaw)
 const paper=solid({map:paint(256,360,(c,w,h)=>{
  c.fillStyle='#f4efda';c.fillRect(0,0,w,h)
  c.fillStyle='#244a46';c.fillRect(24,25,129,7)
  for(let r=0;r<29;r++){
   c.fillStyle='#756c60'
   for(let i=0;i<6;i++)c.fillRect(24+i*36,47+r*10,21+10*sin(r*3.13+i),2.4)
  }
  c.fillStyle='#ae6642';c.fillRect(23,174,209,47)
  for(let j=0;j<8;j++){c.fillStyle='#efb07f';c.fillRect(30+j*25,212,11,-23-9*sin(j*1.87))}
  const grad=c.createLinearGradient(0,0,w,0);grad.addColorStop(0,'#90795a8c');grad.addColorStop(.26,'#ffffff08');grad.addColorStop(1,'#4e381e11')
  c.fillStyle=grad;c.fillRect(0,0,w,h)
 }),side:T.DoubleSide})
 for(let s of [-1,1]){
  const [X,Z]=off(.089*s,0)
  box(X,y+.016,Z,.169,.021,.232,0xece4c9,'s',yaw)
  const q=new T.Mesh(new T.PlaneGeometry(.17,.23).rotateX(-PI/2),paper)
  q.rotation.y=yaw;q.position.set(X,y+.027,Z);q.receiveShadow=true;group.add(q)
 }
 const page=new T.PlaneGeometry(.173,.232,24,9),p=page.attributes.position
 const leaf=new T.Mesh(page,paper)
 leaf.frustumCulled=false;leaf.receiveShadow=true;leaf.castShadow=true
 leaf.position.set(x,y+.031,z);leaf.rotation.y=yaw;group.add(leaf)
 anim.push(t=>{
  let phase=(t+num*2.475)%(6.9+num*.475)
  let angle=PI*T.MathUtils.smootherstep(phase,0,1.235)
  for(let i=0;i<p.count;i++){
   const uv=page.attributes.uv,f=uv.getX(i),b=uv.getY(i)-.5
   let twist=angle-.54*f*sin(angle)+.17*b*sin(angle)
   p.setXYZ(i,.172*f*cos(twist),f*.118*sin(twist)+.0026*sin(PI*f),-.23*b)
  }
  p.needsUpdate=true;page.computeVertexNormals()
 })
}

function counter(a,state){
 const {anim,group,paint,simple,geo}=a
 const steamMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
   uniforms:{lineTime:u.base,ripple:u.grain,peak:{value:0}},
   vertexShader:`varying vec2 v;varying float seed; void main(){v=uv; seed=instanceMatrix[3].x*4.896;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}`,
   fragmentShader:`varying vec2 v;varying float seed;uniform vec4 lineTime;uniform sampler2D ripple;uniform float peak;
    float n(vec2 p){return texture2D(ripple,p*(1./512.)).r;}
    void main(){
      float Y=v.y,t=lineTime.w*.634,x=v.x-.5;
      x+=sin(Y*5.56-t*1.94+seed)*(.06+.148*Y)+.048*sin(seed+Y*17.8-t*5.94);
      vec2 q=vec2(x*6.+seed,Y*7.-t*2.97);
      float veil=n(q)+.68*n(q*1.789+46.)+.38*n(q*4.422+t);
      float opacity=smoothstep(.52,1.39,veil)*(1.-smoothstep(.01,.18+Y*.29,abs(x)))*smoothstep(0.,.141,Y)*(1.-smoothstep(.24,1.,Y));
      gl_FragColor=vec4(1.,.965,.87,opacity*(.267+.19*peak));
    }`})
 const steam=new T.InstancedMesh(geo.plane,steamMat,35),obj=new T.Object3D()
 steam.count=0
 function plume(x,y,z,width,h){
  obj.position.set(x,y+h*.5,z);obj.scale.set(width,h,1);obj.rotation.y=.59*sin(x*19);obj.updateMatrix()
  steam.setMatrixAt(steam.count++,obj.matrix)
 }
 for(let j=0;j<3;j++)for(let i=-3;i<=3;i++)plume(-7.5+5*j+i*.54,1.237,-7.07,.29+.119*cos(i),.665+.124*sin(i*6.6))
 for(let z of [-2.637,1.183,5.003,8.823])plume(3.59+.67,.86,z+.279,.134,.276)
 group.add(steam);steam.renderOrder=5
 for(let j=0;j<4;j++){
  const tex=paint(512,132,()=>{}),c=tex.image.getContext('2d')
  const q=new T.Mesh(geo.plane,simple({map:tex}))
  q.scale.set(.928,.237,1);q.position.set(j*5-7.5,1.881,-6.733)
  group.add(q);state.targets.push(q)
  let last=-1
  anim.push(t=>{
   const v=Math.floor((t+j*1.846)/(4.768+.277*j))+state.order
   if(last===v)return
   last=v
   c.fillStyle='#101e1d';c.fillRect(0,0,512,132)
   c.font='bold 48px Microsoft YaHei';c.fillStyle='#eeeaca';c.fillText('请取餐',25,84)
   c.fillStyle='#f6c36a';c.font='bold 78px Consolas';c.fillText(String.fromCharCode(65+j)+' '+String(106+v%671),203,89)
  })
 }
 anim.push(t=>steamMat.uniforms.peak.value=1-T.MathUtils.smootherstep(t-state.start,0,2.35))
}
export function campusDays(kind,a,res,floor){
 const state={closed:false,draw:0,start:-100,from:0,targets:[],order:0}
 if(kind==='dorm'){curtains(a,state);fan(a,state);screens(a)}
 a.finish()
 if(kind==='library')origami(a,state)
 if(kind==='dining')counter(a,state)
 leaves(a)
 const spots=roomSpots(kind,res,floor)
 const cmd=()=>kind==='library'?'纸鹤起舞':kind==='dining'?'下一单':state.closed?'拉开窗帘':'合上窗帘'
 const subtitle={library:'大学城图书馆 · 阅览中庭',dining:'荔园一食堂 · 午市',dorm:'荔园公寓 · 四人寝室'}[kind]
 return {state,spots,spot:0,command:cmd(),subtitle,
  interact(t){
   state.start=t;state.from=state.draw;state.closed=!state.closed;state.order++
   this.command=cmd()
  }
 }
}
export function roomSpots(kind,res,floor){
 const hall=floor-1
 const views={
  dorm:[['窗边',[.131,1.538,-3.062],[.153,.698,-5.45],63],['书桌',[.096,1.31,-.35],[1.45,1.092,-1.717],54]],
  dining:[['取餐台',[.96,1.466,-4.64],[-2.54,1.79,-7.17],54],['午餐',[.26,1.52,3.06],[3.66,1.061,5.06],55]],
  library:floor===1?[['阅览桌',[.164,1.51,6.72],[3.07,1.113,8.452],51],['天井',[.435,2.19,-5.656],[-.287,7.72,5.63],70]]:[['中庭',[.282,6.27+4.6*(hall-1),16.619],[.17,3.88,.44],67],['窗边',[-1.76,6.27+4.6*(hall-1),-19.42],[.114,2.38+3.9*(hall-1),-28.23],64]]
 }
 const spots=views[kind]
 spots.push(['回到入口',res.path[0][0],res.path[0][1],66])
 return spots
}
