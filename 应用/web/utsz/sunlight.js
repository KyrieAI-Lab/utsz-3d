import * as T from 'three'
let single=false,rawDepth=false
export function lightDepth(renderer){
 if(!renderer.extensions.has('EXT_color_buffer_float')||new URLSearchParams(location.search).has('oldShadow'))return
 const p=T.ShaderLib.depth,lib=T.ShaderChunk
 rawDepth=renderer.capabilities.reverseDepthBuffer&&!new URLSearchParams(location.search).has('secondPlane')
 if(!p.fragmentShader.includes('packDepthToRGBA( fragCoordZ )'))return
 p.fragmentShader=p.fragmentShader.replace('packDepthToRGBA( fragCoordZ )','vec4( fragCoordZ )')
 lib.shadowmap_pars_fragment=lib.shadowmap_pars_fragment.replace('unpackRGBAToDepth( texture2D( depths, uv ) )',rawDepth?'(1. - texture2D( depths, uv ).x)':'texture2D( depths, uv ).x')
 single=true
}
export function scalarShadow(shadow){
 if(!single)return
 if(rawDepth){
  const {x:w,y:h}=shadow.mapSize
  const depth=new T.DepthTexture(w,h,T.FloatType)
  depth.magFilter=depth.minFilter=T.NearestFilter
  shadow.map=new T.WebGLRenderTarget(w,h,{
    format:T.RedFormat,type:T.UnsignedByteType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,
    generateMipmaps:false,depthTexture:depth
  })
  shadow.map.sunDepth=depth
  return
 }
 shadow.map=new T.WebGLRenderTarget(shadow.mapSize.x,shadow.mapSize.y,{
   type:T.FloatType,format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false
 })
}
export function lightRead(filter){
 return single?filter.replace('unpackRGBAToDepth(encoded)',rawDepth?'(1.-encoded.x)':'encoded.x'):filter
}
export function invariantLight(renderer,scene,sun){
 const opts=new URLSearchParams(location.search)
 const high=(navigator.deviceMemory??4)>=8&&(navigator.hardwareConcurrency??4)>=8
 const limit=rawDepth&&sun.shadow.mapSize.x>4096?
   Math.min(4,Math.max(1,Math.round(Number(opts.get('charts')||(high?3:1)))||1)):1
 const counters=sun.userData.tiles={limit,count:0,hits:0,draws:0,enabled:false}
 const cache=[]
 let frame=0
 const takePage=()=>{
   const shadow=sun.shadow
   if(!counters.enabled||limit===1)return null
   const which=sun.userData.chart
   const old=cache.find(page=>page.key===which&&page.ready)
   if(old){
     old.used=++frame;shadow.map=old.target
     shadow.updateMatrices(sun)
     shadow.needsUpdate=false
     counters.hits++
     return old
   }
   let page
   if(cache.length<limit){
     if(cache.length)scalarShadow(shadow)
     page={target:shadow.map}
     cache.push(page);counters.count=cache.length
   }else{
     const priority=page=>page.used+(page.key==='west'?6:0)
     page=cache.reduce((a,b)=>priority(a)<priority(b)?a:b)
     shadow.map=page.target
   }
   page.key=which;page.used=++frame;page.ready=false
   return page
 }
 const map=renderer.shadowMap,render=map.render
 const changes=[]
 map.render=function(lights,root,eye){
   if(root!==scene||!sun.shadow.needsUpdate||!sun.castShadow||!lights.includes(sun))return render.call(map,lights,root,eye)
   const page=takePage()
   if(page?.ready)return lights.length===1?undefined:render.call(map,lights,root,eye)
   try{
     scene.traverse(node=>{
       if(!node.castShadow||node.isLight)return
       let p=node
       while(p&&p!==scene){
         if(!p.visible){p.visible=true;changes.push(p)}
         p=p.parent
       }
     })
     const result=render.call(map,lights,root,eye)
     counters.draws++
     if(page)page.ready=!sun.shadow.needsUpdate
     return result
   }finally{
     for(const node of changes)node.visible=false
     changes.length=0
   }
 }
}
