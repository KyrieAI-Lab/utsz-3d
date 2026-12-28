import * as T from 'three'
import {electricCoach,evForms} from './electric44.js'
export {evForms}
const {PI,round,min,max,cos,sin,asin,sqrt,abs,pow,atan2}=Math,TAU=2*PI
const V=T.Vector3,pt=(x,y,z)=>new V(x,y,z)
const between=(a,b,t)=>a.clone().lerp(b,t)
const span=(n,a=0,b=1)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)
const lerp=(a,b,l)=>a+(b-a)*l
const unit=x=>max(0,min(1,x))
const sstep=t=>t*t*(3-2*t)
const material={
 paint:0,pane:1,rubber:2,alloy:3,tail:4,lens:5,ochre:6,sign:7,box:8,plate:9,roof:10,piano:11,trim:12,signal:13,stop:14,diode:15,bay:16,plateMark:17,brake:18,smoke:19,bus:20
}
const M=material
function profile(rows,x,j){
 if(x<=rows[0][0])return rows[0][j]
 for(let i=1;i<rows.length;i++){
  let b=rows[i]
  if(b[0]<x)continue
  let a=rows[i-1],c=rows[i-2]||a,d=rows[i+1]||b
  let h=b[0]-a[0],u=unit((x-a[0])/h)
  let alpha=(b[j]-c[j])/(b[0]-c[0]),beta=(d[j]-a[j])/(d[0]-a[0])
  if(i>1&&(b[j]-a[j])*(a[j]-c[j])<=0)alpha=0
  if(i<rows.length-1&&(d[j]-b[j])*(b[j]-a[j])<=0)beta=0
  return lerp(a[j],b[j],sstep(u))+h*((u*u-2*u+1)*u*alpha+(u-1)*u*u*beta)
 }
 return rows[rows.length-1][j]
}
class Clay{
 constructor(){
  this.v=[];this.n=[];this.c=[];this.f=[]
 }
 add(p,n,c){
  this.v.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.c.push(c)
 }
 quad(a,b,c,d,m,hint=null){
  let n=b.clone().sub(a).cross(d.clone().sub(a))
  if(n.lengthSq()<1e-13)n=b.clone().sub(a).cross(c.clone().sub(a))
  n.normalize()
  if(hint&&n.dot(hint)<0)n.negate()
  const k=this.c.length
  for(let p of [a,b,c,d])this.add(p,n,m)
  this.f.push(k,k+1,k+2,k,k+2,k+3)
 }
 sheet(points,m,out){
  const cols=points[0].length,rows=points.length,base=this.c.length
  for(let i=0;i<rows;i++){
   for(let j=0;j<cols;j++){
    const v=points[i][j]
    let u=points[i][min(j+1,cols-1)].clone().sub(points[i][max(j-1,0)])
    let d=points[min(i+1,rows-1)][j].clone().sub(points[max(i-1,0)][j])
    let n=u.cross(d)
    let outward=typeof out==='function'?out(v,i,j):out
    if(n.lengthSq()<1.e-12)n=outward
    else if(n.dot(outward)<0)n.negate()
    this.add(v,n.normalize(),m)
    if(i&&j){
     let k=base+i*cols+j
     this.f.push(k-cols-1,k-cols,k,k-cols-1,k,k-1)
    }
   }
  }
 }
 slab(x,y,z,a,b,c,m){
  let i=x-a*.5,j=x+a*.5,l=y-b*.5,h=y+b*.5,r=z-c*.5,t=z+c*.5
  for(let d of [i,j])this.quad(pt(d,l,r),pt(d,l,t),pt(d,h,t),pt(d,h,r),m,pt(Math.sign(d-x),0,0))
  for(let d of [r,t])this.quad(pt(i,l,d),pt(j,l,d),pt(j,h,d),pt(i,h,d),m,pt(0,0,Math.sign(d-z)))
  for(let d of [l,h])this.quad(pt(i,d,r),pt(i,d,t),pt(j,d,t),pt(j,d,r),m,pt(0,Math.sign(d-y),0))
 }
 rod(a,b,w,m,n=6,f=1){
  let t=b.clone().sub(a).normalize()
  let u=(abs(t.y)<.926?pt(0,1,0):pt(1,0,0)).cross(t).normalize(),v=t.clone().cross(u)
  let radial=span(n,0,TAU).map(a=>u.clone().multiplyScalar(w*cos(a)).addScaledVector(v,w*sin(a)))
  this.sheet([radial.map(v=>a.clone().add(v)),radial.map(v=>b.clone().addScaledVector(v,f))],m,(p,i,j)=>radial[j].clone())
 }
 bulb(x,y,z,w,h,d,m,N=9,K=5){
  const center=pt(x,y,z)
  this.sheet(span(K,-PI*.4999,PI*.4999).map(t=>span(N,0,TAU).map(s=>pt(x+w*cos(t)*cos(s),y+h*sin(t),z+d*cos(t)*sin(s)))),m,p=>p.clone().sub(center))
 }
 geometry(){
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.v,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
  g.setAttribute('finish',new T.Float32BufferAttribute(this.c,1))
  const p=g.attributes.position.array,ns=g.attributes.normal.array,f=this.f
  let write=0,flips=0
  for(let i=0;i<f.length;i+=3){
    const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3
    const dx=p[b]-p[a],dy=p[b+1]-p[a+1],dz=p[b+2]-p[a+2]
    const ux=p[c]-p[a],uy=p[c+1]-p[a+1],uz=p[c+2]-p[a+2]
    const x=dy*uz-dz*uy,y=dz*ux-dx*uz,z=dx*uy-dy*ux
    if(x*x+y*y+z*z<1.e-15)continue
    const flip=x*(ns[a]+ns[b]+ns[c])+y*(ns[a+1]+ns[b+1]+ns[c+1])+z*(ns[a+2]+ns[b+2]+ns[c+2])<0
    f[write++]=a/3;f[write++]=(flip?c:b)/3;f[write++]=(flip?b:c)/3
    flips+=+flip
  }
  g.userData.repairs={flips,degenerate:(f.length-write)/3}
  f.length=write
  g.setIndex(f)
  return g
 }
}
function axle(C,x,R,w,s,lod,j){
 const z=w*s,side=pt(0,0,s),fine=lod===2,steps=fine?24:lod===1?14:9,angles=span(steps,0,TAU)
 const p=(t,r,d)=>pt(x+cos(t)*r*R,R*(1.014+sin(t)*r),z+s*d)
 function sweep(ring,m){
  C.sheet(ring.map(([r,d])=>angles.map(a=>p(a,r,d))),m,(q,i,k)=>pt(cos(angles[k]),0,s*.535))
 }
 sweep(fine?[[.96,-.218],[1,-.182],[1,-.037],[.974,-.006],[.922,.013],[.736,.019],[.659,.011]]:[[1,-.188],[1,0],[.67,.011]],M.rubber)
 sweep([[.667,.023],[.581,.025]],M.alloy)
 sweep([[.59,.018],[.034,.018]],fine?M.brake:M.trim)
 if(!lod)return
 if(fine){
  sweep([[.845,.017],[.825,.021],[.819,.018]],M.piano)
  sweep([[.542,.024],[.509,.024]],M.piano)
  C.slab(x-.389*R,.95*R,z-.003*s,.106,.143,.056,M.stop)
 }
 for(let t of span(fine?10:5,.18,TAU+.18).slice(1)){
  const next=t+(j===2?-.072:.109)
  C.quad(p(t-.272,.138,.046),p(t+.272,.138,.046),p(next+.102,.622,.036),p(next-.102,.622,.036),M.alloy,side)
  if(fine)C.quad(p(t+.272,.138,.045),p(t+.326,.138,.029),p(next+.179,.617,.025),p(next+.102,.617,.036),M.trim,side)
 }
 sweep([[.211,.041],[.169,.054],[.01,.057]],M.alloy)
 if(fine){
  for(let t of span(5,0,TAU).slice(1)){
   let q=p(t,.131,.064)
   C.quad(q.clone().add(pt(-.009,.009,0)),q.clone().add(pt(.009,.009,0)),q.clone().add(pt(.009,-.009,0)),q.clone().add(pt(-.009,-.009,0)),M.piano,side)
  }
 }
}
function plate(C,x,y,s,lod,type=M.plate){
 C.slab(x,y,0,.021,.164,.461,M.piano)
 C.slab(x+s*.0128,y,0,.013,.138,.442,type)
 if(lod>1){
  for(let j=0;j<8;j++){
   const z=(j-3.5)*.0502,axis=pt(s,0,0)
   const stroke=(u,v,w,h)=>{
     const corner=(a,b)=>pt(x+s*.0212,y+v+b*h,z+u+a*w)
     C.quad(corner(-.5,-.5),corner(-.5,.5),corner(.5,.5),corner(.5,-.5),M.plateMark,axis)
   }
   stroke(-.0125,.002,.008,.073)
   stroke(.012,j%3===1?-.016:.016,.008,.039)
   stroke(0,j%2===0?.036:-.031,.027,.009)
   stroke(0,-.001,.023,.009)
  }
 }
}


export function coachwork(type,spec,lod){
 if(type>=7)return electricCoach(type,spec,lod,{Clay,M,pt,span,profile})
 const C=new Clay(), [L,W,H,S,R]=spec,a=L*.5,b=W*.5
 const van=type===3,bus=type===4,truck=type===5,compact=type===6,suv=type===1,taxi=type===2
 const work=bus||van||truck
 const wheels=bus?[-.545,.57]:truck?[-.548,.718]:suv?[-.654,.642]:compact?[-.618,.622]:[-.621,.63]
 const height=truck?2.402:H
 const fine=lod===2,middle=lod>0
 const y0=R*.515,hip=suv||van||bus
 const butt=van||bus?-.978:truck?.251:compact?-.894:suv?-.913:taxi?-.68:-.768
 const tail=van?-.88:bus?-.952:truck?.281:compact?-.663:suv?-.712:taxi?-.381:-.418
 const visor=van?.632:bus?.961:truck?.824:compact?.167:suv?.231:taxi?.206:.181
 const bonnet=van?.928:bus?.994:truck?.991:compact?.624:suv?.593:taxi?.596:.614
 const width=bus?.964:truck?.932:van?.867:suv?.812:compact?.732:.737
 const skin=bus?M.box:M.paint
 const squares=work?.025:.056
 const sections=work?[
  [-1,.836,.91],[-.985,.951,.959],[-.962,.984,.989],[-.87,1,1],[-.47,1,1],[.67,1,1],[.913,.987,.983],[.979,.933,.936],[1,.768,.837]
 ]:[
  [-1,.662,.849],[-.992,.806,.92],[-.958,.926,.985],[-.906,.966,1.037],[-.736,1.001,1.06],[-.566,1.007,1.056],[-.266,.993,1.036],[.12,.977,.997],[.45,.99,.972],[.616,1.,.971],[.785,.981,.935],[.926,.913,.857],[.986,.782,.783],[1,.649,.757]
 ]
 const sideWidth=u=>b*profile(sections,u,1)
 const shoulder=u=>S*profile(sections,u,2)
 let tX=new Set([-1.,1.,butt,bonnet])
 for(let [k] of sections)tX.add(k)
 if(middle)for(let t of [-.977,-.71,-.486,-.209,.663,.944,.999])tX.add(t)
 for(let w of wheels){
  for(let k of span(fine?14:9,0.,PI)){
   const t=w+(R+.056)*cos(k)/a
   if(t>-.99&&t<.99)tX.add(t)
  }
 }
 const order=Array.from(tX).sort((a,b)=>a-b)
 const xAt=(u,side,level)=>{
  let r=sideWidth(u),y=shoulder(u)
  let p=min(abs(u-wheels[0]),abs(u-wheels[1]))*a
  let floor=p<=R+.056?R+sqrt(max(0,(R+.056)**2-p*p)):y0
  if(level===0)return pt(u*a,floor,side*r*(.954-.043*(1-sstep(unit((floor-y0)*2.3)))))
  if(level===1)return pt(u*a,lerp(floor,y,.176),side*r*.985)
  if(level===2)return pt(u*a,lerp(floor,y,.686),side*r*1.008)
  if(level===3)return pt(u*a,lerp(floor,y,.908),side*r*.997)
  if(level===4)return pt(u*a,y,side*r*.945)
  return pt(u*a,y+.022,side*r*.913)
 }
 for(let s of [-1,1]){
  let axis=pt(0,0,s)
  C.sheet(order.map(u=>(middle?[0,1,2,3,4,5]:[0,2,4,5]).map(k=>xAt(u,s,k))),skin,axis)
  const threshold=span(middle?7:1,wheels[0]+(R+.061)/a,wheels[1]-(R+.061)/a)
  C.sheet(threshold.map(u=>[0.,.058].map(v=>pt(u*a,y0+v,sideWidth(u)*s*.973))),suv?M.piano:M.trim,axis)
  if(bus||taxi||van){
   const samples=order.filter(u=>u>-.933&&u<.977)
   C.sheet(samples.map(u=>[.614,.817].map(y=>pt(u*a,y*S,s*(sideWidth(u)*1.012+.008)))),taxi?M.ochre:bus?M.paint:M.trim,axis)
  }
  for(let [index,w] of wheels.entries()){
   let x=w*a
   const arc=span(fine?18:10,-.27,PI+.27)
   C.sheet(arc.map(t=>[.044,.085].map((u,l)=>pt(x+(R+u)*cos(t),R+(R+u)*sin(t),s*sideWidth(w+(R+u)*cos(t)/a)*(l?1.013:1.026)))),suv||truck?M.rubber:M.paint,axis)
   C.sheet(arc.map(t=>[.19,-.011].map(q=>pt(x+(R+.048)*cos(t),R+(R+.048)*sin(t),s*(b-q)))),M.rubber,axis)
   axle(C,x,R,b-.032,s,lod,type)
  }
  if(middle&&!work){
   let x0=wheels[0]-.083,x1=bonnet-.11
   for(let u of [x0,-.058,x1]){
    const at=v=>pt((u+(1.-v)*.026)*a,lerp(y0+.044,shoulder(u),v),s*(sideWidth(u+.026*(1-v))*(.976+.042*sin(PI*v*.86))+.001))
    let x=span(7,.05,.998).filter(t=>min(...wheels.map(k=>abs(k-u)*a))>R+.07||at(t).y>2*R+.062)
    if(x.length>1)C.sheet(x.map(t=>[at(t),at(t).add(pt(.009,0,0))]),M.rubber,axis)
   }
   for(let u of [-.451,.062]){
    C.bulb(u*a,shoulder(u)-.091,s*sideWidth(u)*1.009,.122,.026,.024,M.trim,7,3)
    C.bulb(u*a,shoulder(u)-.073,s*sideWidth(u)*1.026,.095,.018,.026,M.alloy,7,3)
   }
  }
 }
 const roofH=(u,t)=>height-(work?.034:.071)*t*t-.018-(work?.031:.079)*pow(abs(2*u-1),3)
 const atRoof=(u,t)=>pt(lerp(tail,visor,u)*a-(work?.014:.095)*t*t*(2*u-1),roofH(u,t),b*width*t*(1.-squares*(2*u-1)**2))
 const basePoint=(x,t)=>pt(x*a,shoulder(x)+.022+.052*(1.-t*t),t*sideWidth(x)*.913)
 const rearPoint=t=>basePoint(butt,t)
 const hoodPoint=t=>basePoint(bonnet,t)
 const spanY=span(fine?16:middle?8:5,-1,1)
 const frontEnd=s=>{
  let leading=s>0,begin=leading?bonnet:butt
  let station=order.filter(u=>leading?u>=begin:u<=begin)
  const end=station[leading?station.length-1:0]
  if(!leading&&truck)return
  const hull=(x,t)=>{
   let u=unit(abs(x-begin)/abs(end-begin))
   let p=basePoint(x,t)
   p.y+=(leading?.033:.048)*sin(u*PI)*(.453+.547*(1.-abs(t)))
   if(!work)p.y+=.015*pow(abs(sin(t*PI*1.36)),4.)
   return p
  }
  C.sheet(station.map(u=>spanY.map(t=>hull(u,t))),skin,pt(0,1,0))
  if(fine&&(leading||!work))for(let side of [-1,1]){
    C.sheet(station.map(x=>[.704,.719].map(t=>hull(x,side*t).add(pt(0,.007,0)))),M.trim,pt(0,1,0))
  }
 }
 frontEnd(-1);frontEnd(1)
 const post=(forward,t,h)=>{
  const base=forward?hoodPoint(t):rearPoint(t),high=atRoof(Number(forward),t)
  const p=between(base,high,h)
  p.x+=(forward?1:-1)*sin(PI*h)*(work?.046:.097)*(1.-t*t)
  p.y+=sin(PI*h)*(.027+.018*(1-t*t))
  return p
 }
 for(let front of [false,true]){
  let sign=front?1:-1,axis=pt(sign,.59,0)
  const low=bus&&!front?.344:.103,high=bus?.793:.927
  const pane=(from,end,l,h,count,coarse,m)=>{
   C.sheet(span(coarse,l,h).map(t=>span(count,from,end).map(u=>post(front,u,t))),m,axis)
  }
  const fac=front?M.pane:van||truck?skin:M.smoke
  const n=fine?12:middle?8:4
  pane(-1,1,0,low,n,1,skin)
  pane(-1,1,high,1,n,1,skin)
  for(let s of [-1,1]){
   pane(.928*s,s,low,high,1,3,skin)
   pane(.889*s,.928*s,low,high,1,3,M.piano)
  }
  pane(-.889,.889,low,high,n,middle?5:3,fac)
  if(middle&&front){
   if(!bus){
    for(let i=0;i<2;i++){
     let t1=i*.82-.792
     C.rod(post(true,t1,.125).add(pt(.012,.008,0)),post(true,t1+.667,.186).add(pt(.023,.027,0)),.009,M.rubber,4)
    }
   }else{
    C.slab(a+.034,2.779,0,.022,.281,1.781,M.piano)
    for(let j=-5;j<=5;j++)C.slab(a+.051,2.779,j*.122,.009,.117,.077,M.signal)
   }
  }
 }
 const top=(a,b,c,d,m)=>C.sheet(span(middle?6:2,a,b).map(u=>span(middle?9:4,c,d).map(t=>atRoof(u,t))),m,pt(0,1,0))
 if(!work&&middle&&!taxi){
  top(.082,.918,-.799,.799,M.smoke)
  top(0,.082,-1,1,skin);top(.918,1,-1,1,skin)
  top(.082,.918,-1,-.799,skin);top(.082,.918,.799,1,skin)
 }else top(0,1,-1,1,skin)


 for(let s of [-1,1]){
  const axis=pt(0,0,s)
  function flank(t,h){
   const p=basePoint(lerp(butt,bonnet,t),s),q=atRoof(t,s)
   const v=between(p,q,h)
   v.y+=.027*sin(h*PI)
   v.z+=s*.056*sin(h*PI)*sin(t*PI)
   return v
  }
  const topEdge=bus?.837:.911,low=bus?.188:.081
  const columns=bus?span(9,.032,.963):van?[.055,.679,.946]:truck?[.071,.935]:compact?[.087,.299,.531,.938]:suv?[.096,.338,.544,.935]:[.083,.496,.943]
  const face=(u,v,h,k,m,n=3,l=2)=>C.sheet(span(l,h,k).map(d=>span(n,u,v).map(x=>flank(x,d))),m,axis)
  face(0,1,0,low,skin,10,1);face(0,1,topEdge,1,skin,10,1)
  let start=0
  for(let i=0;i<columns.length;i++){
   let f=columns[i]
   if(i===0){face(0,f,low,topEdge,skin);start=f;continue}
   let size=i===columns.length-1?0:bus?.014:.023
   face(start,f-size,low,topEdge,van&&i===1?skin:i===1&&!taxi&&type!==0?M.smoke:M.pane,middle?6:2,middle?4:2)
   if(size)face(f-size,f+size,low,topEdge,M.piano,1,3)
   start=f+size
  }
  face(start,1,low,topEdge,skin)
  if(middle){
   for(let h of [low,topEdge]){
    let q=span(12,columns[0],columns.at(-1)).map(t=>flank(t,h).add(pt(0,0,s*.007)))
    C.sheet(q.map(p=>[p,p.clone().add(pt(0,.016,0))]),h===low?M.alloy:M.trim,axis)
   }
   const v=flank(.849,.081)
   const arm=v.clone().add(pt(0.,.091,.153*s))
   C.rod(v,arm,.031,M.piano)
   C.bulb(arm.x,arm.y,arm.z,.106,.079,.141,M.paint)
   C.bulb(arm.x-.061,arm.y,arm.z,.054,.063,.112,M.smoke,7,4)
   C.bulb(arm.x+.056,arm.y-.027,arm.z,.053,.011,.126,M.diode,7,3)
   if(suv||van){
    const rr=span(5,.041,.94).map(u=>atRoof(u,.828*s).add(pt(0,.031,0)))
    for(let i=1;i<rr.length;i++)C.rod(rr[i-1],rr[i],.028,M.alloy,5)
   }
   if(bus){
    for(let x of [a*.763,-a*.126]){
     C.slab(x,1.42,s*(b+.009),1.128,2.542,.033,M.piano)
     for(let e of [-1,1])C.slab(x+e*.261,1.65,(b+.027)*s,.466,1.78,.029,M.pane)
    }
   }
  }
 }
 if(bus)C.slab(-.565,H+.059,0,4.26,.231,1.703,M.roof)
 if(taxi){
   C.slab(-.117,H-.039,0,.368,.107,.744,M.piano)
   C.slab(-.116,H+.084,0,.326,.174,.704,M.sign)
   for(const sign of [1,-1]){
     const at=-.116+.167*sign
     C.slab(at,H+.084,0,.012,.134,.612,M.piano)
     if(fine){
       const bars=[[0,.047,.069,.014],[0,0,.014,.098],
           [.067,-.005,.014,.089],[.12,-.005,.014,.089],[.0935,.04,.062,.014],[.0935,.001,.063,.013],
           [.263,0,.014,.105],[.263,.046,.045,.012],[.263,-.046,.045,.012]]
       const axis=pt(sign,0,0),at2=at+.0078*sign
       const stroke=(u,v,du,dv,k=0)=>{
         const corner=(x,y)=>pt(at2,H+.084+v+y*dv,-sign*(u-.134+x*du+k*y*dv))
         C.quad(corner(-.5,-.5),corner(.5,-.5),corner(.5,.5),corner(-.5,.5),M.signal,axis)
       }
       for(let b of bars)stroke(...b)
       for(let k of [-.65,.65])stroke(.185,0,.016,.099,k)
     }else C.slab(at+.007*sign,H+.084,0,.005,.066,.27,M.ochre)
   }
 }
 if(truck){
  C.slab(-a*.351,1.904,0,1.272*a,H-.785,W*.959,M.box)
  for(let s of [-1,1]){
   C.slab(-a*.346,1.37,(b-.016)*s,1.275*a,.292,.044,M.paint)
   if(middle){
    for(let x of [-.961,.22])C.slab(a*x,1.927,(b-.023)*s,.135,2.321,.072,M.trim)
    for(let z of [.28,.76])C.slab(-a*.997,1.913,z*s,.146,2.118,.042,M.alloy)
   }
  }
 }
 for(let sign of [-1,1]){
  const front=sign>0,axis=pt(sign,0,0)
  const rim=u=>{
   let q=abs(u)
   if(q<.685)return basePoint(sign,u/.685)
   let k=unit((q-.685)/.315),x=sign*(1-(work?.073:.106)*(1-Math.cos(k*PI*.5)))
   return basePoint(x,Math.sign(u))
  }
  function bodyCap(t,v){
   let p=rim(t),rise=p.y-y0
   let y=y0+rise*v
   const lip=.026*Math.sin(v*PI)
   const width=.957+.083*Math.sin(v*PI*.786)
   return pt(p.x+sign*(lip-.028*(1-v)),y,p.z*width)
  }
  for(let s of [-1,1]){
   let curve=[...span(middle?9:3,0,.685),...span(middle?8:3,.685,1).slice(1)].map(x=>x*s)
   C.sheet(curve.map(u=>[0.,.136,.42,.765,1].map(v=>bodyCap(u,v))),skin,axis)
   for(let j=0;j<=3;j++){
     let u=sign*lerp(1.,1.-(work?.073:.106),j/4.)
     let q=sign*lerp(1.,1.-(work?.073:.106),(j+1)/4.)
     const A=xAt(u,s,5),B=xAt(q,s,5),L0=xAt(u,s,0),R0=xAt(q,s,0)
     C.quad(A,B,R0,L0,skin,pt(0,0,s))
   }
   const lens=(t,h,d)=>{
    const u=lerp(front?.374:.291,.984,t)
    let p=bodyCap(u*s,lerp(.565+.168*t,.875+.055*t,h))
    p.x+=sign*d
    p.z+=s*Math.pow(t,3.)*.056
    p.y+=sin(PI*t)*.013
    return p
   }
   C.sheet(span(middle?7:3).map(t=>[lens(t,0,.019),lens(t,1,.021)]),front?M.piano:M.stop,axis)
   C.sheet(span(middle?7:3).map(t=>[lens(t,.123,.026),lens(t,.823,.026)]),front?M.lens:M.tail,axis)
   if(middle){
    C.sheet(span(9).map(t=>[lens(t,.701,.039),lens(t,.927,.038)]),front?M.diode:M.tail,axis)
    C.sheet(span(7).map(t=>[lens(t,.331,.034),lens(t,.413,.034)]),front?M.alloy:M.stop,axis)
    C.sheet([.88,.923,.98].map(t=>[lens(t,.153,.034),lens(t,.81,.036)]),front?M.signal:M.lens,axis)
    for(let d of [.18,.53]){
     const center=lens(d,.436,.034)
     C.bulb(center.x,center.y,center.z,.023,.053,.046,front?M.smoke:M.stop,6,4)
    }
    const p=bodyCap(.639*s,.241)
    C.slab(p.x+.018*sign,p.y,p.z,.062,front?.098:.046,.198,front?M.rubber:M.tail)
    if(!front&&!work){
      C.rod(pt(p.x-.06,.221,p.z),pt(p.x-.204,.221,p.z),.049,M.alloy,9)
    }
   }
  }
  C.slab(sign*(a-.013),y0+.045,0,.08,.113,1.419,M.rubber)
  let X=sign*(a+.023)
  if(front){
   const w=bus?.381:suv?.389:.337,h=S*(bus?.423:.31)
   C.slab(X,y0+h*.86,0,.029,h,w*W*1.27,M.trim)
   C.slab(X+sign*.018,y0+h*.86,0,.021,h*.922,w*W*1.205,M.rubber)
   if(middle){
    for(let k=0;k<4;k++)C.slab(X+sign*.041,y0+h*(.513+.209*k),0,.013,.014,w*W*1.14,M.trim)
    C.slab(X+sign*.011,S*.692,0,.016,.026,w*W*1.003,M.alloy)
   }
   if(!bus)plate(C,X+.054,y0+h*.921,1,lod)
  }else{
   if(lod&&compact)C.slab(X-.013,S*.778,0,.018,.043,b*1.42,M.tail)
   if(middle&&!work)C.slab(X-.013,S*.623,0,.015,.015,b*1.188,M.alloy)
   plate(C,X-.014,y0+.255,-1,lod)
  }
 }
 if(fine)C.slab(0,y0+.04,0,L*.938,.079,W*.831,M.rubber)
 return C.geometry()
}
