import * as T from 'three'
const bakes = new Map()
function field(kind,batches){
 if(bakes.has(kind))return bakes.get(kind)
 const [sx,sy,sz,p]=kind==='dorm'?[192,144,304,.027]:kind==='dining'?[288,80,288,.086]:[224,128,352,.122]
 const rows=sx*sy, vox=new Uint8Array(rows*sz)
 const inv=new T.Matrix4()
 for(const {m,type,trans} of batches.values()) {
  if(!['s','wood','spine','fabric'].includes(m)||!['box','cyl','disk','taper','back'].includes(type))continue
  for(const mat of trans){
   const a=mat.elements
   const x=a[12]/p+sx*.5,y=a[13]/p+1,z=a[14]/p+sz*.5
   const rx=.5*(Math.abs(a[0])+Math.abs(a[4])+Math.abs(a[8]))/p
   const ry=.5*(Math.abs(a[1])+Math.abs(a[5])+Math.abs(a[9]))/p
   const rz=.5*(Math.abs(a[2])+Math.abs(a[6])+Math.abs(a[10]))/p
   const x0=Math.max(0,Math.floor(x-rx)),x1=Math.min(sx,Math.ceil(x+rx))
   const y0=Math.max(0,Math.floor(y-ry)),y1=Math.min(sy,Math.ceil(y+ry))
   const z0=Math.max(0,Math.floor(z-rz)),z1=Math.min(sz,Math.ceil(z+rz))
   const vol=Math.abs(mat.determinant())/(p*p*p)
   if(vol<.13)continue
   const strength=Math.min(255,Math.round(290*vol/((x1-x0)*(y1-y0)*(z1-z0))))
   const oblique=vol<rx*ry*rz*6&&vol>5
   const b=oblique?inv.copy(mat).invert().elements:undefined
   for(let w=z0;w<z1;w++)for(let v=y0;v<y1;v++)for(let u=x0;u<x1;u++){
    const i=(w*sy+v)*sx+u
    if(oblique){
     const dx=u+.5-x,dy=v+.5-y,dz=w+.5-z
     if(Math.max(Math.abs(b[0]*dx+b[4]*dy+b[8]*dz),Math.abs(b[1]*dx+b[5]*dy+b[9]*dz),Math.abs(b[2]*dx+b[6]*dy+b[10]*dz))>.52/p)continue
    }
    vox[i]=Math.min(255,vox[i]+(oblique?210:strength))
   }
  }
 }
 const tex=new T.Data3DTexture(vox,sx,sy,sz)
 tex.format=T.RedFormat;tex.type=T.UnsignedByteType;tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.unpackAlignment=1;tex.needsUpdate=true
 const bake={tex,sz:new T.Vector3(sx,sy,sz),p};bakes.set(kind,bake)
 return bake
}

let natural
function grain(){
 if(natural)return natural
 const pixels=new Uint8Array(512*512*4)
 let seed=135791
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const data=new Float32Array(512*512);for(let i=0;i<data.length;i++)data[i]=rand()-.5
 function sample(x,y,dim,dy=dim){
  const X=Math.floor(x/dim),Y=Math.floor(y/dy),fx=x/dim-X,fy=y/dy-Y
  const a=Y*512,b=(Y+1)%(512/dy)*512,xx=(X+1)%(512/dim)
  return (data[a+X]*(1-fx)+data[a+xx]*fx)*(1-fy)+(data[b+X]*(1-fx)+data[b+xx]*fx)*fy
 }
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){
  const i=4*(x+y*512)
  const noise=data[i/4], mottle=sample(x,y,64)+.56*sample(x,y,32)+.31*sample(x,y,16)+.21*sample(x,y,8)
  pixels[i]=Math.max(0,Math.min(255,127+noise*111+mottle*99))
  pixels[i+1]=Math.max(0,Math.min(255,127+sample(x,y,128,2)*130+sample(x,y,64,8)*82+noise*38))
  pixels[i+2]=Math.max(0,Math.min(255,127+noise*240))
  pixels[i+3]=255
 }
 natural=new T.DataTexture(pixels,512,512)
 natural.minFilter=T.LinearMipmapLinearFilter;natural.magFilter=T.LinearFilter;natural.generateMipmaps=true
 natural.wrapS=natural.wrapT=T.RepeatWrapping;natural.needsUpdate=true
 return natural
}
const vary=`
varying vec3 localSurface;
varying vec3 cuboid;
varying vec3 unitDist;
`
const frag=`
uniform highp sampler3D uField;
uniform highp sampler2D uDetail;
uniform vec3 uVolume;
uniform float uVoxel;
float aoCone(vec3 at,vec3 normal,float dist,float lod){
 return textureLod(uField,(at+normal*dist)/uVolume,lod).r;
}
float lightWindow(vec3 p,vec3 R){
 #if defined(LIBRARY)
 float t=min(88.,(20.85+sign(R.z)*-p.z)/max(.01,abs(R.z)));
 vec3 q=p+R*t;
 float win=(1.-smoothstep(8.,12.,abs(q.x)))*(1.-smoothstep(11.,15.,q.y));
 float roof=(1.-smoothstep(3.,6.,abs(p.x+R.x*(14.-p.y)/max(.01,R.y))))*smoothstep(.05,.5,R.y);
 return (.77*win+.38*roof)*(1.-smoothstep(5.7,8.,abs(p.x)));
 #elif defined(DINING)
 float t=(11.92+p.x)/max(.015,-R.x);
 vec3 q=p+t*R;
 return (1.-smoothstep(10.,13.,abs(q.z)))*(1.-smoothstep(4.,7.,q.y))*smoothstep(.01,.17,-R.x);
 #else
 float t=(3.85+p.z)/max(.015,-R.z);
 vec3 q=p+t*R;
 return (1.-smoothstep(.84,1.86,abs(q.x)))*(1.-smoothstep(2.15,3.6,q.y))*smoothstep(.04,.96,q.y);
 #endif
}
`
const surface=`
vec3 wn=normalize(inverseTransformDirection(normal,viewMatrix));
vec3 eyePoint=normalize(cameraPosition-localSurface);
vec3 R=reflect(-eyePoint,wn);
vec3 at=localSurface/uVoxel+vec3(uVolume.x*.5,1.,uVolume.z*.5);
float ao=aoCone(at,wn,1.44,1.19)*.69+aoCone(at,wn,2.26,2.28)*.87+aoCone(at,wn,4.12,3.09)*.90+aoCone(at,wn,7.4,4.1)*.84;
float occ=clamp(exp(-2.28*ao),.12,1.);
vec3 coords=localSurface;
vec3 mask=abs(wn);
vec2 st=(mask.y>.69?coords.xz:(mask.x>.64?coords.zy:coords.xy));
vec3 pores=texture2D(uDetail,st*vec2(1.12,1.23)).rgb-.5;
float fleck=pores.r*.104+pores.b*.162;
float smoothness=.21;
#ifdef WOOD_FINISH
 fleck+=pores.g*.42;
 smoothness=.56+pores.g*.33;
#endif
#ifdef STONE_FINISH
 fleck+=pores.r*.16;
 smoothness=.77+pores.r*.15;
#endif
#ifdef FABRIC_FINISH
 fleck+=pores.b*.31+pores.g*.14;
 smoothness=.04;
#endif
float edge=min(unitDist.x,min(unitDist.y,unitDist.z));
float gleam=1.-smoothstep(0.,.004,edge);
float fresnel=pow(1.-max(0.,dot(wn,eyePoint)),3.);
float win=lightWindow(localSurface,R);
float reflection=(.013+.35*fresnel)*win*smoothness;
outgoingLight*=max(.45,1.+fleck);
outgoingLight+=max(0.,reflection)*vec3(.79,.9,1.10)+gleam*(.035+.06*win)*smoothness;
outgoingLight*=occ*vec3(1.0, .93+.07*occ, .85+.15*occ);
outgoingLight=max(vec3(0.),outgoingLight);
vec3 whites=max(vec3(0.),outgoingLight-.62);
outgoingLight=min(vec3(.62),outgoingLight)+.38*(1.-exp(-whites/.38));
`
export function bakeRoom(kind,batches,materials){
 const {tex,sz,p}=field(kind,batches)
 for(const id of ['s','wood','stone','fabric','spine','leaf']){
  const m=materials[id];if(!m)continue
  const original=m.onBeforeCompile.bind(m)
  m.customProgramCacheKey=()=>kind+'/solid/'+id
  m.onBeforeCompile=(shader,renderer)=>{
   original(shader,renderer)
   Object.assign(shader.uniforms,{uField:{value:tex},uVoxel:{value:p},uVolume:{value:sz},uDetail:{value:grain()}})
   shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    localSurface=(instanceMatrix*vec4(transformed,1.)).xyz;
    cuboid=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    unitDist=abs(normal)*3.+(.5-abs(position))*cuboid;
   `)
   shader.fragmentShader='#define '+kind.toUpperCase()+'\n#define '+id.toUpperCase()+'_FINISH\n'+vary+frag+shader.fragmentShader.replace('#include <opaque_fragment>',surface+'\n#include <opaque_fragment>')
  }
 }
}
