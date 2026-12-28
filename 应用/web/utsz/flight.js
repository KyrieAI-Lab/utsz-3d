const limit=(x,a,b)=>Math.min(b,Math.max(a,x))
const pitch=(v)=>Math.atan2(v.y,Math.hypot(v.x,v.z))
const yaw=(v)=>Math.atan2(v.x,-v.z)
const turn=x=>Math.atan2(Math.sin(x),Math.cos(x))
export function route(fly,camera,maxPolar){
  const d=fly.from.distanceTo(fly.to)
  const forward=camera.getWorldDirection(fly.aim.clone())
  const goal=fly.at.clone().sub(fly.to)
  const exit=limit(pitch(goal),-1.570795,maxPolar-Math.PI*.5)
  const enter=limit(pitch(forward),-1.570795,1.56)
  const heading=yaw(forward),rotation=turn(yaw(goal)-heading)
  const far=fly.at.distanceTo(fly.to)
  const near=fly.from.distanceTo(fly.aim)
  const dip=limit((Math.min(enter,exit)+1.37)*.85,0,Math.min(.46,fly.rise*.0027))
  const change=exit-enter
  const duration=Math.max(fly.sec,Math.abs(rotation)*.985,Math.abs(change)*1.12+dip*1.26)
  fly.yaw=heading;fly.pan=rotation;fly.tilt=enter;fly.pitch=change;fly.dip=dip
  fly.near=limit(near,1.12,4880);fly.far=limit(far,1.12,4880)
  fly.sec=Math.min(3.7,duration)
  fly.maxPolar=maxPolar
  fly.lift=d>260&&Math.min(near,far)<90?.12:0
  return fly
}
export function transport(fly,k,eye,target,controls){
 const w=Math.sin(k*Math.PI)
 const heading=fly.yaw+fly.pan*k,elevation=fly.tilt+fly.pitch*k-fly.dip*w
 const radius=fly.near+(fly.far-fly.near)*k
 const h=Math.cos(elevation)*radius
 eye.addScaledVector(fly.bend,w)
 eye.y+=fly.lift*fly.rise*w*(1-w)
 target.set(eye.x+Math.sin(heading)*h,eye.y+Math.sin(elevation)*radius,eye.z-Math.cos(heading)*h)
 controls.maxPolarAngle=Math.max(fly.maxPolar,elevation+Math.PI*.5)
 if(k===1){
   controls.maxPolarAngle=fly.maxPolar
   eye.copy(fly.to)
   target.copy(fly.at)
 }
 return w
}

export function flightEye(fly,t,from,to,target,limits,height){
 if(!fly?.bend||!from?.isPerspectiveCamera)return null
 to.copy(from,false)
 let k=limit((t-fly.start)/fly.sec,0,1)
 k=k*k*(3-2*k)
 const eye=to.position
 eye.lerpVectors(fly.from,fly.to,k)
 eye.y+=fly.rise*Math.sin(k*Math.PI)
 const w=transport(fly,k,eye,target,limits)
 to.fov=fly.fo+(fly.fov-fly.fo)*k+Math.min(6,fly.rise*.02)*w
 to.updateProjectionMatrix()
 to.lookAt(target)
 eye.y=Math.max(eye.y,height(eye.x,eye.z)+1.55)
 to.updateMatrixWorld(true)
 return to
}
