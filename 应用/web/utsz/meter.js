export function meter(renderer,canvas){
 const gl=renderer.getContext(),queue=[],done=[],log=[]
 const el=document.createElement('aside')
 el.setAttribute('aria-label','图形性能')
 el.style.cssText='position:fixed;pointer-events:none;z-index:80;top:78px;right:22px;padding:9px 13px;color:#f2ffff;background:rgba(9,23,29,.84);font:500 12px/1.6 system-ui,sans-serif;border:1px solid #d9f8ff35;border-radius:11px;font-variant-numeric:tabular-nums;letter-spacing:.1px;white-space:pre;text-align:right'
 document.body.appendChild(el)
 let since=0,refreshed=-1,latest=null,last=0,failed=false
 function clean(){
   if(!gl.isContextLost())for(const f of queue)gl.deleteSync(f.sync)
   queue.length=done.length=0
   since=0;last=0;refreshed=-1;failed=false
   latest=null
 }
 document.addEventListener('visibilitychange',clean)
 function frame(){
  const ts=performance.now()
  if(document.hidden||gl.isContextLost()||failed)return
  if(!since)since=ts
  while(queue.length){
    const f=queue[0]
    const status=gl.clientWaitSync(f.sync,0,0)
    if(status===gl.TIMEOUT_EXPIRED)break
    queue.shift();gl.deleteSync(f.sync)
    if(status===gl.WAIT_FAILED){failed=true;break}
    done.push({at:ts,start:f.start,ms:f.ms})
  }
  const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(!sync||failed){
    if(sync)gl.deleteSync(sync)
    el.textContent='图形计时暂不可用';failed=true
    return
  }
  queue.push({sync,start:ts,ms:last?ts-last:null});last=ts
  if(!done.length||ts-refreshed<500)return
  refreshed=ts
  const left=Math.max(since,ts-10000),seconds=(ts-left)*.001
  while(done.length&&done[0].at<=left)done.shift()
  const a=done.map(f=>f.ms).filter(x=>x!=null).sort((a,b)=>a-b)
  const p95=a.length?a[Math.ceil(a.length*.95)-1]:0
  const hz=done.length/Math.max(.001,seconds)
  latest={at:ts,seconds,p95,completed:done.length,hz,queue:queue.length,w:canvas.width,h:canvas.height}
  log.push(latest);if(log.length>240)log.shift()
  const title=seconds<3?'正在采样':hz.toFixed(1)+' 帧/秒'
  el.textContent=canvas.width+' × '+canvas.height+'   ·   '+title+'\n'+
    '近 '+seconds.toFixed(1)+' 秒  '+done.length+' 帧   /   P95 '+p95.toFixed(1)+' ms'
 }
 function close(){
   clean()
   document.removeEventListener('visibilitychange',clean)
   el.remove()
 }
 return {frame,clean,close,get current(){return latest},log}
}
