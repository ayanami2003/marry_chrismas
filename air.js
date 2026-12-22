import {starField} from './stars.js?v=live9'
import {glowBlend} from './light.js'
import * as T from './lib/three.mjs'
import {random} from './sky.js'
const palette=document.createElement('canvas')
palette.width=48;palette.height=30
const probe=palette.getContext('2d',{alpha:false,willReadFrequently:true})
probe.fillStyle='#152743';probe.fillRect(0,0,48,30)
const reflections=new T.CanvasTexture(palette)
reflections.generateMipmaps=false
reflections.minFilter=T.LinearFilter
export const illumination={
 room:{value:reflections},ambient:{value:new T.Vector3(.84,.94,1.08)},
 key:{value:new T.Vector3(-.65,.7,.6)},cameraMix:{value:0}
}
let last=-1,previous,driftX=0,driftY=0
const key=new T.Vector3(),tone=new T.Vector3()
function sampleLight(video,mirror,now){
 if(now-last<.106||video.readyState<2||!video.videoWidth)return
 last=now
 probe.setTransform(mirror?-1:1,0,0,1,mirror?48:0,0)
 probe.drawImage(video,0,0,48,30)
 const data=probe.getImageData(0,0,48,30).data
 reflections.needsUpdate=true
 let R=0,G=0,B=0,sx=0,sy=0,total=0
 for(let i=0;i<data.length;i+=4){
  const x=(i/4)%48,y=Math.floor(i/192)
  const light=(data[i]+data[i+1]*2+data[i+2])/1020
  const weight=light**3
  sx+=weight*(x/24-1);sy+=weight*(1-y/15);total+=weight
  R+=data[i];G+=data[i+1];B+=data[i+2]
 }
 // Estimate screen motion from luminance changes outside the palm.
 if(previous){
  let best=1e9,ox=0,oy=0
  for(let dy=-2;dy<=2;dy++)for(let dx=-3;dx<=3;dx++){
   let cost=(Math.abs(dx)+Math.abs(dy))*400
   for(let y=3;y<27;y+=2)for(let x=4;x<44;x+=2){
    if(x>13&&x<35&&y>8)continue
    let i=(x+y*48)*4+1
    cost+=Math.min(48,Math.abs(previous[i]-data[i+(dx+dy*48)*4]))
   }
   if(cost<best){best=cost;ox=dx;oy=dy}
  }
  driftX=T.MathUtils.clamp(driftX*.92+ox*.29,-2.4,2.4)
  driftY=T.MathUtils.clamp(driftY*.92-oy*.3,-2,2)
 }
 previous=data
 const k=1/(48*30*255)
 tone.set(.54+R*k*.83,.59+G*k*.87,.71+B*k*.86)
 illumination.ambient.value.lerp(tone,.28)
 key.set(T.MathUtils.clamp(3*sx/(total+3)-.32,-1,1),.5+Math.max(0,sy/(total+1)),.63).normalize()
 illumination.key.value.lerp(key,.27)
}
export function air(scene,camera,lights){
 const r=random(782),points=[],opt=[]
 const video=document.querySelector('video')
 for(let i=0;i<880;i++){
  points.push((r()-.5)*30,(r()-.5)*22,-11+r()*22)
  opt.push(r(),r(),r(),i<108?1:0)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('opt',new T.Float32BufferAttribute(opt,4))
 const uniforms={live:{value:0},spread:{value:0},time:{value:0},resolution:{value:1},drift:{value:new T.Vector2()},focus:{value:0}}
 starField(scene,uniforms)
 const snow=new T.Points(geo,new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,...glowBlend,
  vertexShader:`attribute vec4 opt;uniform float time,resolution,focus,spread;uniform vec2 drift;
  varying float softness,strength;varying vec3 tint;
  void main(){
    vec3 p=position;
    p.z+=sin(time*.25+opt.y*16.)*1.1;
    p.y=mod(p.y+11.-time*(.15+opt.z*.37),22.)-11.;
    p.x+=.38*sin(time*.58+opt.y*26.+p.y*.24);
    p.xy+=drift*(1.-p.z*.035);
    float depth=15.86-p.z;
    softness=smoothstep(.3,8.,abs(p.z-focus));
    float light=opt.w;
    float flick=.55+.45*sin(time*(1.1+opt.y)+opt.z*150.);
    tint=mix(vec3(.78,.91,1.),vec3(1.,.55,.12),max(light,step(.84,opt.x)));
    float radius=mix(.021+.04*opt.x,.1+opt.y*.24,light);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    vec2 ndc=gl_Position.xy/gl_Position.w;
    float edge=smoothstep(.34,.93,length(ndc));
    gl_PointSize=clamp((radius+.23*softness*softness)*resolution*1.586/depth,1.,resolution*.12);
    strength=mix(.13+flick*.6,.36+flick*.37,light)*mix(1.,.2,softness)*mix(1.,edge,light)*(1.-.7*spread);
   }`,
  fragmentShader:`varying float softness,strength;varying vec3 tint;
   void main(){
    float r=length(gl_PointCoord-.5)*2.;
    float circle=1.-smoothstep(.76,1.,r);
    float glow=exp(-r*r*5.)+.72*exp(-r*r*38.);
    gl_FragColor=vec4(tint,strength*mix(glow,circle*.68+glow*.17,softness));
   }`
 }))
 snow.frustumCulled=false;snow.renderOrder=6;scene.add(snow)
 return (ar,mirror,clock,dt,res,depth,spread)=>{
  uniforms.spread.value=spread;uniforms.live.value=ar?1:0
  if(ar)sampleLight(video,mirror,clock)
  else{
   previous=null;driftX=driftY=0
   illumination.ambient.value.set(.87,.98,1.1)
   illumination.key.value.set(-.63,.74,.62)
  }
  illumination.cameraMix.value=ar?1:0
  lights[0].position.copy(illumination.key.value).multiplyScalar(7)
  lights[0].intensity=1.1+illumination.ambient.value.y*1.87
  uniforms.time.value=clock;uniforms.resolution.value=res;uniforms.focus.value=depth
  const f=1-Math.exp(-dt*6)
  uniforms.drift.value.x+=(driftX*(1-spread)-uniforms.drift.value.x)*f
  uniforms.drift.value.y+=(driftY*(1-spread)-uniforms.drift.value.y)*f
 }
}
