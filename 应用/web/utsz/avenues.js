import {once} from './residence.js'
import * as T from 'three'
import {u} from './view/lighting.js'
import {bridge} from './life/lanes.js'
import {mergeGeometries} from './life/BufferGeometryUtils.js'
const cos=Math.cos,sin=Math.sin,pi=Math.PI,TAU=pi*2,V=(...v)=>new T.Vector3(...v)
const get=async file=>{const r=await fetch('./mesh/'+file);if(!r.ok)throw Error(file);return r}
export function streetShader(mat){
 const base=mat.onBeforeCompile,key=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>key+'-lamp-courts'
 mat.onBeforeCompile=function(s,r){
   base.call(this,s,r)
   if(s.vertexShader.includes('varying vec3 streetPoint;'))return
   Object.assign(s.uniforms,{leaves:u.canopy,sand:u.grain,walkMap:u.footlights,walkTime:u.clock,windClock:u.base})
   s.vertexShader='varying vec3 streetPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vec4 lightPlace=vec4(transformed,1.);
    #ifdef USE_INSTANCING
    lightPlace=instanceMatrix*lightPlace;
    #endif
    streetPoint=(modelMatrix*lightPlace).xyz;`)
   s.fragmentShader='uniform sampler2D leaves,sand,walkMap;uniform vec4 windClock,walkTime; varying vec3 streetPoint;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 coverUV=(streetPoint.xz+vec2(1152.))/vec2(3840.,2304.);
     vec2 canopy=texture2D(leaves,coverUV).rg;
     float elevation=streetPoint.y-canopy.y*150.;
     float isGround=(1.-smoothstep(1.23,4.,abs(elevation)))*step(0.,min(coverUV.x,coverUV.y))*step(max(coverUV.x,coverUV.y),1.);
     const float sunny=.84;
     vec2 motion=.00029*vec2(cos(streetPoint.x*.47+windClock.w*.87),sin(.72*windClock.w+streetPoint.z*.59));
     float small=texture2D(sand,streetPoint.xz*.0101+motion).r;
     float pinhole=texture2D(sand,streetPoint.xz*.028+.83*motion).r;
     float dapple=smoothstep(.04,1.,canopy.x*(.72+.39*small+.33*pinhole));
     outgoingLight*=1.-vec3(.494,.438,.361)*dapple*sunny*isGround;
     if(walkTime.x>.001){
       float power=texture2D(walkMap,coverUV).r*isGround*walkTime.x;
       outgoingLight+=power*vec3(.539,.29,.116)*(.41+diffuseColor.r);
     }
     #include <opaque_fragment>`)
 }
 mat.needsUpdate=true
}

// Project a soft footprint underneath each physical light onto the paths.
function footlights(lamps){
 const width=1920,height=1152,data=new Uint8Array(width*height)
 for(const [x,,z,kind]of lamps){
   const u=(x+1152)*.5-.5,v=(z+1152)*.5-.5,r=[3.6,6.6,4.8,8.2][kind]
   const power=[.49,.84,.75,.85][kind]
   for(let y=Math.max(0,Math.floor(v-r));y<=Math.min(height-1,v+r);y++)
    for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(width-1,u+r);i++){
     const d=((i-u)**2+(y-v)**2)/(r*r)
     if(d>=1)continue
     const k=y*width+i
     data[k]=Math.min(255,data[k]+Math.round(255*power*(1-d)**2/(1+1.83*d)))
    }
 }
 const map=new T.DataTexture(data,width,height,T.RedFormat)
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 return map
}
function streetLights(lamps,root){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(lamps.flatMap(([x,y,z])=>[x,y,z]),3))
 const material=new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthTest:true,depthWrite:false,
   uniforms:{level:u.clock},vertexShader:`uniform vec4 level;varying float lum;
    void main(){
     vec4 a=modelViewMatrix*vec4(position,1.);
     float d=max(1.,-a.z);
     lum=level.x*(1.-smoothstep(335.,945.,d));
     a.z+=min(.42,d*.01);
     gl_Position=projectionMatrix*a;
     gl_PointSize=clamp(3910./(d+11.),5.,68.);
    }`,
    fragmentShader:`varying float lum;
     void main(){
      vec2 uv=2.*gl_PointCoord-1.;
      float f=dot(uv,uv);
      float k=1.41*exp(-f*44.)+.45*exp(-f*8.)+.054*exp(-f*3.);
      gl_FragColor=vec4(vec3(1.,.684,.354),lum*k);
     }`
 })
 const points=new T.Points(g,material)
 points.name='校园路灯';root.add(points)
 return points
}
function pavers(){
 const mat=new T.MeshPhongMaterial({color:0xffffff,specular:0x11151b,shininess:27,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{moist:u.base,lights:u.clock,cloudmap:u.grain})
   const v='varying vec3 X; varying vec2 ST; flat varying vec3 row;\n'
   s.vertexShader='attribute vec3 marks;'+v+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    X=position;ST=uv;row=marks;`)
   s.fragmentShader=v+`uniform vec4 moist,lights;uniform sampler2D cloudmap;
    float rnd(vec2 x){
      vec3 u=fract(x.xyx*vec3(.1031,.1030,.0973));u+=dot(u,u.yxz+33.33);
      return fract((u.x+u.y)*u.z);
    }
    float bandAA(float u,float span,float fw){
      float t=abs(fract(u+.5)-.5);
      float d=1.-smoothstep(span-.51*fw,span+.51*fw,t);
      return d*min(1.,2.*span/max(.0001,fw))*(1.-smoothstep(.16,.72,fw));
    }
    float stripe(float x,float mid,float halfSpan,float fw){return (1.-smoothstep(halfSpan-.55*fw,halfSpan+.55*fw,abs(x-mid)))*min(1.,2.*halfSpan/max(.0001,fw));}
    `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float w=row.x,zone=row.y,part=row.z,slope=length(fwidth(ST));
     float eye=length(X-cameraPosition);
     vec2 l=abs(fwidth(ST))+.00001;
     vec2 uv=vec2(abs(ST.x)-w,ST.y);
     float grit=texture2D(cloudmap,X.xz*.057).r;
     float coarse=texture2D(cloudmap,X.xz*.00168).r;
     float dust=texture2D(cloudmap,X.xz*.0126).r;
     float broad=dot(vec3(grit,dust,coarse)-.5,vec3(.41,.28,.093));
     vec3 base;
     if(part<.5||part>3.5){
       base=vec3(.116,.128,.137)*(.995+broad);
       if(zone>2.5||abs(zone-1.)<.01){
        vec2 tile=ST/vec2(.61,.307);
        tile.y+=.5*mod(floor(tile.x),2.);
        float seed=rnd(floor(tile));
        float visible=1.-smoothstep(.058,.581,slope);
        float crossbar=bandAA(tile.x,.0043,l.x/.61);
        float bevel=bandAA(tile.y,.009,l.y/.307);
        base=mix(vec3(.285,.296,.278),vec3(.238,.237,.211),step(-.38,uv.x))*((.91+.147*seed*visible+.071*(1.-visible))*(1.+broad*.68)-.326*max(crossbar,bevel));
        float line=stripe(uv.x,-.376,.049,l.x);
        base=mix(base,vec3(.49,.416,.286),line*.93);
        base*=1.-.168*exp(uv.x*4.);
       }else{
        float lane=stripe(uv.x,-.196,.047,l.x);
        if(zone>1.5)lane+=stripe(ST.x,0.,.054,l.x)*smoothstep(.435,.485,fract(uv.y*.163))*(1.-smoothstep(.11,1.2,l.y*.163));
        base=mix(base,vec3(.726,.708,.601),clamp(lane,0.,1.)*(part>3.5?0.:.962));
        float rub=abs(abs(ST.x)-w*.52);
        base*=1.-.1*(1.-smoothstep(.21,.8,rub))*(.28+coarse);
       }
       float drain=stripe(uv.x,-.148,.128,l.x)*bandAA(uv.y/8.72,.043,l.y/8.72);
       float bars=bandAA(uv.y/.052,.21,l.y/.052);
       base=mix(base,vec3(.077,.093,.105)*(.85-.69*bars),drain);
       vec2 mh=vec2(ST.x-w*.37,33.*(fract(uv.y/33.+.5)-.5));
       float cap=(1.-smoothstep(.302-.44*slope,.32+.44*slope,length(mh)))*(1.-smoothstep(.24,.81,slope));
       float edge=stripe(length(mh),.292,.012,slope)+stripe(length(mh),.234,.006,slope);
       base=mix(base,vec3(.138,.138,.126)*(.966+broad+.19*bandAA(dot(mh,vec2(9.,9.)),.081,slope*13.)),cap);
       base*=1.+.67*edge;
     }else{
       vec2 scale=part>2.5?vec2(.301,.593):vec2(12.,.724);
       vec2 st=uv/scale;st.y+=.5*mod(floor(st.x),2.);
       vec2 index=floor(st);
       float joint=max(bandAA(st.y,.007,l.y/scale.y),bandAA(st.x,.007,l.x/scale.x));
       float tint=(rnd(index)-.5)*(1.-smoothstep(.08,.74,slope));
       base=part<1.5?vec3(.161,.171,.157):part<2.5?vec3(.47,.455,.411):vec3(.316,.279,.235);
       base*=1.+broad*.78+.21*tint-.37*joint;
       if(part>2.5){
        float tactile=stripe(uv.x,.56,.13,l.x),ridges=bandAA(uv.x*21.,.282,l.x*21.);
        base=mix(base,vec3(.506,.349,.146)*(.95+.23*ridges+broad-.42*joint),tactile);
       }
     }
     diffuseColor.rgb=base;
    `).replace('#include <opaque_fragment>',`
     #include <opaque_fragment>`)
 }
 mat.customProgramCacheKey=()=>'avenue'
 streetShader(mat)
 return mat
}

function furniture(poles,root){
 const parts=[]
 function shape(g,colour){
  if(g.index)g=g.toNonIndexed()
  const v=g.attributes.position,a=new Float32Array(v.count*3),color=new T.Color(colour)
  for(let i=0;i<v.count;i++)color.toArray(a,i*3)
  g.setAttribute('color',new T.BufferAttribute(a,3));parts.push(g)
 }
 const dark=0x405052
 const rod=(bottom,r,top,s,c)=>shape(new T.CylinderGeometry(s,r,top-bottom,10).translate(0,(top+bottom)*.5,0),c)
 rod(-.39,.089,.25,.091,0x797d77);rod(.25,.076,.73,.066,0x5d6460);rod(.73,.054,4.676,.043,dark)
 for(let y of [.43,.59,3.944,4.572])rod(y,.069,y+.04,.069,y<2?0xe5b140:0x607279)
 shape(new T.BoxGeometry(.824,.068,.074).translate(-.363,4.63,0),dark)
 shape(new T.BoxGeometry(.611,.062,.222).translate(-.611,4.562,0),0x8b9184)
 shape(new T.BoxGeometry(.507,.023,.168).translate(-.641,4.517,0),0xf8e5b0)
 shape(new T.CylinderGeometry(.024,.025,.667,6).rotateZ(1.13).translate(-.298,4.46,0),dark)
 const g=mergeGeometries(parts),mat=new T.MeshPhongMaterial({vertexColors:true,shininess:22,specular:0x292a26})
 const list=new Map(),m=new T.Matrix4()
 for(let [x,y,z,t]of poles){
  const key=Math.floor(x/294)*88+Math.floor(z/294)
  if(!list.has(key))list.set(key,[])
  list.get(key).push(m.makeRotationY(-t).setPosition(x,y,z).clone())
 }
 const groups=[]
 for(let ms of list.values()){
  const mesh=new T.InstancedMesh(g,mat,ms.length)
  for(let i=0;i<ms.length;i++)mesh.setMatrixAt(i,ms[i])
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh)
  mesh.name='校道 · 拉丝金属灯柱';groups.push([mesh,mesh.boundingSphere])
 }
 return groups
}
export async function avenues(scene,city){
 const [{tiles,lamps,poles,routes,length,edges},buf,shade]=await Promise.all([get('avenues.json').then(r=>r.json()),get('avenues.bin.gz').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),fetch('./garden/leaf-cover.bin.gz').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())])
 const root=new T.Group();root.name='校道 · 铺装、路灯与盲道';scene.add(root)
 const a=55.66*pi/180
 for(let s of [-1,1])for(let k of [26.6,42,57.4,72.8,88.2,103.6,119]){
  let x=38.89*s
  lamps.push([-376.34+x*cos(a)+k*sin(a),28.893,887.30-x*sin(a)+k*cos(a),3])
 }
 const canopy=new T.DataTexture(new Uint8Array(shade),6144,3686,T.RGFormat)
 canopy.generateMipmaps=true;canopy.minFilter=T.LinearMipmapLinearFilter;canopy.magFilter=T.LinearFilter;canopy.needsUpdate=true
 u.canopy={value:once(canopy)}
 u.footlights={value:footlights(lamps)}
 const patches=[],posts=furniture(poles,root),bulbs=streetLights(lamps,root)
 const spread=new Set()
 for(let m of [city.floor,...city.buildings]){
   if(!spread.has(m.material)){streetShader(m.material);spread.add(m.material)}
 }
 const road=pavers()
 for(const [x,y,offset,num]of tiles){
   const inter=new T.InterleavedBuffer(new Float32Array(buf,offset,num*8),8),g=new T.BufferGeometry()
   for(let [key,n,s]of [['position',3,0],['uv',2,3],['marks',3,5]])g.setAttribute(key,new T.InterleavedBufferAttribute(inter,n,s))
   g.computeVertexNormals();g.computeBoundingSphere()
   const mesh=new T.Mesh(g,road);mesh.name='支路 · '+x+' / '+y;mesh.receiveShadow=true;root.add(mesh)
   patches.push([mesh,g.boundingSphere])
 }
 city.sun.shadow.needsUpdate=true
 return {root,routes,length,edges,lights:lamps.length,poles:poles.length,
  update(cam){
   bulbs.visible=u.clock.value.x>.001
   const eye=cam.position
   for(const [m,b] of patches)m.visible=b.center.distanceToSquared(eye)<(b.radius+1380)**2
   for(const [m,b] of posts)m.visible=b.center.distanceToSquared(eye)<(b.radius+671)**2
  }}
}
