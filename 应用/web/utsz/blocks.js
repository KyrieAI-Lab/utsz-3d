import {separate} from './cohorts.js'
import * as T from 'three'
function reflect(m){
 const b=m.userData.original||m.geometry.boundingBox
 if(b.max.z< -580||b.min.z>1360||b.max.x< -1580||b.min.x>1490)return 0
 if(m.userData.k===0)return 1
 if(m.userData.k===1||b.min.x<112&&b.max.x>74&&b.min.z<374&&b.max.z>304)return 2
 return 3
}
function join(list,v,c){
 if(list.length===1)return list[0]
 const host=list[0],b=host.userData
 const xyz=new Float32Array(3*v),ink=new Uint8Array(4*v),sun=new Uint8Array(4*v),n=new Int16Array(4*v)
 const indices=new Uint16Array(c)
 const box=new T.Box3(),bounds=new T.Box3(),ids=[]
 let i=0,j=0
 for(const node of list){
   const g=node.geometry,a=g.attributes
   box.union(g.boundingBox);bounds.union(node.userData.original||g.boundingBox)
   xyz.set(a.position.array,3*i);ink.set(a.ink.array,4*i)
   n.set(a.orientation.array,4*i);sun.set(a.profile.data.array,4*i)
   const src=g.index.array
   for(let k=0;k<src.length;k++)indices[j++]=src[k]+i
   i+=a.position.count
   for(const record of node.userData.ids)ids.push(record)
 }
 if(i!==v||j!==c||i>65534||ids.reduce((sum,row)=>sum+row[1]*3,0)!==j)throw Error('地块索引无法闭合')
 const g=host.geometry=new T.BufferGeometry(),shade=new T.InterleavedBuffer(sun,4)
 g.setAttribute('position',new T.BufferAttribute(xyz,3))
 g.setAttribute('ink',new T.BufferAttribute(ink,4,true))
 g.setAttribute('normal',new T.BufferAttribute(n,4,true))
 g.setAttribute('orientation',g.attributes.normal)
 g.setAttribute('profile',new T.InterleavedBufferAttribute(shade,4,0,true))
 g.setAttribute('shadeBaked',new T.InterleavedBufferAttribute(shade,1,0,true))
 g.setIndex(new T.BufferAttribute(indices,1))
 g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere())
 Object.assign(b,{ids,original:bounds,center:g.boundingSphere.center,radius:g.boundingSphere.radius,blocks:list.length,reflectOnly:reflect(list[0])})
 return host
}
export function compounds(items,span){
 if(!span)return items
 const open=new Map(),groups=[]
 for(const m of items){
   const d=m.userData,mode=reflect(m)
   const v=m.geometry.attributes.position.count
   if(v>43000||mode===2||(d.k!==0&&!d.tag.startsWith('periphery'))){
     groups.push(m);continue
   }
   const key=[d.k,d.plain,mode,Math.floor(d.x/span),Math.floor(d.z/span)].join('/')
   let current=open.get(key)
   if(!current||current.v+v>65534){
     current={list:[],v:0,c:0}
     groups.push(current);open.set(key,current)
   }
   current.list.push(m);current.v+=v;current.c+=m.geometry.index.count
 }
 return groups.map(item=>item.list?join(item.list,item.v,item.c):item)
}
export function parcels(idx,tag,buf,material){
 const rows=[],V=(...p)=>new T.Vector3(...p)
 for(const [x,z,k,key,off,count,n,ids,bounds] of idx.chunks){
  if(key!==tag)continue
  let g=new T.BufferGeometry()
  let source=new Float32Array(buf,off,count*7),raw=new Uint8Array(buf,off,count*28),no=new Int16Array(buf,off,count*14)
  const triangles=count<65536?new Uint16Array(buf,off+count*28,3*n):new Uint32Array(buf,off+count*28,3*n)
  const keys=new Uint32Array(count)
  let extra=0,end=0
  if(ids.length>1){
    for(let [id,length] of ids){
      const last=end+3*length
      for(;end<last;end++){
        const j=triangles[end],before=keys[j]
        if(before&&before!==id+2)extra++
        keys[j]=id+2
      }
    }
    keys.fill(0)
  }
  const xyz=new Float32Array((count+extra)*3),ink=new Uint8Array((count+extra)*4),normals=new Int16Array((count+extra)*4),light=new Uint8Array((count+extra)*4)
  const element=count+extra<65536?new Uint16Array(triangles.length):new Uint32Array(triangles.length)
  let used=0,current=-1,index=0
  end=0
  for(let t=0;t<triangles.length;t++){
   while(t>=end){
    const next=ids[index++]
    current=next[0];end+=3*next[1]
    if(current< -1||current>32767)throw Error('楼栋索引超出范围')
   }
   const j=triangles[t]
   let key=keys[j]
   if(!key||normals[4*key-1]!==current){
    key=keys[j]=++used
    const i=key-1,p=i*3,v=i*4,b=j*28
    xyz[p]=source[j*7];xyz[p+1]=source[j*7+1];xyz[p+2]=source[j*7+2]
    ink[v]=raw[b+12];ink[v+1]=raw[b+13];ink[v+2]=raw[b+14];ink[v+3]=raw[b+15]
    light[v]=raw[b+16];light[v+1]=raw[b+17];light[v+2]=raw[b+18]
    normals[v]=no[j*14+10];normals[v+1]=no[j*14+11];normals[v+2]=no[j*14+12];normals[v+3]=current
   }
   element[t]=key-1
  }
  const shading=new T.InterleavedBuffer(light,4)
  g.setAttribute('position',new T.BufferAttribute(xyz,3))
  g.setAttribute('normal',new T.BufferAttribute(normals,4,true))
  g.setAttribute('orientation',g.attributes.normal)
  g.setAttribute('ink',new T.BufferAttribute(ink,4,true))
  g.setAttribute('shadeBaked',new T.InterleavedBufferAttribute(shading,1,0,true))
  g.setAttribute('profile',new T.InterleavedBufferAttribute(shading,4,0,true))
  g.setIndex(new T.BufferAttribute(element,1))
  g.boundingBox=new T.Box3(V(...bounds.slice(0,3)),V(...bounds.slice(3)))
  g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere())
  for(const {g:source,ids:registered,plain,original} of separate(g,ids,k)){
  let mesh=new T.Mesh(source,material(plain))
  mesh.name=(tag==='fittings'?'工坊节点 ':'实景建筑 ')+x+' / '+z+' · '+['主体','围护','细部'][k]
  mesh.userData={x,z,k,ids:registered,plain,original,tag,center:source.boundingSphere.center,radius:source.boundingSphere.radius}
  mesh.matrixAutoUpdate=false;mesh.matrixWorldAutoUpdate=false
  mesh.castShadow=k<2;mesh.receiveShadow=true
  mesh.renderOrder=-12+k
  rows.push(mesh)
  }
 }
 return rows
}
