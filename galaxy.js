import * as T from './lib/three.mjs'
import {random} from './sky.js'
import {glowBlend} from './light.js'

const tau=Math.PI*2
const rand=random(52173)
function normal(){return rand()+rand()+rand()-1.5}

// Shared logarithmic arms for stars that came from the tree and the gas
// between them. Keep the disc thin at its edge, deep around its nucleus.
export function stellarOrbit(){
 const r=rand()**.82*5.9
 const branch=rand()<.5?0:Math.PI
 const twist=3.68*Math.log(1+r*1.36)
 let a=branch+twist+.11*Math.sin(r*3+branch)
 const k=rand()
 if(k<.17)a+=rand()*tau
 else if(k<.36)a+=1.06+.38*Math.sin(r*1.76)+normal()*.47
 else a+=normal()*(.29+.28/(r+.2))+(rand()<.27?-.34:0)
 const altitude=normal()*(.13+.48*Math.exp(-r*1.95)+.028*r)+(rand()<.055?normal()*.95:0)
 return [Math.cos(a)*r,altitude+.064*r*Math.sin(a+1.3),Math.sin(a)*r]
}

export function mountGalaxy(scene,camera,u){
 const m=new T.Object3D(),depth=new T.Matrix4(),positions=[],features=[]
 // Irregular clusters of young stars, diffuse gas knots and foreground suns.
 function add(x,y,z,type,seed=rand()){
  positions.push(x,y,z)
  features.push(type,seed,rand(),rand())
 }
 for(let i=0;i<1890;i++){
  const [x,y,z]=stellarOrbit()
  const seed=rand()
  add(x,y,z,1,seed)
  if(i%3===0)for(let j=0;j<22;j++){
   const r=.025+rand()*.19
   add(x+r*normal(),y+r*normal(),z+r*normal(),0,seed)
  }
 }
 for(let i=0;i<17000;i++)add(...stellarOrbit(),0)
 for(let i=0;i<440;i++)add(normal()*6.6,normal()*7.2,normal()*6.6,2)
 add(0,0,0,3)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('seed',new T.Float32BufferAttribute(features,4))
 const points=new T.Points(geometry,new T.ShaderMaterial({
  uniforms:u,transparent:true,depthWrite:false,depthTest:false,...glowBlend,
  vertexShader:`
   attribute vec4 seed;
   uniform mat4 disc;
   uniform float spread,time,pixels;
   varying float type,glow;varying vec3 tint;
   void main(){
    type=seed.x;
    vec3 p=position;
    float d=length(p.xz);
    float emergence=smoothstep(.12+.24*seed.w,.97,spread);
    float phase=seed.z*421.;
    float flick=.72+.28*sin(phase+time*(.93+seed.w));
    float heat=exp(-d*1.5);
    tint=mix(vec3(.25,.52,1.),vec3(.79,.88,1.),seed.y);
    if(seed.y>.82)tint=vec3(1.,.68,.41);
    tint=mix(tint,vec3(1.,.68,.33),min(1.,heat*2.));
    float size=.0014+.0035*pow(seed.z,5.);
    glow=(.29+.59*seed.w)*flick;
    if(type==1.){
     tint=mix(vec3(.24,.17,.71),vec3(.26,.76,1.),seed.y);
     if(seed.y>.78)tint=vec3(.97,.17,.57);
     tint=mix(tint,vec3(1.,.52,.16),min(1.,heat*1.6));
     glow=(.038+.086*seed.w)*(.88+heat*.28);
     size=.05+.106*seed.z;
    }else if(type==2.){
     p.y+=.24*sin(phase+time*.28);
     p.z+=1.15*sin(time*.34+seed.w*26.);
     size=.006+.025*pow(seed.z,3.);
     glow=(.46+.69*seed.y)*flick;
    }else if(type==3.){
     tint=vec3(1.,.86,.66);
     size=.365;glow=1.3;
    }
    vec4 mv=disc*vec4(p,1.);
    float perspective=15.86/max(.1,-mv.z);
    float visible=smoothstep(1.9,5.,-mv.z);
    glow*=emergence*visible*min(1.45,perspective);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(size*pixels*perspective,1.,pixels*.36);
   }`,
  fragmentShader:`
   varying float type,glow;varying vec3 tint;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=dot(p,p);
    if(r>1.)discard;
    float a=exp(-r*4.);
    vec3 color=tint;
    if(type==1.)a=exp(-r*4.9);
    if(type==2.){
     float ray=pow(max(0.,1.-min(abs(p.x),abs(p.y))*19.-sqrt(r)),4.);
     a=.12*exp(-r*3.)+1.34*exp(-r*106.)+.89*ray;
    }
    if(type==3.){
     float core=exp(-r*210.);
     a=.19*exp(-r*4.)+.79*exp(-r*28.)+core;
     color+=core*vec3(.22,.43,.58);
    }
    gl_FragColor=vec4(color,glow*a);
   }`
 }))
 points.frustumCulled=false;points.renderOrder=0;scene.add(points)
 let inclination=.72,heading=.3,scale=1,x=0,y=0
 return (state,pose,width,height,dt)=>{
  const s=u.spread.value
  points.visible=s>.1
  const aspect=width/height
  const palm=state.ar&&pose.seen
  const k=s<.01?1:1-Math.exp(-dt*6)
  // Keep the core in view, even with the hand close to an edge.
  x+=((palm?(pose.x-width*.5)*2.45/height:0)-x)*k
  y+=((palm?(.51*height-pose.y+pose.size*2)*2.1/height:.14)-y)*k
  const tilt=palm?pose.roll*.24:0
  const portrait=1-T.MathUtils.smoothstep(aspect,.67,1.32)
  heading+=(.24+.78*portrait+tilt-heading)*k
  inclination+=(.63+.15*portrait+(palm?pose.pitch*.21:0)+(state.elevation||0)*.45-inclination)*k
  scale+=(Math.max(1,aspect)*(1.21+.17*u.aperture.value)-scale)*k
  const zoom=scale*(.08+.92*T.MathUtils.smoothstep(s,.07,.98))
  m.position.set(x,y,0)
  m.rotation.set(inclination,state.angle*.41,heading,'ZXY')
  m.scale.setScalar(zoom)
  m.updateMatrix()
  // Limit depth on ultrawide displays while retaining perspective parallax.
  depth.makeScale(1,1,Math.min(1,1.55/Math.max(.01,zoom)))
  u.disc.value.multiplyMatrices(depth,m.matrix)
  u.disc.value.elements[14]=-camera.position.z
 }
}
