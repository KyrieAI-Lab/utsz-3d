import * as T from 'three'

const V=(...v)=>new T.Vector3(...v)
const anchors={
 dorm:[-847.3,28.1,879,48,26],
 dining:[-847,22.2,845,-24,42],
 library:[-323,31,427,6,-120]
}
const up=V(0,1,0),rotation=new T.Quaternion()
export function align(eye,cam,room){
 cam.updateMatrixWorld(true)
 eye.copy(cam,false)
 if(room){
  const [x,y,z,dx,dz]=anchors[room.kind]
  rotation.setFromAxisAngle(up,Math.atan2(-dx,-dz))
  eye.quaternion.premultiply(rotation)
  eye.position.applyQuaternion(rotation)
  eye.position.x+=x;eye.position.y+=y;eye.position.z+=z
  eye.updateMatrixWorld(true)
 }
}

export function windows(steady,scene,eye){
 const {r,u,color,reverse}=steady
 const vista=new T.WebGLRenderTarget(1,1,{samples:steady.maxSamples,depthTexture:new T.DepthTexture(1,1,reverse?T.FloatType:T.UnsignedIntType),generateMipmaps:false})
 vista.depthTexture.magFilter=vista.depthTexture.minFilter=T.NearestFilter
 const surface=new T.Mesh(steady.copy.geometry,new T.ShaderMaterial({
  uniforms:{ clampDepth:{value:0}, image:{value:vista.texture}, horizon:{value:vista.depthTexture} },
  depthTest:true,depthWrite:true,depthFunc:T.LessEqualDepth,blending:T.NoBlending,
  vertexShader:'varying vec2 coord; void main(){coord=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'varying vec2 coord; uniform sampler2D image,horizon;uniform float clampDepth; void main(){gl_FragColor=texture2D(image,coord);float d=texture2D(horizon,coord).r;gl_FragDepth=clampDepth>.5?max(d,clampDepth):min(d,clampDepth);}'
 }))
 surface.frustumCulled=false
 return function throughWindow(cam){
  if(vista.samples!==color.samples){vista.dispose();vista.samples=color.samples}

  eye.projectionMatrix.copy(cam.projectionMatrix)
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
  vista.setSize(color.width,color.height)
  const auto=r.autoClear
  try{
   r.setRenderTarget(vista)
   r.render(scene,eye)
   r.setRenderTarget(color)
   r.clear(true,true,false)
   color.deferResolve=true
   r.autoClear=false
   const d=cam.near*(cam.far/58-1)/(cam.far-cam.near)
   surface.material.uniforms.clampDepth.value=reverse?d:1-d
   r.render(surface,steady.framing)
   color.deferResolve=false; r.render(steady.scene,cam)
  }finally{
   color.deferResolve=false;r.autoClear=auto;u.depth.value=color.depthTexture
   if(r.getRenderTarget()!==color)r.setRenderTarget(color)
  }
 }
}
