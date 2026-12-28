import * as T from 'three'
import {mergeGeometries} from './BufferGeometryUtils.js'
const root=n=>new URL('./students/'+n,import.meta.url).href
const loader=new T.TextureLoader(),cast=[],cache=new Map()
const hair=['312722','241d1b','242127','2a211e','211c1b','231d1e','1e1e20','372825','262221','211e21','191818','2b201c','292727','312320','3a2722']
const shift=[-.028,.006,.021,-.044,-.042,-.021,-.037,-.021,.002,.004,.017,-.014,.031,-.038,-.068]
const lower=[.012,.007,.009,.038,.011,.016,.004,.009,.003,.002,.018,.021,.001,.021,.03]
const skin=['ffdbc5','ffe1cd','ffd6c4','ffe0cf','ffdac5','ffe1d5','ffd1b2','ffe0cb','f4c2a4','ffdabd','ffdcc4','ffe6dc','ebbc99','ffd5b0','ffddc9']
const glint=new T.MeshStandardMaterial({color:0x343032,roughness:.33,metalness:.41})
const transit=new WeakSet()
import {walkerTag} from './motion.js'
export function kinetic(m,j){
 if(!m||transit.has(m))return
 const base=m.onBeforeCompile,tag=m.customProgramCacheKey()
 m.onBeforeCompile=function(s,r){
  base.call(this,s,r)
  s.uniforms.trackWalker=walkerTag(j)
  s.fragmentShader='uniform float trackWalker;\n'+s.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\n gl_FragColor.a=trackWalker;')
 }
 m.customProgramCacheKey=()=>tag+'-walking'
 transit.add(m)
}
function texture(name){
 if(!cache.has(name))cache.set(name,loader.loadAsync(root(name+'.webp')).then(t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}))
 return cache.get(name)
}
function shades(a,j){
 const [x,y,z]=a.eyes
 const out=[],r=.0236
 for(const h of [-1,1]){
   const circle=new T.TorusGeometry(r,.0012,6,36).scale(1.11,j%2?.89:.80,1)
   circle.translate(h*x,y,z+.027);out.push(circle)
   out.push(new T.BoxGeometry(.00186,.0022,.099).translate(h*(x+.026),y+.005,z-.022))
 }
 out.push(new T.BoxGeometry(.013,.0017,.00183).translate(0,y+.003,z+.027))
 return new T.Mesh(mergeGeometries(out),glint)
}
export async function enroll(){
 const [profiles,buf]=await Promise.all([fetch(root('profiles.json')).then(r=>r.json()),fetch(root('profiles.bin.gz')).then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())])
 await Promise.all(profiles.map(async(a,j)=>{
  a.cut-=lower[j]+.01;a.offset=shift[j]
  const container=new T.Group()
  container.name='校园人物 · '+(j+1)
  await Promise.all(a.parts.map(async part=>{
    const {offset,count,indices,kind,mat}=part
    const map=await texture(mat),g=new T.BufferGeometry(),iv=new T.InterleavedBuffer(new Float32Array(buf,offset,count*8),8)
    for(let [k,h,j]of [['position',3,0],['normal',3,3],['uv',2,6]])g.setAttribute(k,new T.InterleavedBufferAttribute(iv,h,j))
    g.setIndex(new T.BufferAttribute(new Uint16Array(buf,offset+count*32,indices),1))
    if(part.blink){
       g.morphTargetsRelative=true
       g.morphAttributes.position=[new T.BufferAttribute(new Float32Array(buf,part.blink,count*3),3)]
    }
    let scalp=kind==='hair',face=kind==='face',eye=kind==='eye'
    const m=new T.MeshStandardMaterial({map,metalness:0,roughness:eye?.28:scalp?.64:.72,side:face?T.FrontSide:T.DoubleSide})
    if(scalp||kind==='brow'||kind==='lash'){
     m.alphaTest=scalp?.177:.29
     if(kind==='lash')return
     m.color.set('#'+hair[j])
     m.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
       float fibre=dot(sampledDiffuseColor.rgb,vec3(.273,.655,.072));
       diffuseColor.rgb=diffuse*clamp(.352+pow(fibre,.47)*2.84,.14,2.12);`)
     }
    }else if(eye){m.alphaTest=.5;m.side=T.FrontSide;m.color.setScalar(.71);m.roughness=.51}
    else if(face){
     m.color.set('#'+skin[j]).lerp(new T.Color(0xffeee3),.53)
     m.onBeforeCompile=s=>{
      s.uniforms.hairTone={value:new T.Color('#'+hair[j])}
      s.uniforms.orbit={value:new T.Vector3(...a.eyes)}
      s.vertexShader='varying vec3 localFace;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n localFace=position;')
      s.fragmentShader='varying vec3 localFace;uniform vec3 hairTone,orbit;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
       float fringe=smoothstep(-.026,.102,localFace.z);
       float hairline=localFace.y-orbit.y-mix(-.012,.074,fringe)+smoothstep(.04,.08,abs(localFace.x))*.014;
       float scalp=smoothstep(-.002,.004,hairline);
       float mask=1.-smoothstep(.15,.28,length((abs(localFace.x)-orbit.x)*8.));
       float occl=1.-smoothstep(.02,.047,length(vec2(abs(localFace.x)-orbit.x,(localFace.y-orbit.y)*1.9)));
       diffuseColor.rgb*=1.-.129*occl*smoothstep(.033,.074,localFace.z);
       float roots=sin(2290.*localFace.x+200.*localFace.z+31.*sin(localFace.y*61.))*(1.-smoothstep(.0003,.0014,fwidth(localFace.x)));
       diffuseColor.rgb=mix(diffuseColor.rgb,hairTone*(.779+.17*roots),scalp);
      `)
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
       float fr=1.-max(0.,dot(normal,normalize(vViewPosition)));
       outgoingLight=outgoingLight*(.89+.05*fr)+diffuseColor.rgb*vec3(.133,.105,.082);
       #include <opaque_fragment>`)
     }
    }
    kinetic(m,j)
    const obj=new T.Mesh(g,m);obj.name=kind;obj.receiveShadow=true;obj.frustumCulled=false
    container.add(obj)
  }))
  if(a.glasses)container.add(shades(a,j))
  container.traverse(m=>{
    if(!m.isMesh)return
    if(m.name==='brow'){
     const b=m.geometry.attributes.position
     for(let k=0;k<b.count;k++){
      let amount=Math.max(-1.,Math.min(1.,(Math.abs(b.getX(k))-a.eyes[0])/.015))
      b.setY(k,b.getY(k)-.0026*amount+.0015)
     }
     b.needsUpdate=true;m.scale.y=.942;m.position.y=a.eyes[1]*.058+.0024
    }
    if(m.name==='face'){
      const p=m.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        let y=p.getY(i),z=p.getZ(i),x=p.getX(i)
        let k=1.-T.MathUtils.smoothstep(y,.011,.057)
        k*=1.-T.MathUtils.smoothstep(z,.051,.072)
        const w=a.female?.041:.049
        x=x*(1-k)+k*x*w*.84/Math.max(w,Math.hypot(x,z))
        z=z*(1-k)+k*z*w/Math.max(w,Math.hypot(p.getX(i),z))
        y-=.034*k
        p.setXYZ(i,x,y,z)
      }
      p.needsUpdate=true
    }
    if(m.name==='hair'){
     const pos=m.geometry.attributes.position
     for(let v=0;v<pos.count;v++){
      let x=pos.getX(v),y=pos.getY(v),z=pos.getZ(v)
      if(['short03','bob01','bob02','braid01'].some(k=>a.parts.some(q=>q.mat===k))){
        const gain=(1-T.MathUtils.smoothstep(y,.141,.23))*T.MathUtils.smoothstep(z,.036,.109)*(1-T.MathUtils.smoothstep(Math.abs(x),.044,.087))
        y+=gain*(a.female?.06:.052);z-=gain*(a.female?.012:.023);x+=gain*(x<0?-.006:.008)
      }
      const top=T.MathUtils.smoothstep(y,.171,.235)
      x+=top*(j%3-1)*.008
      y+=top*(.004*Math.sin(x*66.+j)+.0013*Math.sin(z*122+x*257+j))+.004*top*(j%4)
      if(j===7||j===3||j===9||j===5){y+=top*.005;z+=.006*top}
      const vol=1.+.046*T.MathUtils.smoothstep(y,.089,.165)
      x*=vol;z=(z-.015)*vol+.015
      y=(y-.113)*vol+.113
      pos.setXYZ(v,x,y,z)
     }
     pos.needsUpdate=true
    }
  })
  cast[j]={...a,container}
 }))
}
const clipped=new WeakMap()
export function jacket(g,j){
 const a=cast[j]
 if(!a)return g
 if(clipped.has(g))return clipped.get(g)
 const pos=g.attributes.position,index=g.index.array
 let kept=[]
 for(let i=0;i<index.length;i+=3){
  let x=index[i],y=index[i+1],z=index[i+2]
  const h=(pos.getY(x)+pos.getY(y)+pos.getY(z))/3.
  const dx=Math.abs((pos.getX(x)+pos.getX(y)+pos.getX(z))/3.-0.)
  if(h>a.cut+.031&&dx<.32)continue
  kept.push(x,y,z)
 }
 const n=new T.BufferGeometry()
 for(const [name,attr] of Object.entries(g.attributes))n.setAttribute(name,attr)
 const coords=new Float32Array(pos.count*3)
 for(let i=0;i<pos.count;i++){
    let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const dy=y-a.cut
    const top=.026
    const amount=T.MathUtils.smoothstep(dy,-.054,top)
    if(amount>0){
      const v=z-a.offset
      let radius=(a.female?.040:.047)-amount*.012
      const d=Math.max(.01,Math.hypot(x,v)),f=T.MathUtils.lerp(1,radius/d,amount)
      x*=f;z=a.offset+v*f
      if(dy>top)y=a.cut+top
    }
    coords.set([x,y,z],i*3)
 }
 n.setAttribute('position',new T.BufferAttribute(coords,3))
 n.setIndex(kept)
 clipped.set(g,n);return n
}
export function portrait(bones,j,obj){
 const a=cast[j]
 if(!a)return null
 const head=a.container.clone(true)
 head.position.set(0,a.cut,a.offset)
 const colors=[0x667a99,0xb9bdb0,0xb1c58b,0xe99d19,0x62616a,0xbd3b4d,0xf1e6d2,0xe9e6df,0xfbf9f1,0x4b4645,0xf6f3dd,0x225357,0xba272a,0xe5e3d9,0x79452e]
 if(!a.collar){
  const h=[.074,.083,.068,.062,.068,.065,.063,.061,.04,.096,.066,.061,.077,.066,.085][j]
  const w=a.female?.0438:.0497
  let profile=[]
  for(let [r,y] of [[.5,.175],[1.003,.174],[1.089,.157],[1.107,.097],[1.098,-.06],[1.255,-.272],[1.331,-.535],[1.457,-.761],[1.421,-1.06],[.67,-1.19]])profile.push(new T.Vector2(r*w,y*h))
  const geo=new T.LatheGeometry(profile,54)
  const v=geo.attributes.position
  for(let k=0;k<v.count;k++){
    let x=v.getX(k),y=v.getY(k),z=v.getZ(k)
    const t=Math.atan2(z,x),crest=.0036*Math.cos(t*5+.1*j),open=[6,7,8,10,12,14].includes(j)
    let edge=open?.019*Math.exp(-x*x*3333)*T.MathUtils.smoothstep(z,0,.044):0
    v.setXYZ(k,x+.001*Math.sin(6*t),y+crest*.27-.26*z-edge*.42-.013,z*(j===14||j===4||j===9?1.197:1.083))
  }
  geo.computeVertexNormals()
  let knit=new T.MeshStandardMaterial({color:new T.Color(colors[j]).multiplyScalar([.63,.62,.566,.888,.548,.59,.54,.56,.61,.77,.68,.734,.652,.49,.8][j]),side:T.DoubleSide,roughness:.929})
  knit.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 knitAt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nknitAt=position;')
    s.fragmentShader='varying vec3 knitAt;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float fibre=atan(knitAt.x,knitAt.z)*133.;
     float contrast=1.-smoothstep(.5,2.6,fwidth(fibre));
     diffuseColor.rgb*=.964+contrast*.157*sin(fibre);`)
  }
  kinetic(knit,j);a.collar=new T.Mesh(geo,knit)
 }
 const collar=a.collar.clone()
 if(j===14||j===9||j===4){collar.scale.x=1.054;collar.scale.z=1.052}
 collar.position.copy(head.position);collar.position.y+=[-.008,-.008,-.006,0,-.016,-.025,0,0,0,-.007,.001,0,-.009,-.012,-.016][j]
 obj.updateMatrixWorld(true)
 if(![3,6,7,8,11,14].includes(j))bones.neck.attach(collar)
 obj.updateMatrixWorld(true);bones.Head.attach(head)
 const eyes=head.children.filter(c=>c.morphTargetInfluences)
 const phase=(j*1.27271)%3.704,interval=3.52+(j%6)*.412
 return t=>{
   let q=((t+phase)%interval)/.184
   const blink=q>1?0:Math.sin(Math.PI*q)**1.48
   for(let m of eyes)m.morphTargetInfluences[0]=blink
 }
}
