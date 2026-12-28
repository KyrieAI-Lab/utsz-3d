import {tableBuffer,masked} from './mask.js'
import * as T from 'three'
import {u} from './view/lighting.js'
const v=(...p)=>new T.Vector3(...p)
const vtx=`
attribute vec4 ink;
attribute float shadeBaked;
varying vec4 tint;
varying vec3 N,P;
varying float sun;
void main(){
  tint=ink;N=normal;P=position;sun=shadeBaked;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const frag=`
varying vec4 tint;
varying vec3 N,P;
varying float sun;
uniform float level,incline;
uniform vec4 nightMode;
uniform float gold;
void main(){
 if(P.y<level+incline*P.x+.05)discard;
 float mat=floor(tint.a*255.+.5);
 float light=max(0.,dot(normalize(N),normalize(vec3(.35,1.,.63))));
 float glass=1.-step(.02,min(abs(mat-5.),abs(mat-8.)));
 vec3 x=mix(tint.rgb,vec3(.18,.315,.366),glass);
 if(mat==14.)x=vec3(.58,.593,.568);
 vec3 base=x*(.61+.36*sun+.14*light);
 base*=mix(vec3(1.),vec3(1.12,.915,.77),gold);
 vec2 bay=floor(vec2(P.x+P.z,P.y)*vec2(.437,.295));
 float h=fract(dot(fract(bay*vec2(.13426,.225)),vec2(3.6,7.67)));
 vec3 lamp=mix(vec3(.33,.728,1.),vec3(1.,.713,.42),h)*step(.36,h);
 vec3 dusk=base*vec3(.123,.167,.219)+lamp*glass*1.061;
 float metal=step(5.5,mat)*(1.-step(8.5,mat));
 dusk+=metal*vec3(.52,.446,.278)*smoothstep(25.,48.,P.y);
 vec2 dr=P.xz-vec2(92.701,339.192);
 if(abs(dot(dr,vec2(.928,.373)))<7.15&&abs(dot(dr,vec2(-.373,.928)))<35.6&&P.y>17.7&&P.y<35.62){
   float rib=smoothstep(.21,.44,tint.r-tint.g)*step(5.5,mat);
   dusk=mix(vec3(.68,.324,.128),vec3(1.,.148,.022),rib);
 }
 if(mat==15.)dusk=vec3(2.6,1.47,.685);
 gl_FragColor=vec4(mix(base,dusk,nightMode.x),1.);
}`
function slopeAt(x){
 const t=x+200,k=Math.sqrt(t*t+75*75)
 return [14.573+.00139*x+.000775*(t-k),.00139+.000775*(1-t/k)]
}
export const waterMap={cityMap:{value:null},clipVP:{value:new T.Matrix4()},river:{value:0},planeY:{value:14.573},incline:{value:.00139}}
function visibleReach(geo){
 const p=geo.attributes.position.array,stride=9,n=Math.ceil(p.length/stride)
 const boxes=tableBuffer(n*6),pass=tableBuffer(n,Uint8Array)
 for(let j=0,k=0;j<p.length;j+=stride,k+=6){
   for(let a=0;a<3;a++){
     let lo=Infinity,hi=-Infinity
     for(let i=j+a;i<j+stride&&i<p.length;i+=3){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i])}
     boxes[k+a]=.5*(lo+hi);boxes[k+a+3]=.5*(hi-lo)+.1
   }
 }
 return eye=>{
  const q=masked(boxes,pass,eye,Infinity)
  return q<0||!!(q&0xffffff)
 }
}
export function riverMirror(r,city){
 const lens=new T.PerspectiveCamera(),axis=v(),normal=v(),test=new T.Frustum()
 const rt=new T.WebGLRenderTarget(1280,720,{minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,depthBuffer:true})
 waterMap.cityMap.value=rt.texture
 const base=new T.Scene(),known=new Map(),bg=new T.Color(),vp=waterMap.clipVP.value
 const material=new T.ShaderMaterial({vertexShader:vtx,fragmentShader:frag,uniforms:{level:waterMap.planeY,incline:waterMap.incline,nightMode:u.clock,gold:u.tint},side:T.DoubleSide})
 const reach=[]
 const bounds=[[-1030,418,-516,508],[-542,335,-383,450],[-385,262,-220,385],[-220,257,-4,345],[-4,284,195,385],[195,323,387,441],[387,370,945,489]]
 for(let [x,z,a,b]of bounds)reach.push(new T.Box3(v(x,9,z),v(a,19,b)))
 const camUp=v(),mat=new T.Matrix4(),pt=v(),plane=v(),cache=new T.Matrix4()
 let checkSurface
 let oldNight=-1,oldGold=-1,changes=-1
 const S=T.MathUtils.smoothstep
 return cam=>{
  cam.updateMatrixWorld(true)
  mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  test.setFromProjectionMatrix(mat,r.coordinateSystem,r.capabilities.reverseDepthBuffer)
  const f=cam.position,d=Math.hypot(Math.max(0,Math.abs(f.x)-680),Math.max(0,Math.abs(f.z-376)-102),f.y-14)
  const fade=1-S(d,615,1390)
  if(fade<=0||f.y<=10.8||!reach.some(a=>test.intersectsBox(a))){waterMap.river.value=0;return}
  if(!checkSurface&&city.surface)checkSurface=visibleReach(city.surface)
  if(checkSurface&&!checkSurface(f)){waterMap.river.value=0;return}
  waterMap.river.value=fade
  const count=city.buildings.length
  if(cache.equals(mat)&&u.clock.value.x===oldNight&&u.tint.value===oldGold&&changes===count)return
  changes=count;oldNight=u.clock.value.x;oldGold=u.tint.value;cache.copy(mat)
  cam.getWorldDirection(axis)
  const x=T.MathUtils.clamp(f.x+axis.x*T.MathUtils.clamp((f.y-14.4)/Math.max(.15,-axis.y),42,380),-1040,970)
  const [y,m]=slopeAt(x)
  plane.set(x,y,0);normal.set(-m,1,0).normalize()
  waterMap.planeY.value=y-m*x;waterMap.incline.value=m
  lens.copy(cam,false)
  const h=pt.copy(f).sub(plane).dot(normal)
  if(h<.19){waterMap.river.value=0;cache.identity();return}
  lens.position.copy(f).addScaledVector(normal,-2*h)
  axis.reflect(normal);camUp.set(0,1,0).applyQuaternion(cam.quaternion).reflect(normal).negate()
  lens.up.copy(camUp)
  lens.lookAt(pt.copy(lens.position).add(axis));lens.near=.31;lens.far=3250;lens.updateProjectionMatrix();lens.updateMatrixWorld(true)
  vp.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
  if(city.groveMirror&&!city.groveMirror.parent)base.add(city.groveMirror)
  for(let b of city.buildings){
    if(b.userData.reflectOnly===0||b.userData.reflectOnly===3)continue
    const box=b.userData.original||b.geometry.boundingBox
    const arch=b.userData.k===2&&box.min.x<112&&box.max.x>74&&box.min.z<374&&box.max.z>304
    if(b.userData.k>1&&!arch)continue
    if(box.max.z< -580||box.min.z>1360||box.max.x< -1580||box.min.x>1490)continue
    if(!known.has(b)){
      const sub=new T.Mesh(b.userData.unsliced||b.geometry,material)
      sub.matrixAutoUpdate=false;known.set(b,sub);base.add(sub)
    }
    known.get(b).visible=!b.userData.k||box.distanceToPoint(f)<(arch?405:595)
  }
  const back=r.getRenderTarget(),alpha=r.getClearAlpha(),auto=r.autoClear
  r.getClearColor(bg)
  try{r.autoClear=true;r.setRenderTarget(rt);r.setClearColor(0,0);r.render(base,lens)}
  finally{r.setRenderTarget(back);r.setClearColor(bg,alpha);r.autoClear=auto}
 }
}
