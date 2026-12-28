export const evForms=[
 [4.800,1.875,1.460,.912,.342],
 [4.925,1.960,1.735,1.079,.387],
 [3.780,1.715,1.580,.979,.309]
]
const {abs,sin,cos,min,max,sqrt,PI}=Math,TAU=2*PI
const mix=(a,b,t)=>a+(b-a)*t
const clamp=x=>max(0,min(1,x))
function ease(x){const t=clamp(x);return t*t*(3-2*t)}
const sorted=values=>[...new Set(values)].sort((a,b)=>a-b)
const design=[
 {wheelbase:2.92,front:.885,tail:-.844,back:-.356,head:.193,cowl:.563,arch:.043,
  knots:[[-1,.876,.971,0],[-.974,.948,1.021,0],[-.88,.994,1.066,0],[-.844,.998,1.068,0],
   [-.63,1,1.09,.36],[-.356,.99,1.061,.867],[-.11,.981,1.028,1],[.051,.981,.999,.982],
   [.193,.984,.975,.87],[.409,.992,.971,.396],[.563,.998,.964,0],[.70,1,.954,0],[.884,.988,.842,0],
   [.957,.931,.748,0],[1,.804,.706,0]],
  pillars:[-.684,-.488,-.072,.412],window:.78, skirt:.125},
 {wheelbase:2.92,front:.960,tail:-.97,back:-.728,head:.238,cowl:.579,arch:.061,
  knots:[[-1,.866,1.011,0],[-.97,.954,1.026,0],[-.915,.986,1.035,.485],[-.807,.997,1.047,.865],
   [-.728,.999,1.052,.954],[-.4,.994,1.044,.99],[-.11,.99,1.021,1],[.125,.995,1.009,.996],
   [.238,.996,.993,.915],[.475,1,.983,.325],[.579,.999,.981,0],[.795,.994,.964,0],[.946,.96,.902,0],[1,.85,.857,0]],
  pillars:[-.832,-.48,-.06,.46],window:.834,skirt:.158},
 {wheelbase:2.50,front:.73,tail:-.953,back:-.699,head:.192,cowl:.696,arch:.05,
  knots:[[-1,.83,1.008,0],[-.953,.925,1.116,0],[-.879,.98,1.137,.431],[-.699,.99,1.108,.969],
   [-.349,.986,1.043,.995],[-.041,.98,1.01,1],[.192,.985,.99,.932],[.44,.997,.957,.489],
   [.696,1,.886,0],[.85,.978,.823,0],[.951,.912,.715,0],[1,.81,.661,0]],
  pillars:[-.792,-.552,-.027,.535],window:.773,skirt:.141}
]
export function electricCoach(type,spec,lod,{Clay,M,pt,span,profile}){
 const C=new Clay(),[L,W,H,S,R]=spec,a=L/2,b=W/2,k=type-7,d=design[k]
 const sedan=k===0,suv=k===1,mini=k===2,fine=lod===2,mid=lod>0
 const rw=a-d.front-d.wheelbase,fw=a-d.front
 const wheels=[rw,fw],limb=R+d.arch,base=d.skirt,up=pt(0,1,0)
 const archDist=x=>min(abs(a*x-rw),abs(a*x-fw))
 const roofHeight=H-(suv&&mid?.063:0)
 const cache=new Map()
 function section(u){
  if(cache.has(u))return cache.get(u)
  const depth=profile(d.knots,u,1)*b,y=profile(d.knots,u,2)*S
  const p=clamp(profile(d.knots,u,3))
  const crown=.031+.027*p,rail=mix(y+.031,roofHeight,p)-crown
  const inset=(suv?.14:mini?.165:.24)*ease((abs(u)-.788)/.212)
  const sec={z:depth,y,p,crown,rail,inset}
  cache.set(u,sec)
  return sec
 }
 function rocker(u){
  const off=archDist(u)
  return mid&&off<=limb+1e-8?R+sqrt(max(0,limb*limb-off*off)):base
 }
 function outline(u,v,h){
  const t=section(u),s=Math.sign(u)
  const wy=mix(h,t.y,v),f=(wy-base)/(t.y-base)
  const tuck=(suv?.035:.055)*(1-ease(f*2.75))+.012*ease((f-.925)*13.33)
  const z=t.z*(.945+.055*sin(f*PI*.916)+.013*ease((f-.804)*13.7)-.051*(1-ease(f*3)))
  const x=a*u-s*(t.inset+tuck*ease((abs(u)-.829)/.171))
  return pt(x,wy,z)
 }
 const body=(u,v,s)=>{const p=outline(u,v,rocker(u));p.z*=s;return p}
 const hip=(u,s)=>body(u,1,s)
 function cap(u,t){
  const f=section(u),p=hip(u,1)
  const q=abs(t)
  p.z*=t*mix(1,d.window,f.p)
  p.x+=Math.sign(u)*f.inset*(1-q*q*q)
  p.y=f.rail+f.crown*(1-t*t)
  if(!f.p)p.y+=.009*sin(PI*t*1.55)**4*(1-q*q)
  return p
 }
 function side(u,v,s){
  const p=hip(u,s).lerp(cap(u,s),v)
  p.z+=s*.025*sin(v*PI)*section(u).p
  return p
 }
 function fascia(s,t,h,offset=0){
  const p=outline(s,h,base),f=section(s)
  p.x+=s*(offset+f.inset*(1-abs(t)**3))
  p.z*=t
  p.y+=h*(cap(s,t).y-f.y)
  return p
 }
 const rim10=[0,.115,.305,.706,.91,1]
 const hValues=fine?[0,.09,.155,.349,.654,.853,.957,1]:mid?rim10:[0,.78,1]
 const vValues=fine?[-1,-.93,-.8,-.61,-.314,0,.314,.61,.8,.93,1]:mid?[-1,-.857,-.68,-.365,0,.365,.68,.857,1]:[-1,0,1]
 const stations=mid?d.knots.map(row=>row[0]):[-1,d.tail,d.back,-.1,d.head,d.cowl,1]
 if(mid){
  for(const wheel of wheels){
   for(const t of span(fine?15:9,0,PI))stations.push((wheel+limb*cos(t))/a)
   for(const sign of [-1,1])stations.push((wheel+(limb+.007)*sign)/a)
  }
  for(const p of d.pillars)stations.push(p)
 }
 let us=sorted(stations.filter(t=>t>=-1&&t<=1))
 const winLow=mid?.084:0,winHigh=mid?.92:1
 const spans=mid?[d.tail,d.pillars[0],d.pillars[1]-.022,d.pillars[1]+.022,d.pillars[2]-.026,d.pillars[2]+.026,d.pillars[3],d.cowl]:
   [d.tail,d.back,d.head,d.cowl]
 const panel=mid?[mini?M.piano:M.paint,M.smoke,M.piano,M.smoke,M.piano,M.pane,M.paint]:[M.smoke,M.pane,M.paint]
 let roofUs=sorted([...us.filter(x=>!mid||x<=d.tail||x>=d.cowl),...spans,d.back,d.head,-.11])
 if(mid)roofUs=sorted([...roofUs,...d.knots.map(row=>row[0]),...span(fine?9:5,d.tail,d.cowl),d.back+.036,d.head-.041])
 if(mid)us=roofUs=sorted([...us,...roofUs])
 else us=roofUs
 const range=(l,r)=>roofUs.filter(u=>u>=l&&u<=r)
 for(const s of [-1,1]){
  const outward=pt(0,0,s)
  C.sheet(us.map(u=>hValues.map(v=>body(u,v,s))),M.paint,outward)
  const glass=(l,r,h,k,m)=>{
   const U=range(l,r)
   if(U.length>1)C.sheet(U.map(u=>(fine&&k-h>.4?[h,.53,k]:[h,k]).map(v=>side(u,v,s))),m,outward)
  }
  if(mid){
   glass(d.tail,d.cowl,0,winLow,M.paint)
   glass(d.tail,d.cowl,winHigh,1,suv?M.piano:M.paint)
  }
  for(let i=1;i<spans.length;i++)glass(spans[i-1],spans[i],winLow,winHigh,panel[i-1])
  if(!mid)continue
  const chrome=range(d.pillars[0],d.pillars[3])
  C.sheet(chrome.map(u=>[0,.014].map(h=>side(u,winLow,s).add(pt(0,h,s*.005)))),mini?M.piano:M.trim,outward)
  for(const x of wheels){
   const T=span(fine?20:12,-.195,PI+.195)
   const edge=(t,delta,width)=>{
    const X=x+(limb+delta)*cos(t),Y=R+(limb+delta)*sin(t)
    const u=clamp((X/a+1)*.5)*2-1
    const panel=outline(u,(Y-base)/(section(u).y-base),base)
    return pt(panel.x,Y,s*min(panel.z+width+.006,b+.003+width*.4))
   }
   C.sheet(T.map(t=>[edge(t,-.004,-.24),edge(t,-.004,.008)]),M.rubber,outward)
   const back=T.map(t=>pt(x+(limb+.009)*cos(t),R+(limb+.009)*sin(t),s*(b-.269)))
   for(let j=1;j<back.length;j++){
    const idx=C.c.length
    for(const p of [back[j-1],back[j],pt(x,base,s*(b-.269))])C.add(p,outward,M.rubber)
    C.f.push(idx,idx+1,idx+2)
   }
   C.sheet(T.map(t=>[edge(t,-.006,.007),edge(t,sedan?.02:.046,.002)]),sedan?M.paint:M.piano,outward)
  }
  const sill=[rw+limb+.013,fw-limb-.013]
  const P=span(fine?9:4,...sill)
  C.sheet(P.map(x=>[.004,.041,.103].map(y=>pt(x,base+y,s*b*(y<.04?.915:y<.05?.985:.951)))),suv||mini?M.piano:M.paint,outward)
  C.sheet(P.map(x=>[.039,.055].map(y=>pt(x,base+y,s*b*.989))),mini?M.paint:M.trim,outward)
  for(const u of [mini?-.374:-.348,.057]){
   const p=body(u,.875,s)
   const h=mini?.019:.014
   C.slab(p.x,p.y,p.z+s*.009,.184,2*h,.019,M.piano)
   C.slab(p.x+.009,p.y+.004,p.z+s*.019,.163,h*1.21,.012,mini?M.piano:M.paint)
  }
  const skin=(x,h,lift=.0055)=>{
   const u=x/a
   const v=outline(u,h,base)
   v.z=s*(v.z+lift)
   return v
  }
  const seam=(line,width,mat=M.rubber)=>{
   C.sheet(line.map(([x,v])=>[-1,1].map(q=>skin(x+width*q,v))),mat,outward)
  }
  const doorEdge=rw+limb+.043
  const rearTop=(mini?-.532:-.46)*a
  const rearSeam=span(fine?14:6,.141,.996).map(v=>{
   const du=clamp((v-.328)/.653)
   const x=doorEdge+(rearTop-doorEdge)*ease(du)
   const dy=(section(x/a).y-base)*v+base-R
   return [max(x,rw+sqrt(max(0,(limb+.042)**2-dy*dy))),v]
  })
  seam(rearSeam,.0048)
  seam(span(fine?10:4,.141,.996).map(v=>[(d.pillars[2]+.016*(1-v))*a,v]),.0041)
  const frontDoor=min(fw-limb-.046,(d.pillars[3]-.063)*a)
  seam(span(fine?10:4,.141,.996).map(v=>[frontDoor-.017*sin(v*PI),v]),.0047)
  for(const f of [-1,1]){
   const alpha=f<0?(suv?.775:.743):suv?.797:.858
   const notch=(f<0?.12:suv?.042:.081)
   const amount=suv?.068:.116
   C.sheet(span(fine?8:4,.0,1).map(t=>[0,1].map(y=>{
    const h=alpha+(f<0?.093:.072)*t+notch*(.5-y)*(1-.812*t)
    return skin(f*(1-.004-amount*t)*a,h,.009)
   })),f<0?M.tail:suv?M.diode:M.lens,outward)
  }
  if(fine){
   const x=rw-.244
   if(s<0&&!mini){
    C.sheet(span(20,0,TAU).map(t=>[-1,1].map(q=>skin(x+cos(t)*(.098+.004*q),.847+sin(t)*(.099+.004*q)))),M.piano,outward)
   }
   C.sheet(span(12,doorEdge,frontDoor).map(x=>[.138,.151].map(h=>skin(x,h,.0073))),M.piano,outward)
  }
  const anchor=side(mini?.406:.343,.12,s),tip=anchor.clone().add(pt(-.052,.067,.13*s))
  C.rod(anchor,tip,.027,M.piano,6)
  C.bulb(tip.x,tip.y,tip.z,.13,.066,.128,suv?M.piano:M.paint,fine?10:6,fine?6:3)
  C.bulb(tip.x-.08,tip.y,tip.z,.046,.056,.111,M.smoke,6,3)
  if(fine)C.bulb(tip.x+.089,tip.y-.017,tip.z+s*.009,.044,.009,.098,M.lens,8,3)
 }
 const lid=(l,r,L,R,m)=>{
   const U=range(l,r),V=vValues.filter(t=>t>L&&t<R)
   if(U.length>1)C.sheet(U.map(u=>[L,...V,R].map(t=>cap(u,t))),m,up)
 }
 lid(-1,d.tail,-1,1,M.paint)
 lid(d.cowl,1,-1,1,M.paint)
 if(mid){
  const line=fine?.8:.857
  lid(d.tail,d.back,-line,line,M.smoke)
  lid(d.back,d.back+.036,-line,line,mini?M.paint:M.piano)
  lid(d.back+.036,d.head-.041,-line,line,mini?M.paint:M.smoke)
  lid(d.head-.041,d.head,-line,line,M.piano)
  lid(d.head,d.cowl,-line,line,M.pane)
  for(const s of [-1,1]){
   lid(d.tail,d.cowl,min(s,s*line),max(s,s*line),suv?M.piano:M.paint)
   if(fine){
    const strip=range(d.cowl,1)
    C.sheet(strip.map(u=>[.667,.695].map(t=>cap(u,t*s).add(pt(0,.005,0)))),M.trim,up)
   }
  }
 }else{
  lid(d.tail,d.back,-1,1,M.smoke)
  lid(d.back,d.head,-1,1,mini?M.paint:M.smoke)
  lid(d.head,d.cowl,-1,1,M.pane)
 }
 if(mid&&suv){
   const top=cap(d.head-.04,0)
   C.bulb(top.x,top.y+.022,0,.115,.061,.188,M.piano,10,5)
   C.slab(top.x+.103,top.y+.021,0,.015,.036,.253,M.smoke)
 }
 if(mid&&!sedan){
  const flap=(t,q)=>{
   const p=cap(d.back,t)
   return p.add(pt(-q*(mini?.143:.185)*(1-.26*t*t),q*.008+.006,0))
  }
  C.sheet(span(fine?13:8,-1,1).map(t=>[0,1].map(f=>flap(t,f))),mini?M.piano:M.paint,up)
  C.sheet(span(8,-1,1).map(t=>[0,-.034].map(h=>flap(t,1).add(pt(0,h,0)))),M.piano,pt(-1,0,0))
  C.slab(flap(0,1).x-.002,flap(0,1).y-.014,0,.017,.016,.412,M.tail)
 }
 if(fine)for(const u of [-.68,.121]){
  C.rod(cap(d.cowl-.026,u).add(pt(.011,.006,0)),cap(d.cowl-.062,u+.52).add(pt(.009,.009,0)),.008,M.piano,5)
 }
 for(const sign of [-1,1]){
  const front=sign>0,normal=pt(sign,0,0),accent=front?M.diode:M.tail
  const face=(z,h,delta)=>fascia(sign,z,h,delta)
  C.sheet(vValues.map(t=>hValues.map(h=>face(t,h,0))),M.paint,normal)
  const patch=(start,end,low,high,delta,mat,res=mid?8:2,rows=1)=>{
   const lowAt=typeof low==='number'?()=>low:low,highAt=typeof high==='number'?()=>high:high
   C.sheet(span(res,start,end).map(t=>span(rows).map(k=>face(t,mix(lowAt(t),highAt(t),k),delta))),mat,normal)
  }
  const pair=(l,r,y0,y1,offset,mat,n=mid?6:1,rows=1)=>{
   for(let s of [-1,1])patch(l*s,r*s,y0,y1,offset,mat,n,rows)
  }
  if(!mid){
   if(front&&!suv)pair(.46,.97,.691,.867,.034,M.lens)
   else patch(-.95,.95,.736,.838,.032,accent,4)
   patch(-.632,.632,.039,.288,.021,M.piano)
   const plate=base+(section(sign).y-base)*.447
   C.quad(pt(sign*(a+.002),plate-.069,-.24),pt(sign*(a+.002),plate-.069,.24),pt(sign*(a+.002),plate+.069,.24),pt(sign*(a+.002),plate+.069,-.24),21,normal)
   continue
  }
  const spanZ=suv?.86:mini?.755:.737
  const high=t=>front?(suv?.312:mini?.302:.239)+.052*t*t:.209-.052*t*t
  patch(-1,1,0,.083,.021,M.piano,12)
  patch(-spanZ,spanZ,.045,high,.031,M.rubber,14,2)
  patch(-spanZ,spanZ,.043,.074,.044,M.trim,12)
  if(front&&fine){
   for(let n=1;n<=3;n++){
    const y=.061+n*.046
    patch(-spanZ+.085,spanZ-.085,y,y+.015,.041,M.trim,10)
   }
  }
  if(front&&sedan){
   const y=t=>.688+(.267*(abs(t)-.37))
   pair(.375,.973,t=>y(t)-.039,t=>y(t)+.152,.021,M.piano)
   pair(.453,.929,t=>y(t)+.013,t=>y(t)+.114,.029,M.lens)
   pair(.392,.962,t=>y(t)+.122,t=>y(t)+.16,.035,M.diode)
   pair(.691,.992,.21,t=>.46+.11*abs(t),.029,M.piano,6,2)
   for(const s of [-1,1]){
    const v=[[.964,.531],[.812,.511],[.746,.431],[.817,.334],[.945,.332]]
    const stripe=points=>C.sheet(points.map(([z,y])=>[0,.027].map(dh=>face(z*s,y+dh,.043))),M.diode,normal)
    stripe(v.slice(0,3));stripe(v.slice(2))
    if(fine)for(const q of [.591,.732,.835]){
      const u=face(s*q,y(q)+.067,.038)
      C.bulb(u.x,u.y,u.z,.019,.025,.036,M.smoke,7,4)
    }
   }
  }else if(front&&suv){
   const sweep=t=>.846-.086*abs(t)**4
   patch(-1,1,t=>sweep(t)-.025,t=>sweep(t)+.04,.024,M.piano,18)
   patch(-.998,.998,t=>sweep(t)-.006,t=>sweep(t)+.027,.033,M.diode,18)
   pair(.945,.989,t=>sweep(t)-.006,t=>sweep(t)+.026,.042,M.signal,2)
   pair(.69,.926,.228,.645,.028,M.piano,5,3)
   pair(.734,.894,.412,.555,.042,M.smoke,4)
   pair(.738,.891,.523,.565,.049,M.lens,4)
   pair(.752,.867,.437,.482,.05,M.lens,3)
   pair(.701,.735,.28,.59,.04,M.trim,2)
  }else if(front){
   const rising=t=>.7+.28*(abs(t)-.52)
   pair(.478,.992,t=>rising(t)-.089,t=>rising(t)+.129,.02,M.piano)
   pair(.498,.972,t=>rising(t)-.032,t=>rising(t)+.107,.03,M.lens)
   pair(.516,.95,t=>rising(t)+.04,t=>rising(t)+.076,.039,M.diode)
   pair(.833,.937,.193,.51,.021,M.piano,3,2)
   pair(.866,.89,.28,.458,.027,M.trim,2)
  }else{
   const guide=t=>suv?.797-.024*t*t:sedan?.713+.091*t*t:.758+.018*abs(t)+.041*cos(PI*t*1.76)
   const wing=t=>ease((abs(t)-.402)/.446)
   patch(-1,1,t=>guide(t)-.062-.084*wing(t),t=>guide(t)+.055,.026,M.stop,20,2)
   patch(-.991,.991,t=>guide(t)-.012,t=>guide(t)+.026,.035,M.tail,18)
   if(!suv)pair(.536,.944,t=>guide(t)-.09,t=>guide(t)-.057,.036,M.tail)
   if(fine){
    if(sedan)for(let i=0;i<7;i++){
      const t=.643+i*.042
      pair(t,t+.023,u=>guide(u)-.113,u=>guide(u)-.051,.047,M.lens,1)
    }
    if(suv)pair(.772,.94,.728,.766,.04,M.smoke,3)
    if(mini)pair(.577,.78,.711,.767,.04,M.lens,3)
   }
   pair(.721,.938,.259,.292,.024,M.tail,4)
   if(!suv)pair(.824,.913,.068,.156,.046,M.trim,2)
  }
  const py=base+(section(sign).y-base)*(front?(suv?.449:.422):suv?.493:.455)
  const X=sign*(a+.003)
  C.slab(X-sign*.018,py,0,.029,.16,.499,M.piano)
  const letter=(z0,y0,z1,y1,dz,dy,x,m)=>{
   const center=pt(X+x*sign,py,0)
   const p=(a,b)=>center.clone().add(pt(0,b,-a*sign))
   C.quad(p(z0-dz,y0-dy),p(z0+dz,y0+dy),p(z1+dz,y1+dy),p(z1-dz,y1-dy),m,normal)
  }
  const n=C.c.length
  for(const [y,z] of [[-.07,-.24],[-.07,.24],[.07,.24],[.07,-.24]])C.add(pt(X,py+y,z),normal,y<0?21:23)
  C.f.push(n,n+1,n+2,n,n+2,n+3)
  if(fine){
   for(let j=0;j<8;j++){
    const z=(j-3.5)*.055+(j<2?-.009:.006)
    const stroke=(a,b,c,d)=>{
      const x=.017*(c-a),y=.041*(d-b),m=.0044/Math.hypot(x,y)
      letter(z+.017*a,.041*b,z+.017*c,.041*d,-y*m,x*m,.0036,22)
    }
    if(j===0){
      stroke(.16,1.,-.2,.83)
      stroke(-1.05,.79,1.05,.79)
      stroke(-1.05,.79,-1.05,-.19);stroke(1.05,.79,1.05,-.19)
      stroke(0.,.68,0.,-.11);stroke(-.787,.32,.787,.32)
      stroke(-.58,.65,.68,-.05);stroke(.58,.65,-.68,-.05)
      stroke(-1.26,-.245,1.26,-.245);stroke(-.54,-.245,-.76,-.53)
      stroke(-.76,-.53,.825,-.53);stroke(.825,-.53,.688,-.97)
      stroke(.688,-.97,.215,-.94)
    }else if(j===1){
      stroke(-.88,-.924,-.88,.924)
      for(const h of [0.,-.924]){
       stroke(-.88,h+.924,.324,h+.924);stroke(.324,h+.924,.943,h+.704)
       stroke(.943,h+.704,.943,h+.229);stroke(.943,h+.229,.324,h)
       stroke(.324,h,-.88,h)
      }
    }else{
     const segments=[[-1,1,1,1],[1,1,1,0],[1,0,1,-1],[-1,-1,1,-1],[-1,0,-1,-1],[-1,1,-1,0],[-1,0,1,0]]
     const mask=j===2?(suv?113:63):[109,63,125,102,91,127,7,79][(j+3*k)%8]
     for(let bit=0;bit<7;bit++)if(mask&(1<<bit))stroke(...segments[bit])
    }
   }
   C.bulb(X+sign*.004,py,sign*.112,.003,.009,.009,M.piano,5,3)
  }
 }
 for(const x of wheels)for(const s of [-1,1]){
  const axis=pt(0,0,s),z=(b-.023)*s
  const angles=span(fine?24:mid?12:8,0,TAU)
  const rim=(t,r,h)=>pt(x+R*r*cos(t),R*(1.004+r*sin(t)),z+s*h)
  const ring=(pairs,mat)=>C.sheet(pairs.map(([r,h])=>angles.map(t=>rim(t,r,h))),mat,(q,i,j)=>pt(.52*cos(angles[j]),.52*sin(angles[j]),s))
  if(!mid){
   for(let i=1;i<angles.length;i++){
    const a=rim(angles[i-1],1,.026),b=rim(angles[i],1,.026),c=rim(0,0,.026)
    const n=C.c.length
    for(const p of [a,b,c])C.add(p,axis,M.rubber)
    C.f.push(n,n+1,n+2)
   }
   for(let j=0;j<4;j++){
    const t=j*PI/2,w=.444
    C.quad(rim(t,w,.03),rim(t+PI/4,w,.03),rim(t+PI/2,w,.03),rim(t,0,.03),M.alloy,axis)
   }
   continue
  }
  ring(fine?[[.2,-.194],[.94,-.194],[1,-.168],[1,-.036],[.98,-.01],[.915,.014],[.75,.018],[.689,.013]]:
    [[1,-.19],[1,-.035],[.923,.017],[.661,.016]],M.rubber)
  ring([[.708,.017],[.634,.022]],M.alloy)
  ring([[.64,.017],[.038,.017]],M.brake)
  const blades=suv?8:mini?5:10
  const sweep=mini?.076:suv?-.136:.233
  for(let i=0;i<blades;i++){
   const t=TAU*i/blades,outer=t+sweep
   const w=(mini?.369:suv?.239:.126)
   C.quad(rim(t-w,.139,.036),rim(t+w,.139,.036),rim(outer+w*.659,.668,.028),rim(outer-w*.97,.668,.028),M.alloy,axis)
   if(fine){
    C.quad(rim(t-w*.593,.248,.042),rim(t+w*.231,.248,.042),rim(outer+w*.216,.613,.036),rim(outer-w*.379,.613,.036),M.trim,axis)
    C.quad(rim(outer-w*.885,.563,.032),rim(outer+w*.263,.584,.034),rim(outer+w*.43,.649,.033),rim(outer-w*.869,.64,.033),M.piano,axis)
   }
  }
  ring([[.22,.033],[.165,.046],[.012,.046]],M.trim)
  if(fine){
   ring([[.812,.02],[.796,.023]],M.piano)
   ring([[.127,.047],[.097,.048]],M.alloy)
   for(let i=0;i<5;i++){
    const p=rim(TAU*i/5,.158,.05)
    C.quad(p.clone().add(pt(-.007,.007,0)),p.clone().add(pt(.007,.007,0)),p.clone().add(pt(.007,-.007,0)),p.clone().add(pt(-.007,-.007,0)),M.rubber,axis)
   }
  }
 }
 if(mid)C.slab(0,base+.044,0,L*.899,.087,W*.779,M.rubber)
 for(let i=0;i<C.v.length;i+=3){
   const X=C.v[i],q=abs(X)/a
   C.v[i]-=Math.sign(X)*ease((q-.817)/.183)*(mid?(suv?.034:.029):suv?.031:.023)
 }
 let write=0
 for(let i=0;i<C.f.length;i+=3){
  const p=C.v,k=C.f[i]*3,j=C.f[i+1]*3,l=C.f[i+2]*3
  const x=p[j]-p[k],y=p[j+1]-p[k+1],z=p[j+2]-p[k+2]
  const u=p[l]-p[k],v=p[l+1]-p[k+1],w=p[l+2]-p[k+2]
  if((y*w-z*v)**2+(x*w-z*u)**2+(x*v-y*u)**2<=1e-15)continue
  C.f[write++]=k/3;C.f[write++]=j/3;C.f[write++]=l/3
 }
 C.f.length=write
 return C.geometry()
}
