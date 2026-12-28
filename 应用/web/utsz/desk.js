import * as T from 'three'
import {mark} from './signs.js'
import {schools,translations,bends} from './views.js'
const $=s=>document.getElementById(s),show=(s,v)=>{$(s).hidden=!v}
const el=(e,c,t='')=>{let n=document.createElement(e);n.className=c||'';n.textContent=t;return n}
function button(label,fn,icon,cls=''){
 const n=el('button',cls,label)
 if(icon)n.insertAdjacentHTML('afterbegin',mark(icon))
 n.onclick=fn
 return n
}
export function director({aimControl,get,scenes,dir,cam,view,selectShot,go,toRoom,toggle,clean,local,action}){
 let focus=null,open='',category='known'
 const byId=id=>dir.list.get(id)
 const sheets={guide:'atlas',shoot:'studio',quality:'level'}
 function hide(){for(const [id,name] of Object.entries(sheets)){show(name,false);$(id).setAttribute('aria-expanded','false')}open=''}
 function swap(key){
   const old=open;hide()
   if(old===key)return
   open=key;show(sheets[key],true);$(key).setAttribute('aria-expanded','true')
   if(key==='guide')gallery()
 }
 function gallery(){
   const s=$('search').value.toLowerCase().trim()
   const dest=$('destinations');dest.replaceChildren()
   for(let k of ['known','schools','walk','rooms'])$(k).classList.toggle('on',!s&&category===k)
   function add(title,fn,icon,sub,here=false){
     const b=button(title,()=>{hide();fn()},icon,here?'active':'')
     b.append(el('small','',sub));dest.append(b)
   }
   if(s){
    const match=a=>[a.name,a.sub,translations[a.id]||'',schools.find(k=>k[0]===a.sub)?.[1]||''].join(' ').toLowerCase().includes(s)
    const found=[...dir.list.values()].filter(match).sort((a,b)=>+(b.shot>=0)-+(a.shot>=0))
    for(const a of found.slice(0,55))add(a.name,()=>go(a,'front'),a.icon||'home',a.sub)
    if(!found.length)dest.append(el('p','','没有找到匹配的地点'))
   }else if(category==='schools'){
    for(const [n,t,id] of schools)add(n,()=>go(byId(id),'front'),byId(id).icon,byId(id).name)
   }else if(category==='rooms'){
    for(let [i,f,label] of doors)add(label,()=>{selectShot(i,true);toRoom(f)},byId(scenes[i].id)?.icon,'进入室内 ↗')
   }else if(category==='walk'){
    for(let i of [42,41,21,17,15,18,19,20,11,12,13,14,16])if(scenes[i])add(scenes[i].name,()=>selectShot(i,true),'pin',scenes[i].sub,get().active===i)
   }else{
    add('深圳大学城',()=>selectShot(10),'compass','大沙河全景',get().active===10)
    for(let a of dir.main.slice().sort((a,b)=>(a.shot<0?100:a.shot)-(b.shot<0?100:b.shot)))add(a.name,()=>go(a,'front'),a.icon,a.sub,get().current.id===a.id)
   }
   dest.scrollTop=0
 }
 $('finder').insertAdjacentHTML('afterbegin',mark('search'))
 $('search').oninput=gallery
 for(let k of ['known','schools','walk','rooms'])$(k).onclick=()=>{category=k;$('search').value='';gallery()}
 $('guide').innerHTML='校园导览<b>'+dir.main.length+'</b>'+mark('down')
 $('spotlight').insertAdjacentHTML('afterbegin',mark('search'))
 $('spotlight').onclick=()=>{if(open!=='guide')swap('guide');$('search').focus();$('search').select()}
 $('search').onkeydown=e=>{if(e.key==='Enter')$('destinations').querySelector('button')?.click()}
 $('goFull').innerHTML=mark('full');$('goFull').onclick=()=>$('full').click()
 for(const [id,kind] of [['trueNorth','north'],['nearer','near'],['away','away']])$(id).onclick=()=>aimControl(kind)
 $('shoot').innerHTML=mark('lens')
 for(const k of Object.keys(sheets))$(k).onclick=()=>swap(k)
 $('clear').onclick=()=>{hide();clean()}
 $('unclean').innerHTML=mark('eye');$('unclean').onclick=clean
 $('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
 document.querySelectorAll('[data-x]').forEach(b=>{b.innerHTML=mark('close');b.onclick=hide})
 $('home').onclick=()=>{hide();close();selectShot(10)}
 $('locate').insertAdjacentHTML('afterbegin',mark('pin'));$('locate').insertAdjacentHTML('beforeend',mark('more'))
 $('locate').onclick=()=>{hide();let s=get();select(byId(s.current.id) || (s.active===5||s.active===11?byId(-5):null),true)}
 $('titleButton').onclick=()=>{const s=get();if(s.room){select(byId(s.current.id),true);return}
  if(focus)go(focus);else if(s.current.id!=null)select(byId(s.current.id),true);else swap('guide')
 }
 function describe(){
   const {current,room,playing,active}=get()
   if(!current)return
   const a=focus||byId(current.id),title=focus?.name||current.name
   const caption=$('caption')
   caption.classList.toggle('long',title.length>7)
   caption.classList.toggle('xlong',title.length>12)
   document.body.classList.toggle('interior',!!room)
   $('crumb').textContent=room?(room.floor+'F　/　'+room.subtitle):focus?.sub||current.sub
   $('titleCN').textContent=title
   $('titleEN').textContent=translations[a?.id]||(active===10?'University Town of Shenzhen':'University Town · Nanshan')
   const rail=$('rail'),ready=$('panel').hidden
   rail.hidden=!ready
   if(ready){
    rail.replaceChildren()
    const option=(label,fn,icon,k='')=>rail.append(button(label,fn,icon,k))
    if(room)option('室内选项',()=>select(a,true),'menu')
    else if(!bends.find(k=>k[1]===active)){
     option('全景',()=>selectShot(10),'compass')
     if(a)option('探索建筑',()=>select(a,true),a.icon)
     option('导览',()=>swap('guide'),'menu')
    }else for(const [label,i] of bends)option(label,()=>selectShot(i),'',i===active?'on':'')
    if(a&&scenes[a.shot]?.kind&&!room)option('进入室内',()=>{selectShot(a.shot,true);toRoom(1)},'enter','inside')
    rail.append(el('i'))
    option(playing?'暂停':'运镜',toggle,playing?'pause':'play')
   }
 }
 function close(){focus=null;show('panel',false);$('panel').replaceChildren();hint('');describe()}
 function select(a,force=false){
   hide()
   if(!force&&a&&a===focus&&!$('panel').hidden){close();return}
   focus=a;show('panel',true);hint('');paintPanel()
 }
 function paintPanel(){
   describe()
   if($('panel').hidden)return
   let {playing,room,current,active}=get()
   const a=focus,match=a&&(a.id===current.id||a.id===-5&&(active===11||active===5))
   const row=el('div'),name=el('div','identity'),line=el('div'),controls=el('div','controls')
   name.innerHTML=mark(a?.icon||'compass')
   line.append(el('strong','',a?.name||current.name))
   const desc=room?(room.floor+'F · '+(room.subtitle||'室内创意复原')):a?.sub||current.sub
   line.append(el('small','',desc));name.append(line)
   const more=(label,fn,icon,cls)=>{const b=button(label,fn,icon,cls);controls.append(b);return b}
   const goShot=i=>{selectShot(i,!!room);select(a,true)}
   if(room){
    if(current.kind==='library')for(let i=1;i<=3;i++)more(i+'F',()=>toRoom(i),'',room.floor===i?'on':'')
    if(room.spots)more(room.spots[room.spot][0],()=>action('view'),'','gold')
    if(room.command)more(room.command,()=>action('prop'))
    more(playing?'暂停':'漫游',toggle,playing?'pause':'play')
    more('离开',()=>goShot(a.shot),'enter')
   }else if(a){
    const inside=scenes[a.shot]?.kind
    if(inside)more('进入室内',()=>{if(!match)selectShot(a.shot,true);toRoom(1)},'enter','gold')
    if(a.frames){
     for(let i=0;i<a.frames.length;i++)more(a.frames[i][0],()=>go(a,'hero'+i),'',match&&current.framing===i?'on':'')
     const entrances={632:[['入口',14]],26:[['广场',17],['门厅',15]],70:[['前庭',41],['入口',16]],'-5':[['映水',42],['上桥',11]]}
     for(const [label,shot] of entrances[a.id]||[])more(label,()=>goShot(shot),'',active===shot?'on':'')
    }else{
     more('正面',()=>go(a,'front'))
     more('俯瞰',()=>go(a,'above'))
     more('近景',()=>go(a,'near'))
    }
    if(match&&(!get().other||current.framing!=null))more(playing?'暂停':'运镜',toggle,playing?'pause':'play')
    else more(playing&&match?'暂停':'环绕',()=>{if(playing&&match)toggle();else local(a)},playing&&match?'pause':'spin')
   }else{
    more(playing?'暂停':'运镜',toggle,playing?'pause':'play','gold')
    more('更多地点',()=>swap('guide'),'compass')
   }
   const x=button('',close,'close');x.setAttribute('data-x','');x.setAttribute('aria-label','收起地点')
   row.append(name,controls,x);$('panel').replaceChildren(row)
 }
 let task=0
 function hint(text){
   clearTimeout(task);$('tip').textContent=text;$('tip').classList.toggle('visible',!!text)
   if(text)task=setTimeout(()=>$('tip').classList.remove('visible'),4300)
 }
 function sync(fresh=false){
   const s=get()
   $('spot').textContent=s.current.name+(s.room?' · '+s.room.floor+'F':'')
   if(s.room&&fresh)select(byId(s.current.id),true)
   else if(fresh){close();hide()}
   else paintPanel()
 }
 const landmarks=new Map(),clip=new T.Matrix4(),v=new T.Vector3()
 function pin(a){
   if(landmarks.has(a.id))return landmarks.get(a.id)
   let div=el('div','pin'),b=button('',()=>go(a,'front'),a.icon||'home')
   b.id='roof-'+a.id;b.title=a.name;b.setAttribute('aria-label',a.name)
   b.append(el('span','',a.name))
   if(scenes[a.shot]?.kind)b.append(el('span','openable','↗'))
   div.append(el('i','tail'),b);$('pins').append(div)
   const item={a,div,b,width:0,shown:false};landmarks.set(a.id,item);return item
 }
 for(let a of dir.main)pin(a)
 const preferred=[632,26,236,70,74,-5,156,211,247,42,226,182,175,14,19]
 let lastW=0
 const dirVec=new T.Vector3(),lastPoint=new T.Vector3(Infinity,Infinity,Infinity)
 let movement=0
 const tall=[[0,1,2,3,4],[1,0,3,2,4],[2,1,3,0,4],[3,1,0,2,4],[0,1,2,3,4]]
 function draw(){
   cam.getWorldDirection(dirVec)
   const needle='rotate('+Math.atan2(-dirVec.x,-dirVec.z).toFixed(5)+'rad)'
   if(needle!==draw.angle){$('needle').style.transform=needle;draw.angle=needle}
   const s=get(),invisible=!!(s.room||s.playing||s.lock||document.body.classList.contains('clean')||!$('landmarkLabels').checked)
   if($('pins').hidden!==invisible)$('pins').hidden=invisible
   if(invisible)return
   const rect=view.getBoundingClientRect(),w=rect.width,h=rect.height,mobile=w<780
   if(!w||!h)return
   if(focus)pin(focus)
   const candidates=[],now=performance.now(),change=cam.position.distanceToSquared(lastPoint)
   if(change>1e-10){lastPoint.copy(cam.position);movement++}
   clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   for(const item of landmarks.values()){
    const {a,div}=item
    item.should=false
    if(!a.icon&&focus!==a)continue
    if(v.copy(a.tip).sub(cam.position).dot(dirVec)<=0)continue
    v.copy(a.tip).applyMatrix4(clip)
    if(v.z<=-1||v.z>=1||Math.abs(v.x)>=.965||v.y < -.965||v.y>.95)continue
    const x=rect.left+(v.x+1)*w*.5,y=rect.top+(1-v.y)*h*.5
    let selected=focus===a,hero=s.current.id===a.id,rank=preferred.indexOf(a.id)
    if(y<66||y>innerHeight-($('panel').hidden?44:mobile?178:134))continue
    if((x<195||x>innerWidth-210)&&y<137)continue
    const dist=cam.position.distanceTo(a.tip)
    if(!selected&&(dist>(rank>=0?3800:1150)||!hero&&dist<Math.min(a.radius*.25,25)))continue
    if(!selected){
     if(item.positionId!==movement){
       item.cover=dir.shielded(a,cam.position,item.shown?-.27:.27)
       item.positionId=movement
     }
     if(item.cover||!hero&&!item.shown&&change<64&&now<item.after)continue
    }
    item.x=x;item.y=y;item.score=selected?-3000:hero?-1500:dist*.19+(rank>=0?rank*41:570)-Number(item.shown)*44+Math.abs(x-innerWidth/2)*.23
    candidates.push(item)
   }
   candidates.sort((a,b)=>a.score-b.score)
   const boxes=[]
   for(const item of candidates){
    let {x,y,a,div}=item
    if(boxes.length>=(mobile?5:7))break
    let width=Math.max(93,a.name.length*13.5+47+(scenes[a.shot]?.kind?10:0))
    for(const style of tall[item.shown?item.arrangement??0:0]){
     const dot=style===4,ww=dot?32:width
     const stem=style===1?66:style===2?96:style===3?46:27
     const shift=Math.max(ww*.5+11-x,Math.min(innerWidth-ww*.5-11-x,0))
     if(Math.abs(shift)>ww*.5-12)continue
     const l=x-ww/2+shift,r=l+ww,b=y-stem,t=b-34
     if(t<(mobile?64:87)||t<111&&(l<235||r>innerWidth-265)||l<innerWidth*.32&&b>innerHeight-185||r>innerWidth-96&&t<innerHeight*.75&&b>innerHeight*.4||l<0||r>innerWidth)continue
     if(boxes.some(k=>!(r+12<k.l||l>k.r+12||k.t>b+13||t>k.b+13)
        ||(k.x>l-3&&k.x<r+3&&b>=k.b&&t<=k.y)||(x>k.l-3&&x<k.r+3&&y>=k.t&&b<k.b)||Math.hypot(x-k.x,y-k.y)<29))continue
     const point='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)'
     if(item.point!==point){div.style.transform=point;item.point=point}
     item.arrangement=style
     if(item.stem!==stem){div.style.setProperty('--stem',stem+'px');item.stem=stem}
     if(item.shift!==shift){div.style.setProperty('--nudge',shift.toFixed(1)+'px');item.shift=shift}
     div.classList.toggle('active',focus===a);div.classList.toggle('dot',dot)
     item.should=true;boxes.push({l,r,t,b,x,y});break
    }
   }
   for(const o of landmarks.values())if(o.shown!==o.should){
     if(!o.should)o.after=now+167
     o.shown=o.should;o.div.classList.toggle('show',o.shown)
     o.b.tabIndex=o.shown?0:-1;o.b.disabled=!o.shown
   }
 }
 hint('点选地标名称或建筑，探索校园')
 return {select,close,sync,paintPanel,hide,swap,draw,hint,landmarks,get focus(){return focus},get open(){return open}}
}
