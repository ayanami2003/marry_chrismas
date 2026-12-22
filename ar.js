import * as T from './lib/three.mjs'
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const smooth=(n,a,b)=>{const k=clamp((n-a)/(b-a),0,1);return k*k*(3-2*k)}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const offset=new T.Vector3(),axis=new T.Vector3(0,1,0),dummy=new T.Object3D()
export const fit={x:0,y:0,size:0,roll:0,pitch:0,yaw:0,span:1,unfold:0,seen:false}
const cameraZ=5/Math.tan(17.5*Math.PI/180)
let acquired=false,velocity=0,tilt=0,tiltSpeed=0,follow=0,actualDepth=0,missing=0
function palmFrame(p){
 const v=p.map(a=>new T.Vector3(a.X,a.Y,a.Z))
 const along=v[9].clone().sub(v[0]).normalize(),across=v[5].clone().sub(v[17]).normalize()
 const normal=new T.Vector3().crossVectors(across,along).normalize()
 if(normal.y<0)normal.negate()
 const upright=smooth(normal.y,.09,.82)
 let open=0
 for(const first of [5,9,13,17]){
  const proximal=v[first+1].clone().sub(v[first]).normalize()
  const distal=v[first+3].clone().sub(v[first+1]).normalize()
  open+=smooth(proximal.dot(distal),-.55,.89)*.25
 }
 // A level palm supports the tree on its normal. A vertical palm keeps a gravity bias.
 const pitch=clamp(.17+normal.z*upright*.46+along.z*.18,-.27,.66)
 const palmX=(p[9].x-p[0].x)/Math.max(1,dist(p[9],p[0]))
 const roll=clamp(-normal.x*upright*.27-along.x*.17-palmX*.33,-.58,.58)
 const yaw=clamp(Math.atan2(across.z,Math.abs(across.x)+.22)*.89+along.x*.68,-1.04,1.04)
 return {open,pitch,roll,yaw,upright}
}
export function attachAR(scene,rig){
 const mask=new T.InstancedMesh(new T.SphereGeometry(1,12,9),new T.MeshBasicMaterial({colorWrite:false,depthWrite:true}),15)
 mask.renderOrder=-50;mask.frustumCulled=false;scene.add(mask)
 return function pose(ar,p,dt,w,h,baseScale,baseY,occlude){
  mask.count=0;mask.visible=false
  rig.visible=true
  if(!ar){
   missing=0
   acquired=false;fit.seen=false;fit.unfold=0;follow=0;actualDepth=0;velocity=tilt=tiltSpeed=0
   rig.visible=true;rig.position.set(0,baseY,0);rig.rotation.set(0,0,0);rig.scale.setScalar(baseScale)
   return baseScale
  }
  const step=Math.min(.05,dt),f=1-Math.exp(-step*16)
  const restScale=baseScale*.86
  const restSize=h*restScale*.1,restX=w*.5,restY=h*.49+restSize*2.68
  if(!acquired){
   Object.assign(fit,{x:restX,y:restY,span:restSize/.352,size:restSize,unfold:1,roll:0,pitch:0,yaw:0})
   if(!p){
    rig.position.set(0,.1,0);rig.rotation.set(0,0,0);rig.scale.setScalar(restScale)
    return restScale
   }
  }
  if(p){
   missing=0
   const frame=palmFrame(p)
   const span=clamp(.46*dist(p[5],p[17])+.32*dist(p[0],p[9])+.22*dist(p[0],p[5]),h*.038,h*.58)
   const x=.38*p[0].x+.23*p[5].x+.18*p[17].x+.21*p[9].x
   const y=.38*p[0].y+.23*p[5].y+.18*p[17].y+.21*p[9].y
   const growth=.96+.04*smooth(frame.open,.14,.85)
   if(!acquired){acquired=fit.seen=true;velocity=tilt=tiltSpeed=0}
   follow+=(1-follow)*(1-Math.exp(-step*9))
   const dx=x-fit.x,dy=y-fit.y
   const snap=1-Math.exp(-step*(follow<.94?10:clamp(27+Math.hypot(dx,dy)*1.9,27,145)))
   fit.x+=dx*snap;fit.y+=dy*snap
   fit.span+=(span-fit.span)*(1-Math.exp(-step*(10+Math.min(28,Math.abs(span-fit.span)))))
   fit.unfold+=(growth-fit.unfold)*(1-Math.exp(-step*(growth>fit.unfold?8:13)))
   velocity+=((dx/Math.max(.01,step)/w)-velocity)*f
   // Damped lean of the crown with a stationary pivot at the hand.
   tiltSpeed+=(-105*tilt-16*tiltSpeed+clamp(velocity*29,-25,25))*step
   tilt=clamp(tilt+tiltSpeed*step,-.23,.23)
   fit.pitch+=(frame.pitch-fit.pitch)*f
   fit.roll+=(frame.roll+tilt-fit.roll)*f
   fit.yaw+=(frame.yaw-fit.yaw)*f
  }else{
   // Keep the last pose through short gaps, then return to the centered tree.
   missing+=step
   fit.unfold+=(1-fit.unfold)*f
   if(missing>.32){
    const ease=1-Math.exp(-step*6)
    follow*=1-ease
    fit.x+=(restX-fit.x)*ease;fit.y+=(restY-fit.y)*ease
    fit.pitch*=1-ease;fit.yaw*=1-ease;fit.roll*=1-ease
    if(follow<.002){acquired=fit.seen=false;actualDepth=follow=0}
   }
  }
  const near=clamp(fit.span/Math.min(w,h),.045,.49)
  const depth=6.5*Math.tanh(2.35*(1-.18/near))
  actualDepth+=(depth*follow-actualDepth)*f
  const perspective=1-actualDepth/cameraZ
  const heightLimit=Math.max(h*.19,fit.y-h*.054)
  const natural=fit.span*(.32+.032*fit.unfold)
  // Soft limits retain changes in apparent distance as the tree approaches the lens.
  const limit=Math.min(h*.75,w*.92,heightLimit*.96)/6
  const extent=natural/Math.pow(1+(natural/limit)**5,.2)
  fit.size=restSize*(1-follow)+Math.max(9,extent*(.18+.82*fit.unfold))*follow
  const screen=fit.size*10/h,s=screen*perspective
  rig.scale.setScalar(s)
  rig.rotation.set(fit.pitch,fit.yaw,fit.roll,'ZXY')
  offset.set(0,-2.68*s,0).applyQuaternion(rig.quaternion)
  rig.position.set((fit.x-w*.5)*10/h*perspective,(h*.5-fit.y)*10/h*perspective,actualDepth).sub(offset)
  if(occlude&&p&&fit.unfold>.16){
   const palmZ=p[5].z*.23+p[17].z*.18+p[9].z*.21+p[0].z*.38
   const world=a=>{
    const z=actualDepth+clamp((a.z-palmZ)/fit.span,-1,1)*s*4
    const k=(1-z/cameraZ)*10/h
    return new T.Vector3((a.x-w/2)*k,(h/2-a.y)*k,z)
   }
   for(const first of [1,5,9,13,17]){
    // Only fingers bent forward from the palm plane can occlude the tree.
    // Absolute landmark Z alone also moves when the entire hand tilts.
    const tip=p[first+3],knuckle=p[first],mid=p[first+1]
    const u=new T.Vector3(mid.X-knuckle.X,mid.Y-knuckle.Y,mid.Z-knuckle.Z).normalize()
    const v=new T.Vector3(tip.X-mid.X,tip.Y-mid.Y,tip.Z-mid.Z).normalize()
    if(u.dot(v)>.78||tip.Z-knuckle.Z<.014||tip.z-knuckle.z<fit.span*.18)continue
    for(let i=first;i<first+3;i++){
     const a=p[i],b=p[i+1]
     if((a.z+b.z)*.5-palmZ<fit.span*.185)continue
     const start=world(a),end=world(b)
     const radius=fit.span*(first===1?.103:.078)*10/h*perspective
     dummy.position.lerpVectors(start,end,.5)
     dummy.scale.set(radius,start.distanceTo(end)*.5+radius*.73,radius)
     dummy.quaternion.setFromUnitVectors(axis,end.sub(start).normalize())
     dummy.updateMatrix();mask.setMatrixAt(mask.count++,dummy.matrix)
    }
   }
   mask.visible=mask.count>0;mask.instanceMatrix.needsUpdate=true
  }
  return screen
 }
}
