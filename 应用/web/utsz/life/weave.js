import * as T from 'three'
const live=new Set()
const installed=new WeakSet()
const options=new URLSearchParams(location.search)
let canvas,ctx
function data(t){
 const img=t.image
 if(!canvas){canvas=new OffscreenCanvas(img.width,img.height);ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})}
 if(canvas.width!==img.width)canvas.width=img.width
 if(canvas.height!==img.height)canvas.height=img.height
 ctx.drawImage(img,0,0)
 const d=ctx.getImageData(0,0,img.width,img.height).data
 return new Uint8Array(d.buffer,d.byteOffset,d.byteLength)
}
function reclaim(tex){
 if(tex.image)tex.image.data=null
 tex.onUpdate=null
 live.delete(tex)
}
function channel(src,pixels,format=T.RGBAFormat){
 const t=new T.DataTexture(pixels,src.image.width,src.image.height,format,T.UnsignedByteType)
 for(const name of ['colorSpace','wrapS','wrapT','anisotropy','minFilter','magFilter','flipY','generateMipmaps','name'])t[name]=src[name]
 t.onUpdate=reclaim;t.needsUpdate=true;live.add(t)
 return t
}
export function wardrobeMemory(g,actor){
 if(options.has('noWeave')||!window.OffscreenCanvas)return
 const materials=new Set()
 g.scene.traverse(m=>{if(m.isSkinnedMesh)materials.add(m.material)})
 if(materials.size!==1)return
 const [m]=materials
 const {map:c,normalMap:n,metalnessMap:b}=m
 const all=[c,n,b]
 if(!b||m.roughnessMap!==b||m.transparent||m.alphaTest||m.alphaMap||m.aoMap)return
 if(all.some(t=>!t?.image||t.flipY||t.premultiplyAlpha||t.channel||t.image.width!==2048||t.image.height!==2048||!t.matrix.equals(new T.Matrix3())))return
 try{
   const split=actor<6
   const colour=data(c),normal=data(n),surface=data(b)
   const metal=split?new Uint8Array(colour.length>>2):null
   for(let j=3;j<surface.length;j+=4){
     if(split)metal[j>>2]=surface[j-1]
     else colour[j]=surface[j-1]
     normal[j]=surface[j-2]
   }
   const albedo=channel(c,colour),detail=channel(n,normal)
   if(split)albedo.anisotropy=4
   m.map=albedo;m.normalMap=detail;m.metalnessMap=split?channel(b,metal,T.RedFormat):null;m.roughnessMap=null
   m.userData.weave=split?2:1
   for(const t of all)t.image.close?.()
 }catch(err){console.warn('保留独立表面贴图',err.message)}
}
export function closeLoom(){
 if(canvas){canvas.height=canvas.width=1;canvas=ctx=null}
}
export function warmClothing(renderer){for(const t of live)renderer.initTexture(t)}
export function bindClothing(m){
 if(!m?.userData.weave||installed.has(m))return m
 installed.add(m)
 const split=m.userData.weave===2
 const modify=m.onBeforeCompile,id=m.customProgramCacheKey()
 m.onBeforeCompile=function(s,r){
   modify.call(this,s,r)
   s.fragmentShader=s.fragmentShader
    .replace('#include <map_fragment>',T.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;', 'diffuseColor.rgb *= sampledDiffuseColor.rgb;'))
    .replace('#include <roughnessmap_fragment>', 'vec4 woven=texture2D(normalMap,vNormalMapUv); float roughnessFactor=roughness*woven.a;')
    .replace('#include <metalnessmap_fragment>',split?'float metalnessFactor=metalness*texture2D(metalnessMap,vMetalnessMapUv).r;':'float metalnessFactor=metalness*sampledDiffuseColor.a;')
    .replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )','woven'))
 }
 m.customProgramCacheKey=()=>id+(split?'-eight-r':'-eight')
 return m
}
