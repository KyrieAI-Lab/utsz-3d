const tick=()=>new Promise(done=>setTimeout(done,16))
async function drained(gl){
 const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 if(!fence)return
 gl.flush()
 try{
  while(!gl.isContextLost()){
   const s=gl.clientWaitSync(fence,0,0)
   if(s!==gl.TIMEOUT_EXPIRED)break
   await new Promise(done=>setTimeout(done,7))
  }
 }finally{gl.deleteSync(fence)}
}
export async function readiness({city,scene,renderer:r,camera,life,cover,status,stable,openRoom,sample}){
 const gl=r.getContext(),start=performance.now()
 const enrolled=new Set()
 function canvases(root){
   root.traverse(o=>{
     const tex=o.material?.map
     if(!tex?.isCanvasTexture||enrolled.has(tex)||!tex.image?.width)return
     enrolled.add(tex);r.initTexture(tex)
   })
 }
 function streams(){
   if(!r.initCampusBuffers||new URLSearchParams(location.search).has('noStreams')||(navigator.deviceMemory??4)<8)return
   const upload=[],elements=new Set()
   scene.traverse(o=>{
     if(!o.geometry?.attributes?.position||o.isSkinnedMesh||o.isInstancedMesh)return
     if(!o.isMesh&&!o.isLine&&!o.isPoints)return
     upload.push(o);elements.add(o.geometry.index)
     o.userData.enqueueIndices?.(elements)
   })
   r.initCampusBuffers(upload,elements)
 }
 const original=cover.style.pointerEvents
 const log=[],now=()=>Math.round(performance.now()-start)
 let count=0
 async function stage(text){
  if(gl.isContextLost())throw Error('显卡连接中断')
  log.push([now(),text,r.info.programs.length,r.info.memory.textures])
  status.textContent=text;await tick()
 }
 async function compile(root,lighting){
   const target=r.getRenderTarget()
   r.setRenderTarget(stable.color)
   try{return r.compileAsync(root,camera,lighting)}finally{r.setRenderTarget(target)}
 }
 try{
  cover.style.pointerEvents='auto'
  await stage('整理山谷、树影和街景')
  await city.rest
  city.bindFields()
  const prep=[compile(scene)]
  canvases(scene)
  if(!new URLSearchParams(location.search).has('leanCompile')){
    const group=city.materialQueue()
    prep.push(compile(group,scene))
    prep.push(compile(stable.filter),compile(stable.display))
  }
  if(new URLSearchParams(location.search).has('primeFabric')){
    const {warmClothing}=await import('./life/weave.js')
    warmClothing(r)
  }
  const defs=[['library',1],['library',2],['library',3],['dining',1],['dorm',1]]
  for(const [kind,floor] of defs){
   await stage(kind==='library'?'布置图书馆 · '+floor+' 层':kind==='dorm'?'布置荔园公寓':'布置荔园一食堂')
   const room=await openRoom(kind,floor)
   if(floor===1){prep.push(compile(room.scene));canvases(room.scene)}
  }
  await stage('准备玻璃、石材和植被光影')
  streams()
  await Promise.all(prep)
    for(const [i,f,label,p=.25]of [
      [17,0,'展开哈工大主楼和前庭'],
      [12,0,'准备林荫路上的行人和车辆'],
      [41,0,'展开汇丰商学院'],
      [0,1,'准备图书馆窗景'],
      [0,2,'准备中庭连桥'],
      [0,3,'准备阅览区'],
      [6,1,'准备食堂与餐台'],
      [7,1,'准备书桌和窗外街景'],
      [4,0,'准备运动场'],
      [2,0,'海洋大楼'],
      [8,0,'准备南方科技大学'],
      [9,0,'准备深圳大学丽湖校区'],
      [22,0,'准备大沙河与滨水林带'],
      [0,0,'展开大沙河和图书馆'],
      [10,0,'准备大学城全景']
    ]){
      await stage(label)
      if(i===9&&city.warmCorridor())await sample(i,f,p)
      await sample(i,f,p)
      if(i===17&&!new URLSearchParams(location.search).has('coldPeople')){
        life?.prime(r)
      }
      count++
    }
  stable.drawPick({x:0,y:0})
  await stage('完成镜头检查')
  await drained(gl)
  stable.reset()
  return {ms:now(),log,count,canvases:enrolled.size}
 }finally{cover.style.pointerEvents=original}
}
