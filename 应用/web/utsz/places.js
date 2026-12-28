import {itinerary} from './itinerary.js'
import * as T from 'three'
const bound=(x,y)=>Math.floor(x/72)+Math.floor(y/72)*512
const sc=x=>Math.floor(x/72)
const V=(...p)=>new T.Vector3(...p)
const districts={HIT:'哈尔滨工业大学（深圳）',HIT2:'哈尔滨工业大学（深圳）',TH:'清华大学深圳国际研究生院',TH1:'清华大学深圳国际研究生院',SZU:'深圳大学丽湖校区',SUST:'南方科技大学',SPORT:'大学城体育中心',PKU:'北京大学深圳研究生院',PKU2:'北京大学深圳研究生院'}
const kind={dormitory:'学生公寓',school:'校园建筑',college:'教学楼',university:'教学楼',residential:'住宅楼',apartments:'公寓',industrial:'产业园',commercial:'商业建筑',bridge:'连廊',roof:'附属建筑',office:'办公楼',grandstand:'看台',hospital:'医院',retail:'商铺',construction:'在建建筑'}
const custom={175:['琳恩图书馆','南方科技大学','books'],632:['大学城图书馆','深圳大学城','library'],26:['哈工大主楼','','gate',6],236:['海洋大楼','','waves'],70:['汇丰商学院','','pku'],19:['荔园公寓','','home'],14:['荔园一食堂','','food'],74:['大学城体育场','','field',6],156:['一丹图书馆','','books'],211:['医学部图书馆','','books'],42:['国际设计学院','','design'],247:['清华国际一期','','college'],226:['清华信息大楼','','hall'],112:['涵泳图书馆','','books'],182:['南科大会堂','','hall'],200:['文汇礼堂','','hall'],60:['国际法学院','','college'],71:['羽毛球馆','','field'],243:['能源环境大楼','','waves'],17:['学生活动中心','','design'],197:['至快体育馆','','field']}
function inside(p,x,z){
 let yes=false
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const a=p[i],b=p[j]
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes
 }
 return yes
}
function distance(p,x,z){
 if(inside(p,x,z))return 0
 let d=1e8
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  let [a,b]=p[j],u=p[i][0]-a,v=p[i][1]-b
  let s=T.MathUtils.clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1),0,1)
  d=Math.min(d,(x-a-s*u)**2+(z-b-s*v)**2)
 }
 return Math.sqrt(d)
}
export async function directory(city,scenes){
 const load=async key=>new Response((await fetch('./mesh/'+key+'.gz')).body.pipeThrough(new DecompressionStream('gzip'))).json()
 const src=await load('footprints.json')
 const list=new Map(),grid=new Map(),main=[]
 for(const [key,row] of Object.entries(src)){
  const id=+key,[zone,typ,paths]=row
  const [raw,x,y,z,h]=city.lookup[id]
  const [title,sub,icon,lift=0]=custom[id]||[],shot=scenes.findIndex(s=>s.id===id)
  let lowX=1e9,lowZ=1e9,hiX=-1e9,hiZ=-1e9
  for(const [u,v] of paths[0]){lowX=Math.min(lowX,u);hiX=Math.max(hiX,u);lowZ=Math.min(lowZ,v);hiZ=Math.max(hiZ,v)}
  const radius=.5*Math.hypot(hiX-lowX,hiZ-lowZ)
  let center=V(x,y+h*.49,z),tip=V(x,y+h+lift,z)
  if(id===632)tip.set(-375,49,414)
  const book=itinerary[id],site=book&&scenes[shot]
  const a={id,plot:[lowX,lowZ,hiX,hiZ],name:title||site?.name||raw||kind[typ]||'城市建筑',sub:sub||site?.sub||districts[zone]||'深圳 · 南山',known:!!raw||!!book,tip,icon:book?'place'+id:icon,frames:book?.frames,center,position:V(x,y,z),paths,h,shot,radius}
  list.set(id,a)
  for(let i=sc(lowX-3);i<=sc(hiX+3);i++)for(let j=sc(lowZ-3);j<=sc(hiZ+3);j++){
   let k=i+j*512;if(!grid.has(k))grid.set(k,[])
   grid.get(k).push(a)
  }
  if(book)main.push(a)
 }
 let bridge={id:-5,name:'彩虹桥',sub:'大沙河生态长廊',icon:'place-5',frames:itinerary[-5].frames,position:V(92.701,19.8,339.192),tip:V(92.701,34,339.192),center:V(92.701,25,339.192),h:15,shot:5,radius:64,known:true}
 main.push(bridge);list.set(-5,bridge)
 function where(pos,tolerance=3.1){
  let pick=null,dist=1e6
  if(Math.abs(pos.x-92.701+(pos.z-339.192)*.40174)<5.7&&Math.abs(pos.z-339.192)<31.4&&pos.y>19&&pos.y<35)return bridge
  for(const b of grid.get(bound(pos.x,pos.z))||[]){
   if(pos.y<b.position.y-.92||pos.y>b.tip.y+Math.max(7,b.h*.23))continue
   const dz=distance(b.paths[0],pos.x,pos.z)
   if(dz>tolerance||b.paths.slice(1).some(r=>inside(r,pos.x,pos.z)))continue
   const value=dz+Math.abs(b.position.y+b.h-pos.y)*.003
   if(value<dist){dist=value;pick=b}
  }
  return pick
 }
 const stamps=new WeakMap(),cuts=[]
 let eyeId=0
 function shielded(a,eye,margin=0){
   const p=a.tip,dx=p.x-eye.x,dz=p.z-eye.z,dy=p.y-eye.y
   const d=Math.hypot(dx,dz)
   if(d<8.1)return false
   const start=3/d,end=1-5/d,count=++eyeId
   let col=sc(eye.x+start*dx),row=sc(eye.z+start*dz),s=start
   const stepX=Math.sign(dx),stepZ=Math.sign(dz)
   let stopX=stepX?((col+(stepX>0))*72-eye.x)/dx:Infinity
   let stopZ=stepZ?((row+(stepZ>0))*72-eye.z)/dz:Infinity
   const dtX=72/Math.abs(dx),dtZ=72/Math.abs(dz)
   while(s<end){
     const g=grid.get(col+512*row)
     if(g)for(const q of g){
       if(q===a||stamps.get(q)===count)continue
       stamps.set(q,count)
       let y0=q.position.y-1.2-eye.y,y1=q.position.y+q.h-.7+margin-eye.y
       if(Math.min(0,dy)>y1||Math.max(0,dy)<y0)continue
       let lo=start,hi=end
       if(Math.abs(dy)>.00001){
        const m=y0/dy,n=y1/dy
        lo=Math.max(lo,Math.min(m,n));hi=Math.min(hi,Math.max(m,n))
       }
       if((hi-lo)*d<.18)continue
       const box=q.plot
       const xx=dx*lo+eye.x,xz=dz*lo+eye.z,X=dx*hi+eye.x,Z=dz*hi+eye.z
       if(Math.min(xx,X)>box[2]||Math.max(xx,X)<box[0]||Math.min(xz,Z)>box[3]||Math.max(xz,Z)<box[1])continue
       cuts.length=0
       for(const ring of q.paths){
         for(let i=0,j=ring.length-1;i<ring.length;j=i++){
           const u=ring[j],v=ring[i],hx=v[0]-u[0],hz=v[1]-u[1]
           const det=dx*hz-dz*hx
           if(Math.abs(det)<1e-9)continue
           const relX=u[0]-eye.x,relZ=u[1]-eye.z,k=(relX*dz-relZ*dx)/det
           if(k<0||k>1)continue
           const t=(relX*hz-relZ*hx)/det
           if(t>lo&&t<hi)cuts.push(t)
         }
       }
       if(cuts.length>1)cuts.sort((i,j)=>i-j)
       cuts.push(hi)
       for(const k of cuts){
         if((k-lo)*d>.18){
           const f=(k+lo)*.5,x=eye.x+dx*f,z=eye.z+dz*f
           if(inside(q.paths[0],x,z)){
             let gap=false
             for(let i=1;i<q.paths.length;i++)if(inside(q.paths[i],x,z)){gap=true;break}
             if(!gap)return true
           }
         }
         lo=k
       }
     }
     if(stopX<stopZ){col+=stepX;s=stopX;stopX+=dtX}
     else {row+=stepZ;s=stopZ;stopZ+=dtZ}
   }
   return false
 }
 function blocked(a,eye){
  const p=a.tip,x=p.x-eye.x,z=p.z-eye.z,d=Math.hypot(x,z)
  const t=Math.max(0,d-5)
  for(let i=3;i<t;i+=Math.max(5,d/97)){
   let X=eye.x+i*x/d,Z=eye.z+i*z/d,Y=eye.y+(p.y-eye.y)*i/d
   if(Y>191)continue
   const cell=grid.get(bound(X,Z))
   if(!cell)continue
   for(let b of cell)if(a!==b&&Y<b.position.y+b.h-.7&&Y>b.position.y-1.2&&inside(b.paths[0],X,Z)&&!b.paths.slice(1).some(p=>inside(p,X,Z)))return true
  }
  return false
 }
 function at(ray,depth){
   if(!Number.isFinite(depth)||depth<=0)return null
   const epsilon=Math.min(1.7,Math.max(.15,depth*.0018))
   const target=ray.ray.at(depth,V())
   const visible=city.buildings.filter(b=>b.visible&&b.geometry.boundingBox.distanceToPoint(target)<epsilon+1.65)
   ray.near=Math.max(0,depth-epsilon);ray.far=depth+epsilon
   const q=ray.intersectObjects(visible,false)[0]
   if(!q)return null
   let index=q.faceIndex
   for(const [id,n] of q.object.userData.ids){
    if(index<n){
      if(list.has(id))return list.get(id)
      const {x,y,z}=q.point,dx=x-92.701,dz=z-339.192
      const across=Math.abs(.928*dx+.373*dz),span=Math.abs(.928*dz-.373*dx)
      if(across<6.64&&span<33.46&&y>=18.06&&y<35.35)return bridge
      const u=x-339.13,v=z-731.72
      if(y>=25.46&&y<26.2&&Math.hypot(u-.0153*v,Math.max(0,Math.abs(v+.0153*u)-42))<53.1)return list.get(74)
      return null
    }
    index-=n
   }
   return null
 }
 function gallery(id){
  let a=list.get(id)
  if(!a)return null
  let r=Math.max(23,a.radius*1.32,a.h*.88),target=a.center,eye=target.clone().add(V(1.31*r,r*.99,.819*r))
  let score=-Infinity
  for(let i=0;i<16;i++){
   let ang=i*Math.PI/8,at=target.clone().add(V(1.58*r*Math.sin(ang),Math.max(a.h*.67,r*.776),1.58*r*Math.cos(ang)))
   let s=Math.cos(ang-.69)
   if(blocked(a,at))s-=3
   if(where(at,3))s-=10
   if(s>score){score=s;eye=at}
  }
  return {id,name:a.name,sub:a.sub,aim:target.toArray(),eye:eye.toArray(),fov:43}
 }
 return {main,list,where,at,blocked,shielded,gallery}
}
