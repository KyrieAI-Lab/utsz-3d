import * as T from 'three'
const {PI,sin,cos,sqrt,max,min,abs,atan2,acos}=Math,TAU=2*PI,cl=x=>max(-1,min(1,x))
const V=(x,y,z)=>new T.Vector3(x,y,z)
const skins=['e8b996','e5aa85','d69d75','f3c2a5','dba67e','f1bb95']
const looks=[
 ['f1ecdf','35475a','7c5b3e',0],['a7c8de','e5dbc5','374a49',1],['203051','bcaf90','243441',0],
 ['ce7356','304153','e0c3a7',1],['d1d2cd','625c51','2f4046',0],['f5e9dd','7893ab','a16f49',1],
 ['336b7c','24303e','31373e',0],['f3e4ab','eee9dc','435353',1],['984e3e','393d44','435955',0],
 ['a3c4a8','344054','5a4335',1],['353839','90a4ad','4c575e',0],['f1e3db','292e3f','5e866f',1]
]
const ink='201f24',white='f2efe8',shoe='263037'
const vColor=new Map()
function color(c){if(!vColor.has(c))vColor.set(c,new T.Color('#'+c));return vColor.get(c)}
class Tailor{
 constructor(lo){this.lo=lo;this.xyz=[];this.cols=[];this.i=[];this.weights=[];this.bones=[]}
 point(x,y,z,tint,b,gain=1){
  let c=color(tint)
  this.xyz.push(x,y,z);this.cols.push(c.r*gain,c.g*gain,c.b*gain)
  if(Array.isArray(b)){this.bones.push(b[0],b[1],0,0);this.weights.push(1-b[2],b[2],0,0)}
  else{this.bones.push(b,0,0,0);this.weights.push(1,0,0,0)}
 }
 surface(n,m,fn){
  let o=this.xyz.length/3
  for(let l=0;l<=m;l++)for(let j=0;j<n;j++){
   fn(j*TAU/n,l,m)
   if(l){const a=o+(l-1)*n+j,b=o+(l-1)*n+(j+1)%n;this.i.push(a,b,b+n,a,b+n,a+n)}
  }
 }
 rings(data,tint,b,n=16,ripple=0){
  this.surface(this.lo?max(5,n>>1):n,data.length-1,(u,l)=>{
   const [y,w,d,x=0,z=0,j=b,shade=1,c=tint]=data[l]
   const k=1+ripple*(.65*cos(7*u+y*3)+.26*sin(13*u-y*8))
   this.point(x+w*sin(u)*k,y,z+d*cos(u)*k,c,j,shade*(1+ripple*.83*cos(u*7+y*5)))
  })
 }
 oval(b,tint,x,y,z,w,h,d,n=12,m=8,shade=1,tilt=0){
  this.surface(this.lo?max(5,n>>1):n,this.lo?max(3,m>>1):m,(u,j,k)=>{
   const a=PI*(j/k-.5)*.999,beta=cos(a),dy=h*sin(a)
   this.point(x+w*sin(u)*beta,y+dy,z+d*cos(u)*beta+tilt*dy,tint,b,shade*(.83+.17*j/k))
  })
 }
 line(b,tint,p,q,r,s=r,n=7){
  let axis=q.clone().sub(p).normalize(),x=V(0,0,1).cross(axis)
  if(x.lengthSq()<1e-5)x=V(1,0,0).cross(axis)
  x.normalize()
  const y=x.clone().cross(axis)
  this.surface(this.lo?4:n,1,(u,j)=>{
   let v=(j?q:p).clone().addScaledVector(x,sin(u)*(j?s:r)).addScaledVector(y,cos(u)*(j?s:r))
   this.point(v.x,v.y,v.z,tint,b)
  })
 }
 geo(){
  let g=new T.BufferGeometry()
  for(let [name,data,k] of [['position',this.xyz,3],['color',this.cols,3],['skinIndex',this.bones,4],['skinWeight',this.weights,4]])
   g.setAttribute(name,name==='skinIndex'?new T.Uint16BufferAttribute(data,k):new T.Float32BufferAttribute(data,k))
  g.setIndex(this.i);g.computeVertexNormals();return g
 }
}
const rigCache=new Map()
function rig(j,mode,lo){
 const key=j+'-'+mode+'-'+lo
 if(rigCache.has(key))return rigCache.get(key)
 const g=new Tailor(lo),run=mode==='run',ride=mode==='ride',idle=mode==='idle',phone=(idle&&j%3===1)||(mode==='walk'&&[3,8].includes(j))
 let [top,pants,bag,girl]=looks[j],skin=skins[(j*5+3)%6],hair=['19181c','2a2322','372a24','211f21'][j%4]
 const trim=j%2?'e2ded6':'eae6d9',hasBag=!run&&j%4!==3&&j%5!==0
 if(run){top=['e5ebe4','bf3b31','278d9a','24437c','de943a'][j%5];pants='1e2c41'}
 const short=run||j%6===2,tee=run||j%3!==1,cap=ride||j===8||j===5||run&&j===0
 let width=girl?.168:.197
 g.oval(0,pants,0,.935,-.004,.157,.103,.115,15,7)
 g.rings([[.891,.169,.144,0,.009,0,.58],[.903,.182,.146,0,.009,0,.85],[.93,.181,.138,0,.007,0],[.971,.168,.13,0,.001,0],[.992,.17,.125,0,.007,[0,1,.2],.77],[1.013,girl?.153:.173,.122,0,.007,[0,1,.4],.92],[1.073,girl?.144:.16,.119,0,.002,[0,1,.74]],[1.154,girl?.136:.161,.113,0,.009],[1.233,girl?.153:.178,girl?.124:.121,0,.013],[1.296,width*.96,girl?.139:.128,0,.011],[1.353,width,.108,0,.007,1,.95],[1.389,width*.844,.098,0,.009],[1.43,.079,.079,0,.009,1,.83],[1.442,.065,.062,0,.012,1,.77]],top,1,22,.033)
 g.rings([[1.407,.071,.069,0,.011,1,.59],[1.453,.058,.059,0,.021,[1,2,.6],.78],[1.526,.058,.059,0,.039,2,.84],[1.553,.064,.062,0,.045]],skin,2,13)
 g.rings([[1.433,.089,.089,0,.007],[1.449,.088,.083,0,.009],[1.451,.067,.069,0,.012]],top,1,16)
 if(!lo){
  for(let f=0;f<3;f++)g.line(1,j%2?'eee6d0':'c47442',V(-.12,1.321-f*.012,.113),V(-.068+f*.007,1.328-f*.012,.132),.003)
  if(!tee){g.line(1,trim,V(0,1.012,.136),V(0,1.407,.112),.003);for(let k=0;k<5;k++)g.oval(1,white,0,1.135+k*.057,.13,.005,.005,.006,6,4)}
 }
 if(hasBag){
  g.rings([[.954,.078,.054,0,-.191,1,.47],[.979,.133,.085,0,-.187],[1.043,.139,.093,0,-.193],[1.312,.129,.081,0,-.171],[1.394,.087,.06,0,-.157],[1.407,.032,.023,0,-.161]],bag,1,16)
  g.oval(1,bag,0,1.08,-.263,.12,.083,.044,13,6,.73)
  if(!lo){g.line(1,'afad9b',V(-.097,1.131,-.297),V(.097,1.131,-.297),.0045);g.line(1,'ceb68e',V(-.043,1.271,-.26),V(.043,1.271,-.26),.019)}
  for(let s of [-1,1]){
   let knots=[[.118,1.067,-.184],[.137,1.115,.024],[.125,1.19,.087],[.11,1.291,.116],[.11,1.38,.084],[.108,1.417,.017],[.116,1.402,-.055],[.124,1.355,-.184]]
   for(let i=1;i<knots.length;i++){let p=k=>V(knots[k][0]*s,knots[k][1],knots[k][2]);g.line(1,bag,p(i-1),p(i),.015,.017)}
  }
 }
 g.rings([[1.479,.018,.02,0,.099,2,.64],[1.49,.041,.046,0,.078,2,.84],[1.516,.064,.069,0,.058,2,.88],[1.551,.078,.081,0,.046],[1.578,.085,.089,0,.037],[1.604,.081,.089,0,.03,2,.83],[1.619,.081,.095,0,.029],[1.681,.086,.092,0,.02],[1.728,.064,.054,0,.01],[1.739,.035,.029,0,.006]],skin,2,24)
 g.oval(2,hair,0,1.633,-.012,.094,.122,.092,16,10)
 g.oval(2,hair,0,1.684,.017,.095,.066,.11,20,10,1,-.24)
 if(!lo){
  g.rings([[1.549,.01,.01,0,.122],[1.555,.017,.018,0,.128],[1.564,.013,.021,0,.127],[1.606,.009,.009,0,.119]],skin,2,10)
  for(let s of [-1,1]){
   g.oval(2,skin,.084*s,1.572,.002,.016,.026,.015)
   g.oval(2,'a96955',s*.011,1.55,.14,.004,.002,.002,7,4)
   g.oval(2,'efd0bc',s*.032,1.585,.118,.013,.0017,.002,8,5)
   g.oval(2,'bb7159',.096*s,1.573,.006,.005,.018,.008,7,5)
   g.oval(2,'efdccf',s*.032,1.59,.1185,.0143,.0042,.0035,9,5)
   g.oval(2,'302324',s*.031,1.59,.122,.0048,.0042,.0023,7,5)
   g.line(2,hair,V(.017*s,1.591,.121),V(.05*s,1.595,.111),.0019,.0014,5)
   g.line(2,hair,V(.016*s,1.604,.119),V(.044*s,1.611,.113),.0036,.0027)
   g.line(2,hair,V(.044*s,1.611,.113),V(.059*s,1.607,.102),.0027,.0003)
   g.line(2,'97483d',V(0,1.529,.13),V(s*.024,1.53,.124),.0027,.0005)
   g.oval(2,hair,.085*s,1.628,.034,.011,.041,.027,9,6,1,.44)
   if([1,4,6,10].includes(j)){
    g.oval(2,'243039',s*.036,1.59,.125,.031,.019,.004,14,6)
    g.line(2,ink,V(0,1.599,.13),V(.042*s,1.602,.132),.0027)
    g.line(2,ink,V(.063*s,1.6,.124),V(.092*s,1.59,.007),.0032)
   }
  }
  for(let i=0;i<10;i++){
   const u=(i-4.5)*.19,d=sin(u)
   g.oval(2,hair,d*.087,1.676+.011*sin(i*1.2)+.009*cos(j+i*.76),.102-.044*abs(d),.022,.029+abs(d)*.014,.025,8,6,1-.17*sin(i*5),-.28)
  }
 }
 if(girl){
  if(j%4===1){g.oval(2,hair,0,1.669,-.119,.052,.052,.055)
    g.oval(2,hair,0,1.544,-.133,.043,.15,.044,11,7,1,.21)}
  else if(!run){g.oval(2,hair,0,1.56,-.037,.11,.151,.075,16,7,1,.23)
   for(let s of [-1,1])g.oval(2,hair,s*.092,1.524,.022,.023,.105,.045,10,6,1,-.23)}
 }
 if(cap){
  let c=ride?trim:bag
  g.oval(2,c,0,1.706,.015,.103,.067,.116,16,7)
  g.oval(2,c,0,1.674,.128,.089,.009,.073)
  if(ride)for(let k=-1;k<=1;k++)g.oval(2,ink,.045*k,1.77-.006*k*k,.009,.009,.006,.065,8,5)
 }

 for (let s of [-1,1]){
  let i=s<0?3:8, x=s*.085, b=i+1, ankle=i+2, arm=i+3, hand=i+4
  const knee=[i,b,.5], w=width*s,elbow=[arm,hand,.5]
  g.rings([[.089,.033,.036,x,0],[.155,.035,.04,x,-.001],[.275,.055,.069,x,-.015],[.352,.062,.071,x,-.018],[.447,.052,.061,x,-.008],[.51,.055,.068,x,0,knee],[.561,.056,.066,x,.003,i],[.681,.078,.089,x,0,i],[.853,.077,.083,x,-.005,[i,0,.25]]],skin,b,12)
  if(short){
   g.rings([[.111,.037,.04,x],[.181,.038,.05,x],[.19,.039,.051,x,0,b,.87],[.196,.041,.054,x]],white,b,10)
  }
  const cloth=short?[]:[[.134,.059,.065,x,0,b,.56],[.146,.065,.072,x,0,b,.9],[.172,.069,.076,x,-.002,b],[.198,.062,.067,x,0,b,.78],[.242,.072,.077,x,-.002,b],[.386,.076,.087,x,-.01,b],[.472,.072,.08,x,-.009,b,.8],[.52,.076,.081,x,0,knee],[.584,.073,.094,x,0,i,.84]]
  if(girl&&[1,3,9].includes(j)&&!short)for(let p of cloth){p[1]*=.83;p[2]*=.88}
  g.rings([...cloth,[.61,.088,.104,x,0,i,.78],[.633,.087,.105,x,0,i],[.716,.089,.101,x,0],[.808,.086,.102,x,-.003],[.857,.085,.102,x,-.002,[i,0,.41]],[.898,.081,.109,x,-.004,[i,0,.82]],[.929,.072,.094,x,0,0,.8]],pants,i,13,.047)
  const shoeColor=run?(j%2?'f5652f':'65b0b8'):j%3?white:shoe
  g.rings([[.002,.045,.114,x,.041,ankle,.59],[.009,.054,.13,x,.044],[.03,.057,.135,x,.045],[.037,.057,.132,x,.047,ankle,.8,shoeColor],[.065,.054,.124,x,.042,ankle,1,shoeColor],[.085,.051,.073,x,.012,ankle,1,shoeColor],[.117,.046,.052,x,-.015,ankle,1,shoeColor]],white,ankle,15)
  if(!lo){
   for(let k=0;k<4;k++)g.line(ankle,white,V(x-.028,.098-k*.006,.043+k*.014),V(x+.028,.098-k*.006,.054+k*.014),.0035)
   for(let side of [-1,1]){
    g.line(ankle,bag,V(x+.052*side,.043,.005),V(x+.054*side,.065,.076),.005,.008)
    g.line(ankle,bag,V(x+.052*side,.046,-.016),V(x+.054*side,.067,.046),.005,.007)
    g.line(ankle,shoe,V(x+.052*side,.019,-.008),V(x+.052*side,.018,.06),.005)
   }
   g.line(ankle,bag,V(x-.019,.066,-.079),V(x+.019,.066,-.079),.008)
  }
  g.rings([[.769,.024,.026,w],[.815,.026,.029,w],[.957,.039,.042,w,-.005],[1.009,.039,.04,w,-.006],[1.051,.037,.04,w,0,elbow],[1.108,.041,.049,w,.003,arm],[1.225,.048,.053,w,0,arm],[1.357,.045,.056,w,0,arm]],skin,hand,12)
  const sleeve=tee?[]:[[.814,.036,.037,w,0,hand,.56],[.836,.042,.044,w,0,hand,.85],[.869,.052,.055,w,0,hand],[.925,.05,.056,w,0,hand],[1.002,.059,.061,w,-.008,hand],[1.047,.057,.057,w,0,elbow],[1.087,.061,.059,w,-.005,arm,.77],[1.125,.057,.067,w,0,arm]]
  g.rings([...sleeve,[1.175,.052,.062,w,0,arm,.77],[1.184,.061,.068,w],[1.226,.057,.064,w,-.002],[1.282,.061,.071,w],[1.333,.061,.072,w-s*.004,0,[arm,1,.25]],[1.371,.052,.063,w-s*.014,0,[arm,1,.48]],[1.394,.036,.058,w-s*.043,0,1],[1.408,.012,.036,w-s*.068,0,1]],top,arm,14,.036)
  g.oval(hand,skin,w,.739,.006,.023,.051,.038,9,7,1,-.06)
  if(!lo){
   g.oval(hand,skin,w-s*.021,.738,.044,.013,.035,.014,7,4,1,-.34)
   if(!ride)for(let q=-1;q<=2;q++)g.oval(hand,skin,w-s*.004,.689+q*q*.003,.013*q-.005,.014,.034,.008,7,5)
   if(s<0){g.line(hand,ink,V(w,.796,0),V(w,.821,0),.033);g.oval(hand,'37445a',w-sin(1)*.034,.808,.001,.011,.018,.02)}
  }
  if(phone&&s<0){
   g.line(hand,'243141',V(w+.023,.687,-.017),V(w+.023,.805,.035),.033,.035,5)
  }
 }
 if(ride)bicycle(g,j,lo)
 const geo=g.geo()
 rigCache.set(key,geo)
 return geo
}
function bicycle(g,j,lo){
 const frame=['1fa8bd','f6c327','298ecc'][j%3], aluminum='bac4c6',n=lo?17:37
 const root=13,pivot=14
 for(let s of [-1,1]){
  let z=.524*s,axle=V(0,.34,z)
  for(let [R,r,c] of [[.319,.021,'292829'],[.295,.008,aluminum]]){
   if(lo&&c===aluminum)continue
   g.surface(n,lo?4:8,(u,a,m)=>{
    const v=TAU*a/m,p=R+r*cos(v)
    g.point(r*sin(v),.34+p*sin(u),z+p*cos(u),c,root)
   })
  }
  g.line(root,aluminum,V(-.065,.34,z),V(.065,.34,z),.038)
  if(!lo)for(let k=0;k<18;k++){
   let a=k*TAU/18
   g.line(root,aluminum,V(.023*(k%2?1:-1),.34,z),V(0,.34+.297*sin(a),z+.297*cos(a)),.00145,.0014,4)
  }
  for(let l of [-1,1]){
   let p=V(.049*l,.34,z)
   g.line(root,frame,p,s>0?V(0,.845,.351):V(0,.774,-.147),.011,.016)
   if(s<0)g.line(root,frame,p,V(0,.322,-.03),.011)
  }
  g.line(pivot,'43464a',V(.074*s,.322,-.03),V(.074*s,.322,-.03+s*.163),.015)
  g.line(pivot,ink,V(.08*s,.322,-.03+s*.163),V(.135*s,.322,-.03+s*.163),.021)
 }
 let post=V(0,.903,-.19),crank=V(0,.322,-.03),fork=V(0,.845,.351)
 g.line(root,frame,crank,post,.025,.016)
 g.line(root,frame,crank,fork,.034,.022)
 g.line(root,frame,V(0,.73,-.145),fork,.021)
 g.line(root,ink,fork,V(0,1.03,.308),.017)
 g.line(root,aluminum,V(-.256,1.03,.308),V(.256,1.03,.308),.012)
 g.line(root,ink,V(-.078,.322,-.03),V(.078,.322,-.03),.05)
 g.oval(root,ink,0,.907,-.19,.091,.026,.118)
 for(let s of [-1,1])g.line(root,ink,V(s*.15,1.03,.308),V(s*.25,1.03,.308),.018)
 if(!lo){
  g.oval(root,'bd2c22',0,.831,-.207,.037,.022,.014)
  g.line(root,aluminum,V(.055,.355,-.524),V(.055,.391,-.03),.004)
  g.line(root,aluminum,V(.055,.325,-.524),V(.055,.253,-.03),.004)
  g.line(root,'545b5c',V(.045,.322,-.03),V(.061,.322,-.03),.073,.073,18)
  g.oval(root,white,0,.853,.395,.034,.032,.047)
 }
}
const fabric=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
export function actor(j,mode,lo=false){
 const obj=new T.SkinnedMesh(rig(j,mode,lo),fabric),bones=[]
 const width=looks[j][3]?.168:.197
 const joint=(p,x,y,z)=>{
  const b=new T.Bone()
  b.position.set(x,y,z)
  if(p>=0)b.position.sub(bones[p].point)
  b.point=V(x,y,z)
  ;(p<0?obj:bones[p]).add(b)
  bones.push(b)
 }
 joint(-1,0,.96,0);joint(0,0,1.03,0);joint(1,0,1.453,.025)
 for(let s of [-1,1]){
  const b=s===1?8:3
  joint(0,s*.085,.96,0);joint(b,s*.085,.517,0);joint(b+1,s*.085,.091,0)
  joint(1,s*width,1.352,0);joint(b+3,s*width,1.045,0)
 }
 const run=mode==='run',ride=mode==='ride',idle=mode==='idle',phone=(idle&&j%3===1)||(mode==='walk'&&[3,8].includes(j))
 if(ride){joint(-1,0,0,0);joint(13,0,.322,-.03)}
 obj.bind(new T.Skeleton(bones))
 obj.frustumCulled=false
 obj.castShadow=!lo;obj.receiveShadow=true
 obj.name={walk:'学生 · 步行',run:'院系接力',ride:'单车骑行',idle:'学生 · 驻足'}[mode]
 obj.pose=(t,d=0,phase=0)=>{
  const u=(d/(run?2.79:ride?5.32:1.225)+phase+5)%1,a=TAU*u,wave=sin(a),slow=t*1.86+j
  const hip=ride?1.059:idle?.951+.004*sin(slow):run?.888-.057*cos(2*a-1.95):.931-.039*cos(2*a)
  const hz=ride?-.19:0
  bones[0].position.set(ride?0:idle?.013*sin(slow*.65):.027*wave,hip,hz)
  bones[1].rotation.set(ride?.48:idle?.028+.007*sin(slow):run?.238:.071,ride?0:idle?.088*sin(slow*.58):.124*cos(a),ride?0:idle?.017*cos(slow*.5):-.054*wave)
  bones[2].rotation.set(ride?-.374:phone?.4:idle?.078+.034*sin(slow*.73):run?-.205:-.056,phone?-.261:idle?.32*sin(slow*.52):.194*sin(slow*.51)-.115*cos(a),.022*sin(slow))
  if(ride)bones[14].rotation.x=a
  for(let s of [-1,1]){
   const i=s<0?3:8,v=(u+(s<0?.5:0))%1
   let z=0,y=.091,pitch=0,stroke=0
   if(ride){
    z=-.115+s*.163*cos(a);y+=.322-s*.163*sin(a);pitch=.09*sin(a)*s
   }else if(idle){z=s*.066}
   else{
    const push=run?.33:.55,step=run?2.79:1.225,D=push*step*.5
    if(v<=push)z=D-step*v
    else{
     const h=(v-push)/(1-push)
     z=-D*cos(PI*h)-.068*sin(TAU*h)
     y+=(run?.318:.128)*sin(PI*h)*(1+(run?.44:.18)*cos(PI*h))
     pitch=(run?.83:.49)*sin(TAU*h)+.164*sin(PI*h)
    }
    stroke=cos(TAU*(v-(run?-.076:.021)))
   }
   const dy=hip-y,dz=z-hz,K=acos(cl((dy*dy+dz*dz-.443*.443-.426*.426)/(.886*.426)))
   const h=atan2(-dz,dy)-atan2(.426*sin(K),.443+.426*cos(K))
   bones[i].rotation.x=h;bones[i+1].rotation.x=K;bones[i+2].rotation.x=pitch-K-h
   const device=phone&&s<0
   bones[i+3].rotation.set(ride?-.659:device?-.34:idle?.165+.061*sin(slow+s):run?.254+.642*stroke:.117+.486*stroke,device?.29:run?-.14*s:.123*s,s*(ride?.051:run?.116:idle?.073+.021*cos(slow):.086+.037*sin(a)))
   bones[i+4].rotation.set(ride?-1.121:device?-1.86:idle?-.47-.087*cos(slow):run?-1.223+.21*stroke:-.417+.145*stroke,0,-.119*s)
  }
 }
 obj.pose(0)
 return obj
}


export function cycle(j){
 const key='cycle'+j%3
 if(!rigCache.has(key)){
  let g=new Tailor(false);bicycle(g,j,false)
  for(let k=0;k<g.bones.length;k+=4)g.bones[k]-=13
  rigCache.set(key,g.geo())
 }
 const m=new T.SkinnedMesh(rigCache.get(key),fabric),b=new T.Bone(),c=new T.Bone()
 c.position.set(0,.322,-.03);m.add(b,c);m.bind(new T.Skeleton([b,c]))
 m.frustumCulled=false;m.receiveShadow=true
 m.spin=a=>c.rotation.x=a
 return m
}
