import * as T from './lib/three.mjs'
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const offset=new T.Vector3(),axis=new T.Vector3(0,1,0),dummy=new T.Object3D()
const fit={x:0,y:0,size:0,roll:0,pitch:0,yaw:0}
const cameraZ=5/Math.tan(17.5*Math.PI/180)
let acquired=false
export function attachAR(scene,rig){
 // Depth-only finger proxies allow nearer fingers to pass in front of the rendered tree.
 const mask=new T.InstancedMesh(new T.SphereGeometry(1,12,9),new T.MeshBasicMaterial({colorWrite:false,depthWrite:true}),15)
 mask.renderOrder=-50;mask.frustumCulled=false;scene.add(mask)
 const glow=new T.Mesh(new T.PlaneGeometry(5.7,5.7),new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;void main(){float d=length(v);float a=1.-smoothstep(.08,.96,d);
   vec3 c=mix(vec3(.045,.024,.012),vec3(1.,.62,.21),smoothstep(.2,.7,d));
   gl_FragColor=vec4(c,.65*a);}`
 }))
 glow.rotation.x=-Math.PI/2;glow.position.y=-2.68;glow.renderOrder=-4;rig.add(glow)
 return function pose(ar,p,dt,w,h,baseScale,baseY,closed){
  mask.count=0;glow.visible=false;mask.visible=false
  if(!ar){
   acquired=false;rig.position.set(0,baseY,0);rig.rotation.set(0,0,0);rig.scale.setScalar(baseScale)
   return baseScale
  }
  let x=w/2,y=h*.735,size=h*.086*baseScale,roll=0,pitch=.06,yaw=0
  if(p){
   const span=dist(p[5],p[17]),length=dist(p[0],p[9])
   const palm=clamp(Math.max(span,length*.83),h*.066,h*.5)
   x=.35*p[0].x+.22*p[5].x+.21*p[17].x+.22*p[9].x
   y=.35*p[0].y+.22*p[5].y+.21*p[17].y+.22*p[9].y
   // Keep the tree upright in world space, with a small amount of wrist roll.
   roll=clamp((p[0].x-p[9].x)/palm*.23,-.28,.28)
   pitch=clamp(.19+(p[9].z-p[0].z)/palm*.26,.08,.43)
   yaw=clamp((p[5].z-p[17].z)/palm*.85,-.7,.7)
   const topMargin=Math.max(44,h*.08)+(x>w*.72||x<w*.2?24:0)
   size=Math.max(9,Math.min((closed?.138:.34)*palm,h*.106,w*.178,(y-topMargin)/6.45))
   const palmZ=p[5].z*.25+p[17].z*.25+p[9].z*.2+p[0].z*.3
   function world(v){
    const depth=clamp((v.z-palmZ)/palm,-1,1)*size*3.6
    const factor=(1-depth*10/h/cameraZ)*10/h
    return new T.Vector3((v.x-w/2)*factor,(h/2-v.y)*factor,depth*10/h)
   }
   for(const first of [1,5,9,13,17]){
    for(let i=first;i<first+3;i++){
     const a=p[i],b=p[i+1]
     if(closed||Math.min(a.z,b.z)-palmZ<palm*.16)continue
     const start=world(a),end=world(b)
     const radius=palm*(first===1?.086:.065)*10/h
     dummy.position.lerpVectors(start,end,.5)
     dummy.scale.set(radius,start.distanceTo(end)*.5+radius*.7,radius)
     dummy.quaternion.setFromUnitVectors(axis,end.sub(start).normalize())
     dummy.updateMatrix();mask.setMatrixAt(mask.count++,dummy.matrix)
    }
   }
   mask.visible=mask.count>0;mask.instanceMatrix.needsUpdate=true
   glow.visible=true
  }
  const f=1-Math.exp(-dt*(p?24:4.5))
  if(!acquired){Object.assign(fit,{x,y,size,roll,pitch,yaw});acquired=true}
  fit.x+=(x-fit.x)*f;fit.y+=(y-fit.y)*f
  fit.size+=(size-fit.size)*(1-Math.exp(-dt*10))
  fit.pitch+=(pitch-fit.pitch)*f;fit.roll+=(roll-fit.roll)*f;fit.yaw+=(yaw-fit.yaw)*f
  const s=fit.size*10/h
  rig.scale.setScalar(s)
  rig.rotation.set(fit.pitch,fit.yaw,fit.roll,'ZXY')
  offset.set(0,-2.65*s,0).applyQuaternion(rig.quaternion)
  rig.position.set((fit.x-w*.5)*10/h,(h*.5-fit.y)*10/h,0).sub(offset)
  return s
 }
}
