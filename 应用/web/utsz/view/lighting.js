import * as T from 'three'
import {Steady} from './frame.js'
import {align,windows} from './view.js'

// One day/night dimmer shared by the outdoor scene, reflections and window views.
function grain(){
 const bytes=new Uint8Array(256*256*4)
 let state=53279
 for(let k=0;k<bytes.length;k++){
  state=(Math.imul(state,1664525)+1013904223)>>>0
  bytes[k]=state>>>24
 }
 const tex=new T.DataTexture(bytes,256,256)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true;tex.needsUpdate=true
 return tex
}
export const u={
 base:{value:new T.Vector4()},clock:{value:new T.Vector4()},
 wind:{value:new T.Vector2(.51,-.31)},daylight:{value:new T.Vector4(0,1,1,0)},
 grain:{value:grain()},tint:{value:0},roofMap:{value:null}
}

export function sky(scene){
 const sky=new T.Mesh(new T.SphereGeometry(1,48,28),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,depthTest:false,uniforms:{mode:u.clock,paper:u.grain},
   vertexShader:`varying vec3 direction;
   void main(){
    direction=position;
    vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=vec4(p.xy,p.w*.5,p.w);
   }`,
   fragmentShader:`varying vec3 direction;
   uniform vec4 mode;
   uniform sampler2D paper;
   void main(){
    vec3 ray=normalize(direction);
    float h=max(ray.y,0.);
    float zenith=1.-exp(-h*3.45);
    float edge=smoothstep(.0,.112,h);
    vec2 p=ray.xz*.016/(.16+h);
    float noise=.48*texture2D(paper,p).x+.27*texture2D(paper,p*2.4).y+
      .17*texture2D(paper,p*6.1).z+.08*texture2D(paper,p*15.3).w;
    float cirrus=smoothstep(.58,.86,noise)*smoothstep(.01,.18,h);
    vec3 day=mix(vec3(.826,.899,.965),vec3(.116,.434,.82),zenith);
    float q=max(0.,dot(ray,normalize(vec3(.92,.88,.44))));
    day+=vec3(1.,.87,.64)*(.22*pow(q,8.)+.35*pow(q,61.)+1.4*pow(q,3500.));
    day=mix(day,vec3(1.,.988,.964),cirrus*.74);
    vec3 night=mix(vec3(.286,.302,.433),vec3(.023,.048,.149),pow(zenith,.61));
    vec3 moon=normalize(vec3(-.46,.28,.84));
    float d=length(ray-moon);
    float aa=max(fwidth(d),.0003);
    float disk=1.-smoothstep(.014-aa,.014+aa,d);
    night+=vec3(.69,.807,1.)*(.134*exp(-d*15.)+.21*exp(-d*59.)+.91*disk);
    night+=vec3(.232,.135,.055)*pow(1.-h,14.)*edge;
    night=mix(night,vec3(.19,.208,.299),cirrus*.22);
    gl_FragColor=vec4(mix(day,night,mode.x),1.);
   }`
 }))
 sky.frustumCulled=false;sky.renderOrder=-100;sky.name='校园天幕'
 scene.add(sky)
 return sky
}

export function lighting(scene,city,renderer,camera){
 const steady=new Steady(renderer,scene,camera)
 steady.primeDepth=false
 const eye=new T.PerspectiveCamera(),through=windows(steady,scene,eye)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const controls=document.getElementById('campusLight')
 const choices=[...controls.querySelectorAll('button[data-time]')]
 const read=()=>new URLSearchParams(location.search).get('lighting')==='night'?1:0
 let target=read(),from=target,value=target,changed=-Infinity,prev=-1,previousRoom
 function selected(){
  for(const button of choices)button.setAttribute('aria-pressed',String((button.dataset.time==='night')===Boolean(target)))
  controls.dataset.selected=target?'night':'day'
 }
 function switchTo(mode){
  if(mode===target)return
  changed=performance.now();from=value;target=mode
  selected()
 }
 for(const button of choices){
  button.addEventListener('click',()=>{
   switchTo(button.dataset.time==='night'?1:0)
   const url=new URL(location.href)
   if(target)url.searchParams.set('lighting','night')
   else url.searchParams.delete('lighting')
   history.replaceState(history.state,'',url)
  })
 }
 controls.addEventListener('keydown',e=>{
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
  e.preventDefault();e.stopPropagation()
  const option=choices[e.key==='ArrowLeft'?0:1]
  option.focus();option.click()
 })
 window.addEventListener('popstate',()=>switchTo(read()))
 selected()
 const C=hex=>new T.Color(hex)
 const warm=C(0xfff0d8),moon=C(0x96bcff),blue=C(0xe3f0ff),night=C(0x9abaff)
 const earth=C(0xbfc4ae),ground=C(0x776e90)
 const sunFog=new T.Color(.596,.754,.894),nightFog=new T.Color(.089,.112,.186)
 function setExposure(n){
  steady.display.material.uniforms.duskMix.value=n
  u.clock.value.x=n;u.daylight.value.y=1.-n;u.daylight.value.z=1.-n
  city.sun.color.lerpColors(warm,moon,n)
  city.fill.color.lerpColors(blue,night,n)
  city.fill.groundColor.lerpColors(earth,ground,n)
  city.sun.intensity=3.56*(1.-n)+.339*n
  city.fill.intensity=1.75*(1.-n)+.478*n
  scene.fog.color.lerpColors(sunFog,nightFog,n)
  scene.fog.density=.000386+.000057*n
 }
 function update(t,room){
  align(eye,camera,room)
  u.base.value.w=t;u.clock.value.z=t
  const a=reduced.matches?1:Math.min(1,Math.max(0,(performance.now()-changed)/850))
  value=from+(target-from)*a*a*(3-2*a)
  if(prev!==value||previousRoom!==room){
    setExposure(value)
    if(room)room.scene.traverse(o=>o.userData?.indoorLight?.(value))
    if(prev>=0&&Math.abs(value-prev)>.18)steady.valid=false
    previousRoom=room;prev=value
  }
  return {}
 }
 setExposure(value)
 function draw(room){
  steady.scene=room?.scene||scene
  steady.portal=room?through:null
  steady.roomWindow=room;steady.draw()
 }
 return {eye,steady,update,draw}
}
