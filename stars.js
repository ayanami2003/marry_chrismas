import * as T from './lib/three.mjs'
import {random} from './sky.js'
import {glowBlend} from './light.js'

// A distant layer fixed to the room. Camera motion shifts each depth at a
// different rate. The near motes, falling snow and palm use separate depths.
export function starField(scene,air){
 const r=random(907),geo=new T.BufferGeometry(),p=[],ids=[]
 for(let i=0;i<4500;i++){
  const depth=22+36*r()
  const x=(r()-.5)*2.36
  const y=i<3100?(r()-.5)*1.12:.23+.24*x+.09*Math.sin(x*6)+(r()+r()+r()-1.5)*.19
  p.push(x*depth*.631,y*depth*.631,15.86-depth)
  ids.push(r(),r(),r(),-1)
 }
 // The galaxy floats in a deeper field that extends past both edges of
 // the disc. Faint clusters fill the sky beyond the arms on tall phones.
 for(let i=0;i<5400;i++){
  const depth=26+25*r(),x=(r()-.5)*1.72
  const band=r()<.5?-.32:.38
  const y=band+.22*x+.08*Math.sin(5*x+band*4)+(r()+r()+r()-1.5)*.19
  p.push(x*depth*.631,y*depth*.631,15.86-depth)
  ids.push(r(),r(),r(),-2)
 }
 for(let i=0;i<118;i++){
  p.push(0,0,-7)
  ids.push(.9,.88,.1,i/118)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setAttribute('seed',new T.Float32BufferAttribute(ids,4))
 const stars=new T.Points(geo,new T.ShaderMaterial({
  transparent:true,depthWrite:false,...glowBlend,uniforms:air,
  vertexShader:`
  uniform float resolution,time,spread,live;
  uniform vec2 drift;
  attribute vec4 seed;
  varying vec3 tint;
  varying float light,flare;
  void main(){
   if(seed.w< -1.5&&spread<.04){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
   vec3 p=position;
   float phase=seed.y*89.;
   float flick=.5+.5*sin(phase+time*(.7+2.*seed.z));
   p.xy+=drift*.79+vec2(sin(time*.16+p.y*.2),cos(time*.17+p.x*.22))*.18;
   float size=pow(seed.x,7.);
   flare=smoothstep(.934,.993,seed.x);
   light=(.27+.59*size)*(.32+.65*flick+pow(flick,8.)*.4);
   tint=mix(vec3(.31,.63,1.),vec3(.88,.95,1.),seed.y);
   if(seed.z>.85)tint=vec3(1.,.78,.41);
   float side=.0022+.006*size+.011*flare;
   if(seed.w>=0.){
    float cycle=floor(time/9.);
    float t=fract(time/9.)*7.1;
    float left=step(.5,fract(cycle*.618+.83));
    vec2 origin=vec2(mix(-.35,.35,left),.44-fract(cycle*.371)*.21);
    vec2 direction=vec2(mix(.69,-.69,left),-.28);
    p.xy=(origin+direction*(t-.27*seed.w))*14.42+drift*.6;
    light=(1.-smoothstep(.7,1.,t))*smoothstep(.0,.16,t)*pow(1.-seed.w,2.);
    tint=vec3(.5,.83,1.);
    flare=step(seed.w,.015);
    side=.003+.017*flare;
   }
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   float y=gl_Position.y/gl_Position.w;
   float sky=mix(smoothstep(-.34,.16,y),.42+.58*smoothstep(-.34,.56,y),live);
   light*=mix(sky,.76+.18*smoothstep(.1,.95,abs(y)),spread);
   if(seed.w< -1.5){
    side*=.63;
    light*=.63*smoothstep(.04,.97,spread);
    tint=mix(vec3(.37,.58,1.),tint,.58);
   }
   light*=.81+.66*spread;
   gl_PointSize=max(1.,resolution*side);
  }`,
  fragmentShader:`
  varying vec3 tint;
  varying float light,flare;
  void main(){
   vec2 uv=abs(gl_PointCoord*2.-1.);
   float d=dot(uv,uv);
   if(d>1.)discard;
   float a=exp(-d*(5.+flare*60.))+.14*exp(-d*4.);
   float spike=pow(1.-min(1.,min(uv.x,uv.y)*15.+sqrt(d)),3.);
   gl_FragColor=vec4(tint,light*(a+flare*spike));
  }`
 }))
 stars.frustumCulled=false;stars.renderOrder=-8
 scene.add(stars)
}
