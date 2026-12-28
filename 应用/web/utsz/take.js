const bytes=(...a)=>new Uint8Array(a),str=t=>new TextEncoder().encode(t),z=n=>new Uint8Array(n)
const u32=x=>bytes(x>>>24,x>>>16,x>>>8,x),u16=x=>bytes(x>>>8,x)
function join(...b){let a=z(b.reduce((k,x)=>k+x.length,0)),n=0;for(let x of b){a.set(x,n);n+=x.length}return a}
function box(name,...parts){return join(u32(8+parts.reduce((n,a)=>n+a.length,0)),str(name),...parts)}
const full=(name,flags,...parts)=>box(name,u32(flags),...parts)
const matrix=join(u32(65536),z(12),u32(65536),z(12),u32(1073741824))
function pack(w,h,codec,chunks,keys){
 const count=chunks.length,len=count*1000,ftyp=box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41'))
 let mvhd=full('mvhd',0,z(8),u32(30000),u32(len),u32(65536),u16(256),z(10),matrix,z(24),u32(2))
 let tkhd=full('tkhd',7,z(8),u32(1),z(4),u32(len),z(16),matrix,u32(w*65536),u32(h*65536))
 let mdhd=full('mdhd',0,z(8),u32(30000),u32(len),u16(21956),z(2))
 let hdlr=full('hdlr',0,z(4),str('vide'),z(12),str('UTSZ'),z(1))
 let avc=box('avc1',z(6),u16(1),z(16),u16(w),u16(h),u32(4718592),u32(4718592),z(4),u16(1),z(32),u16(24),u16(65535),box('avcC',codec),box('colr',str('nclx'),u16(1),u16(1),u16(1),z(1)))
 let tables=box('stbl',full('stsd',0,u32(1),avc),full('stts',0,u32(1),u32(count),u32(1000)),
 full('stss',0,u32(keys.length),...keys.map(u32)),full('stsc',0,u32(1),u32(1),u32(count),u32(1)),
 full('stsz',0,z(4),u32(count),...chunks.map(a=>u32(a.length))),full('stco',0,u32(1),u32(ftyp.length+8)))
 let minf=box('minf',full('vmhd',1,z(8)),box('dinf',full('dref',0,u32(1),full('url ',1))),tables)
 let moov=box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,minf)))
 return new Blob([ftyp,u32(8+chunks.reduce((k,x)=>k+x.length,0)),str('mdat'),...chunks,moov],{type:'video/mp4'})
}
export function download(blob,file){
 let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),90000)
}
export async function movie(canvas,frames,draw,name){
 if(!window.VideoEncoder)throw Error('请用新版 Chrome 或 Edge 打开')
 const width=canvas.width,height=canvas.height
 let config={codec:'avc1.42002a',width,height,framerate:30,bitrate:24500000,latencyMode:'realtime',avc:{format:'avc'}}
 if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('当前浏览器缺少 H.264 编码器')
 let codec,chunks=[],keys=[],error
 const enc=new VideoEncoder({error:e=>error=e,output(chunk,m){
 if(m?.decoderConfig?.description)codec=new Uint8Array(m.decoderConfig.description)
 if(chunk.type==='key')keys.push(chunks.length+1)
 let b=z(chunk.byteLength);chunk.copyTo(b);chunks.push(b)
 }})
 try{
 enc.configure(config)
 for(let i=0;i<frames;i++){
  if(error)throw error
  if(!draw(i))return false
  let fr=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/30),duration:33333})
  enc.encode(fr,{keyFrame:i%60===0});fr.close()
  if(enc.encodeQueueSize>6)await enc.flush()
  await new Promise(r=>setTimeout(r,0))
 }
 await enc.flush()
 if(error||!codec||chunks.length!==frames)throw error||Error('写入帧数异常')
 download(pack(width,height,codec,chunks,keys),name+'.mp4');return true
 }finally{if(enc.state!=='closed')enc.close()}
}
