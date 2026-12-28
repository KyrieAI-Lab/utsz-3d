import * as T from 'three'
const flags=new URLSearchParams(location.search)
const allowed=Number(flags.get('cohorts')??1)
const threshold=Number(flags.get('clipAt')||1800)
const detail=f=>f===5||f===8||f===14
function minor(src){
 const m=new T.MeshLambertMaterial().copy(src)
 m.defines={...src.defines}
 m.userData=src.userData
 m.customProgramCacheKey=()=>src.customProgramCacheKey()+'-solid'
 m.onBeforeCompile=(s,r)=>{
   src.onBeforeCompile.call(src,s,r)
   s.fragmentShader=s.fragmentShader
     .replace('if(family==5.||family==8.){','if(false){')
     .replace('if(family==14.&&','if(false&&')
     .replace('if(family==14.)diffuseColor','if(false)diffuseColor')
     .replace('float glass=(family==5.||family==8.)?1.:0.;','float glass=0.;')
 }
 return m
}
export function variants(mat){return mat.map((m,i)=>i?minor(m):m)}
export function separate(source,ids,level){
 const list=source.index.array,count=list.length/3,full=[{g:source,ids,plain:0}]
 if(!allowed||count<96||level===0&&allowed===2)return full
 const a=source.attributes,ink=a.ink.array,xyz=a.position.array,norm=a.orientation.array,shade=a.profile.array
 const rich=new Uint8Array(count)
 let needed=0
 for(let t=0;t<count;t++){
   const p=ink[list[t*3]*4+3]
   if(detail(p)||p!==ink[list[t*3+1]*4+3]||p!==ink[list[t*3+2]*4+3]){rich[t]=1;needed++}
 }
 if(!needed){full[0].plain=1;return full}
 if(count-needed<threshold)return full
 const original=source.boundingBox
 const out=[]
 for(let part=0;part<2;part++){
   const keys=new Uint32Array(xyz.length/3),n=part?needed:count-needed
   const refs=new Uint32Array(Math.min(keys.length,n*3))
   let vc=0
   for(let j=0;j<count;j++)if(rich[j]===part){
     for(let k=j*3;k<j*3+3;k++){
        const i=list[k]
        if(!keys[i]){refs[vc]=i;keys[i]=++vc}
     }
   }
   const indices=vc<65536?new Uint16Array(n*3):new Uint32Array(n*3)
   const table=[]
   let head=0,start=0
   for(const [id,len]of ids){
     let size=0
     for(let u=0;u<len;u++,head++)if(rich[head]===part){
        size++
        const off=3*head
        indices[start++]=keys[list[off]]-1;indices[start++]=keys[list[off+1]]-1;indices[start++]=keys[list[off+2]]-1
     }
     if(size)table.push([id,size])
   }
   if(start!==n*3)throw Error('原始索引与分区不一致')
   const flat=new Float32Array(vc*3),c=new Uint8Array(vc*4),s=new Uint8Array(vc*4),nn=new Int16Array(vc*4)
   for(let j=0;j<vc;j++){
     const v=refs[j],w=v*3,p=j*3
     flat[p]=xyz[w];flat[p+1]=xyz[w+1];flat[p+2]=xyz[w+2]
     for(let k=0;k<4;k++){
       const t=j*4+k,b=v*4+k
       c[t]=ink[b];s[t]=shade[b];nn[t]=norm[b]
     }
   }
   const g=new T.BufferGeometry(),day=new T.InterleavedBuffer(s,4)
   g.setAttribute('position',new T.BufferAttribute(flat,3))
   g.setAttribute('normal',new T.BufferAttribute(nn,4,true))
   g.setAttribute('orientation',g.attributes.normal)
   g.setAttribute('ink',new T.BufferAttribute(c,4,true))
   g.setAttribute('shadeBaked',new T.InterleavedBufferAttribute(day,1,0,true))
   g.setAttribute('profile',new T.InterleavedBufferAttribute(day,4,0,true))
   g.setIndex(new T.BufferAttribute(indices,1))
   g.computeBoundingBox();g.boundingBox.expandByScalar(.02)
   g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere())
   out.push({g,ids:table,plain:+!part,original})
 }
 return out
}
