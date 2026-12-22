import {mountGalaxy,stellarOrbit} from './galaxy.js?v=live8'
import {qualityController} from './quality.js?v=live8'
import {embers} from './sparks.js'
import {glowBlend} from './light.js'
import {air,illumination} from './air.js?v=live8'
import {createDetail} from './detail.js?v=live8'
import {attachAR,fit} from './ar.js?v=live8'
import * as T from './lib/three.mjs'
import {random,paintSky} from './sky.js?v=live6'
const tau=Math.PI*2,r=random(12),sin=Math.sin,cos=Math.cos,rand=()=>r()-.5
const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.1,90),renderer=new T.WebGLRenderer({canvas:document.querySelector('#world'),alpha:true,antialias:false,powerPreference:'high-performance'})
camera.position.z=5/Math.tan(17.5*Math.PI/180)
const rig=new T.Group(),tree=new T.Group()
scene.add(rig);rig.add(tree)
const pose=attachAR(scene,rig)
export const state={ar:false,hand:null,open:false,drag:false,angle:0,kick:0,zoom:1,spread:0}
const uniforms={...illumination,disc:{value:new T.Matrix4()},pixels:{value:1},aperture:{value:1},intro:{value:0},isHalo:{value:0},time:{value:0},unit:{value:1},spread:{value:0},burst:{value:99},hand:{value:new T.Vector3(99,99,0)}}
const galaxy=mountGalaxy(scene,camera,uniforms)
let width,height,scale,clock=0,baseY
const quality=qualityController()
function updateSize(){
 const length=Math.max(width,height)
 const cap=Math.min(renderer.capabilities.maxTextureSize,4096)
 const desired=Math.max(quality.target/length,Math.min(devicePixelRatio,2))
 const dpr=Math.min(desired,cap/length,Math.sqrt(10500000/(width*height)))
 renderer.setPixelRatio(dpr);renderer.setSize(width,height,false)
 renderer.domElement.dispatchEvent(new Event('qualitychange'))
}
export function resize(){
 width=innerWidth;height=innerHeight;let ratio=width/height,small=ratio<=1||width<=790,phone=small&&ratio<1.1
 scale=phone?Math.min(.87,ratio*1.94):1
 baseY=rig.position.y=phone?.28:.625
 camera.aspect=ratio;camera.updateProjectionMatrix()
 updateSize()
 paintSky(document.querySelector('#sky'),width,height)
}
const vtx=`
attribute vec3 tint,farPos;attribute vec4 opt;
uniform float time,unit,spread,burst,intro,isHalo,aperture;
uniform vec3 hand;uniform mat4 disc;uniform float pixels;
varying vec3 c;varying float kind,opacity;
void main(){
 vec3 p=position;
 float expand=0.;float phase=opt.z,s=spread;vec3 hue=tint;
 kind=opt.y;
 float flicker=sin(time*2.+phase*78.)*sin(time*3.1+phase*11.);
 float a=opt.w*(.91+.18*flicker);
 float sz=opt.x;
 float flight=(intro-1.55)/6.55;
 if(isHalo>.5){
   a*=.7+.23*sin(time*3.)+1.5*exp(-pow(abs(intro-8.1)*2.5,2.));
   if(kind==1.)p*=.92+.25*sin(time*1.4+phase*19.);
 }else if(kind==6.0){
   a*=.17+.83*smoothstep(1.5,8.,intro);
   p.y=mod(p.y-time*(.15+phase*.34)+6.,12.)-6.;
   p.x+=.25*sin(time*.6+phase*40.+p.y);
   float defocus=smoothstep(1.3,6.,abs(p.z));
   sz*=1.+defocus*.94;
   a*=1.-defocus*.69;
 }else if(kind==7.0){
   float t=clamp(burst*.55,0.,1.);
   p=position+farPos*(1.-pow(1.-t,3.));p.y-=t*t*2.5;
   a*=1.-smoothstep(.25,1.,t);sz*=1.-.65*t;
 }else if(kind==5.0){
   float th=time*(.08+phase*.16);
   p.xz=mat2(cos(th),sin(th),-sin(th),cos(th))*p.xz;
   a*=(1.-.86*s)*smoothstep(9.25,10.6,intro);
   p.xz*=.2+.8*smoothstep(9.25,10.9,intro);
 }else{
   if(kind==8.||kind==9.){
     float age=flight-opt.z;
     a*=smoothstep(0.,.008,age);
     if(kind==9.){
       float u=clamp(age*5.,0.,1.);
       p+=farPos*u;
       a*=(1.-u);
     }else{
       a*=.58+.42*smoothstep(0.,.065,age);
       sz*=.38+.62*smoothstep(0.,.055,age);
     }
   }else{
     float grow=smoothstep(0.,.17,flight-(p.y+2.4)/5.34-.015-phase*.062);
     a*=grow;
     p.xz*=1.+(1.-grow)*.6;
     p.y+=(1.-grow)*.19*sin(phase*39.);
   }
   if(a<.001){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
   if(s>.0001){
    float f=smoothstep(0.,1.,(s-.16*phase)/.84);
    expand=f;
    float th=(1.-phase*.6)*sin(f*3.14159)*2.3;
    p.xz=mat2(cos(th),sin(th),-sin(th),cos(th))*p.xz;
    float rim=length(farPos.xz);
    vec3 starlight=mix(vec3(1.,.62,.26),vec3(.49,.78,1.),smoothstep(.12,1.68,rim));
    starlight=mix(starlight,vec3(.43,.4,.92),smoothstep(2.45,5.7,rim));
    if(phase>.945)starlight=mix(starlight,vec3(1.,.76,.48),.77);
    hue=mix(hue,starlight,f);
    float alpha=(.26+.36*phase+.16*flicker)*(.57+.43*smoothstep(.0,.65,rim));
    if(kind==3.)alpha=.11;
    a=mix(a,alpha,f)*(1.+sin(f*3.14159)*.65);
    if(f>.61&&kind==0.&&phase>.98)kind=2.;
   }
   if(burst<4.)p.y+=.055*sin(burst*7.-length(p)*2.)*exp(-burst*1.5);
 }
 vec4 mv=modelViewMatrix*vec4(p,1.);
 if(expand>0.){
  vec3 orbit=farPos;
  float th=sin(3.14159*expand)*(phase-.5)*2.85;
  orbit.xz=mat2(cos(th),sin(th),-sin(th),cos(th))*orbit.xz;
  mv=mix(mv,disc*vec4(orbit,1.),expand);
 }
 float dist=length(mv.xy-hand.xy);
 float near=exp(-dist*dist*2.)*hand.z;
 mv.xy+=near*.17*(hand.xy-mv.xy);
 float z=15.858/-mv.z;
 if(kind==1.||kind==2.){
  float depth=smoothstep(16.,18.,-mv.z);
  sz*=1.+depth*.6;
  a*=1.-depth*.57;
 }
 gl_Position=projectionMatrix*mv;
 c=hue+vec3(.55,.25,.05)*near;
 opacity=a*(1.+near)*clamp(z*z,.3,1.6);
 if(kind==2.)sz*=.8+.5*flicker;
 float diameter=sz*unit;
 if(expand>0.){
  float size=.0011+.0026*phase*phase;
  if(kind==2.)size=.008+.008*phase;
  if(kind==1.||kind==8.)size=.006+.004*phase;
  if(kind==3.)size=.047;
  diameter=mix(diameter,size*pixels,expand);
 }
 gl_PointSize=max(1.,diameter*z);
}`
const frag=`
varying vec3 c;varying float kind,opacity;
void main(){
 vec2 uv=gl_PointCoord*2.-1.;float d=length(uv);
 if(d>1.)discard;
 float a;vec3 color=c;
 if(kind==0.||kind==4.)a=1.-smoothstep(.36,1.,d);
 else if(kind==2.){
   a=exp(-d*5.)+pow(max(0.,1.-abs(uv.x*uv.y)*19.-d*.8),6.)+exp(-d*d*102.);
 }else if(kind==3.)a=pow(1.-d,3.);
 else if(kind==6.)a=.6*exp(-d*d*6.)+.4*(1.-smoothstep(.5,1.,d));
 else{a=exp(-d*5.)+.76*exp(-d*d*44.);color+=.48*exp(-d*d*65.);}
 gl_FragColor=vec4(color,a*opacity);
}`
const gold=[1,.57,.15],cream=[1,.83,.46],white=[1,.96,.83],red=[1,.045,.015],blue=[.3,.75,1],jade=[.1,.97,.68]
class Dust{
 p=[];f=[];c=[];o=[];
 add(x,y,z,c,size,kind,brightness,far,progress){
 this.p.push(x,y,z);this.c.push(...c);this.o.push(size,kind,progress??r(),brightness)
 this.f.push(...(far||stellarOrbit()))
 }
 draw(parent,normal=false){
 const geo=new T.BufferGeometry()
 for(let [a,b,c] of [['position',this.p,3],['tint',this.c,3],['opt',this.o,4],['farPos',this.f,3]])geo.setAttribute(a,new T.Float32BufferAttribute(b,c))
 const obj=new T.Points(geo,new T.ShaderMaterial({uniforms:parent===starGroup?{...uniforms,isHalo:{value:1}}:uniforms,vertexShader:vtx,fragmentShader:frag,transparent:true,depthWrite:false,...(normal?{blending:T.NormalBlending}:glowBlend)}))
 obj.frustumCulled=false;parent.add(obj);obj.renderOrder=normal?-1:1;return obj
 }}
const starGroup=new T.Group()
const dust=new Dust(),ground=new Dust(),snow=new Dust(),fire=new Dust()
const tip=2.94,H=5.34,R=2.17
function pos(t,a,f=1){let rad=R*t**.85*f;return [cos(a)*rad,tip-H*t,sin(a)*rad]}
function lamp(x,y,z,c,v){
 dust.add(x,y,z,c,.115*v,1,1.06)
 dust.add(x,y,z,c,.36*v,3,.28)
 if(r()<.23)dust.add(x,y,z,c,.29*v,2,1)
}
// 每层枝梢向外弯曲，每根枝条再分出细小的侧枝。
const needles=[],shades=[]
const pineRand=random(749)
function pine(x,y,z,a,l,g){
 const dir=a+(pineRand()-.5)*.45
 const dx=l*cos(dir),dz=l*sin(dir),dy=l*(pineRand()*.54-.25)
 const w=.011+pineRand()*.013
 needles.push(x,y-w,z,x+dx,y+dy,z+dz,x-w*sin(dir),y+w,z+w*cos(dir))
 const snowline=.88-.06*cos(4.7*y+1.2*x-z*2.)-.07*sin(10.*z+3.*x)
 const frost=pineRand()>snowline&&g>.4&&dy>-.007
 const green=(.42+pineRand()*.69)*(.27+g*.73)
 shades.push(.06*green,.18*green,.14*green,...(frost?[.58,.74,.8]:[.096*green,.52*green,.32*green]),.015*green,.28*green,.19*green)
}
for(let i=0;i<17;i++){
 let t=.057+i*.057;
 for(let j=0,N=9+Math.floor(t*29);j<N;j++){
 let end=t+rand()*.035,theta=tau*(j+r()*.4)/N+i*2.4,length=.89+r()*.18
 let fall=(.055+.137*t),bend=rand()*.4, shade=r()
 for(let k=0;k<23;k++){
 let q=k/23,angle=theta+bend*q
 let y=tip-H*(end-fall*(1-q)**1.7)+.047*q**5-.058*q*q*t
 let radius=R*end**.85*q*length
 let ax=radius*cos(angle),az=radius*sin(angle)
 for(let l=-1;l<=1;l+=2){
 let L=(.044+.225*t)*(1-q*.64)*(.65+r()*.7)
 for(let m=0;m<6;m++){
 let u=m/6, a=angle+l*.97
 let x=ax+cos(a)*u*L+rand()*.05,z=az+sin(a)*u*L+rand()*.05,y1=y+u*L*(.52-q*.5)+rand()*.07
 if(q>.12){
   pine(x,y1,z,a+(m%2?1.2:-1.2),.058+pineRand()*.112*(.48+t*.65),q)
   if(m%2===0)pine(x,y1,z,a,.132+pineRand()*.067,q)
   if(q>.64)pine(x,y1,z,a+l*.62,.137,q)
 }
 let color=r()<.7?[.025,.4,.31]:[.11,.69,.55]
 if(r()<.057)color=r()<.54?gold:cream
 let sparkle=.012+.023*r(),light=(.08+q*q*.49)*(.3+.68*r())*(.57+shade)
 if(m%3===0||color===gold||color===cream)dust.add(x,y1,z,color,sparkle,0,light*.86)
 }
 }
 }
 let [x,y,z]=pos(end,theta+bend,length)
 if(r()<.63)lamp(x,y+.095,z,r()<.05?red:r()<.8?gold:cream,.35+r()*.84)
 }}
const branches=new T.BufferGeometry()
branches.setAttribute('position',new T.Float32BufferAttribute(needles,3))
branches.setAttribute('pigment',new T.Float32BufferAttribute(shades,3))
needles.length=shades.length=0
const foliage=new T.Mesh(branches,new T.ShaderMaterial({
 side:T.DoubleSide,uniforms,
 vertexShader:`attribute vec3 pigment;varying vec3 tone;uniform float intro,spread,time;uniform vec3 key,ambient;
 void main(){
 vec3 p=position;
 float growth=smoothstep(.025,.2,(intro-1.55)/6.55-(p.y+2.4)/5.34);
 float expand=1.-smoothstep(.035,.48,spread);
 float layer=clamp((2.98-p.y)/5.5,.0,1.);
 vec4 mv=modelViewMatrix*vec4(p,1.);
 vec3 normal=normalize(normalMatrix*normalize(vec3(p.x,.18+.43*layer,p.z)));
 float direct=max(0.,dot(normal,normalize(key)));
 float scallop=.68+.29*cos(2.7*p.y)+.18*sin(5.*p.z+p.x);
 float rim=pow(1.-abs(dot(normal,normalize(-mv.xyz))),2.);
 vec3 warm=vec3(1.,.55,.19)*pow(max(0.,cos(12.*p.y+8.*p.z+4.*p.x)),12.);
 float crown=clamp(length(p.xz)/(.22+2.1*layer),0.,1.);
 float breeze=sin(time*.93+p.y*.91+1.45*p.x)+.4*sin(time*1.76+p.z*1.2);
 p.x+=breeze*.012*crown;
 p.y+=sin(1.27*time+p.z*1.9+p.x)*.016*crown*crown;
 float shade=.42+.58*crown*crown;
 vec3 needles=pigment*(.45+scallop*.5+direct*.64)*ambient*shade;
 vec3 frost=vec3(.046,.11,.16)*rim*crown;
 tone=(needles+frost+warm*pigment*.77)*growth*expand;
 p.xz*=1.+.25*(1.-expand);
 p.xz*=.92+.08*growth;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 if(growth*expand<.095)gl_Position=vec4(2.,2.,2.,1.);
 }`,
 fragmentShader:`varying vec3 tone;void main(){gl_FragColor=vec4(tone,1.);}`
}))
tree.add(foliage)
// The comet and the light filaments share one parametric spiral.
function spiral(u,offset=0){
 const t=1-u,a=-Math.PI*.5+5.15*tau*u
 const radius=2.46*t**.86*Math.min(1,u*18)*(1+.018*sin(2*a)+offset)
 return new T.Vector3(radius*cos(a),tip-H*t+.115*t*sin(a*2+.15),radius*sin(a))
}
// Outermost warm fairy lights on the tips of the branches
for(let i=0;i<170;i++){
 const t=.06+.91*r()**.75
 const [x,y,z]=pos(t,i*2.399,1.061)
 lamp(x,y,z,i%5===0?white:i%4===0?red:cream,.64+r()*.72)
}
const icy=[.62,.85,1]
for(let j=0;j<5500;j++){
 const u=r(),v=rand(),p=spiral(u,v*.045)
 p.y+=v*(.028+.094*(1-u))*(1+.49*sin(u*100))
 dust.add(p.x,p.y,p.z,icy,.023+r()*.051,8,.23+r()*.41,undefined,u)
 if(j%6===0)dust.add(p.x,p.y,p.z,[.26,.6,1],.26,8,.31,undefined,u)
 dust.add(p.x,p.y,p.z,icy,.025+r()**3*.14,9,.54+r()*.82,[rand()*1.55,rand()*1.5-.16,rand()*1.55],u)
}
const path=new T.CatmullRomCurve3(Array.from({length:601},(_,i)=>spiral(i/600)))
const arc=path.getLengths(600),arcLength=arc[600]
const tube=new T.TubeGeometry(path,700,.014,6,false)
const ribbon=new T.Mesh(tube,new T.MeshBasicMaterial({color:0xeeffff,transparent:true}))
tree.add(ribbon)
for(let j=0;j<3900;j++){
 const t=r()**.7,a=tau*r(),[x,y,z]=pos(t,a,.62+r()*.53)
 const c=[cream,white,gold,red,blue,jade,gold,gold][Math.floor(8*r())]
 if(j<420)lamp(x,y,z,c,r()**2*1.3+.33)
 else dust.add(x,y,z,c,.012+r()*.044,0,.7+r()*.48)
}
for(let i=0;i<2400;i++){
 let t=r(),[x,y,z]=pos(t,tau*r(),1.1+r()**2*1.7),c=r()<.68?gold:blue;
 dust.add(x+rand(),y+rand(),z,c,.012+r()**5*.12,1,.38+r())
}
// Orbit and its reflection
for(let j=0;j<4350;j++){
 let a=tau*r(),d=2.45+rand()**3*3+.08*sin(3*a),y=-2.65+rand()*.07;
 if(j<1350)d=.08+3.9*r()**.65
 ground.add(d*cos(a),y,d*sin(a),r()<.67?icy:r()<.5?cream:blue,.017+r()**4*.115,5,.27+r()*.79)
}
for(let j=0;j<490;j++)snow.add(rand()*27,rand()*12,rand()*12,r()<.76?[.74,.88,1]:cream,.017+r()**5*.088,6,r()*.88+.12)
for(let j=0;j<2600;j++){
 let a=r()*tau,b=rand()*Math.PI,d=r()**.28*4
 fire.add(0,1.85,0,[gold,cream,red,blue,white][j%5],.04+.12*r(),7,1,[d*cos(b)*sin(a),d*sin(b),d*cos(b)*cos(a)])
}
dust.draw(tree)
const baseDust=ground.draw(rig),blizzard=snow.draw(scene),fireworks=fire.draw(rig)
const sparks=embers(rig,uniforms)
const trunk=new T.Mesh(new T.CylinderGeometry(.07,.174,4.85,16),new T.MeshStandardMaterial({color:0x45251b,roughness:.94}))
trunk.position.y=-.17;tree.add(trunk)
const balls=[],snapshots=[],lights=[]
const sphere=new T.SphereGeometry(1,22,16),cap=new T.CylinderGeometry(.24,.28,.27,10)
const metal=new T.MeshStandardMaterial({color:0xffd180,metalness:.42,roughness:.28})
const glass=[0x009758,0xd01127,0xffbd46,0x00a961].map(color=>new T.MeshStandardMaterial({color,roughness:.21,metalness:.32}))
scene.add(new T.HemisphereLight(0xfff1dd,0x503565,1.28))
for(let [x,y,z,c,v] of [[-4,7,3,0xfff7d9,3.1],[3,2,-3,0xffb04d,4],[-2,-1,4,0xfee3ab,.42],[5,4,2,0xb1caff,1.8]]){
 const l=new T.DirectionalLight(c,v);l.position.set(x,y,z);scene.add(l);lights.push(l)
}
const updateAir=air(scene,camera,lights)
for(let j=0;j<106;j++){
 let t=.13+.84*((j+r()*.3)/106)**.68,[x,y,z]=pos(t,j*2.4+rand()*.4,1.071)
 let obj=new T.Mesh(sphere,glass[[1,2,3,1,2,0,1][j%7]]),head=new T.Mesh(cap,metal)
 head.position.y=1;obj.add(head)
 obj.position.set(x,y,z);obj.scale.setScalar((.036+r()*.076)*(.52+t*.64))
 tree.add(obj);balls.push({obj,x,y,z,at:8.73+t*.62,sz:obj.scale.x,far:new T.Vector3(rand()*12,rand()*6,rand()*10)})
}
const bell=new T.LatheGeometry([[.11,.96],[.38,.86],[.57,.64],[.64,.37],[.73,-.28],[.91,-.61],[1,-.7],[.98,-.83],[.8,-.84],[.71,-.56]].map(p=>new T.Vector2(...p)),24)
const brass=new T.MeshStandardMaterial({color:0xffb328,metalness:.46,roughness:.21,side:T.DoubleSide,emissive:0x512000})
const flake=document.createElement('canvas');flake.width=flake.height=128
const fc=flake.getContext('2d')
fc.translate(64,64);fc.strokeStyle='white';fc.lineWidth=5;fc.shadowBlur=10;fc.shadowColor='#79e8ff';fc.lineCap='round'
for(let i=0;i<6;i++){
 fc.rotate(tau/6);fc.beginPath();fc.moveTo(0,0);fc.lineTo(0,55)
 for(let sign of [-1,1])for(let y of [20,36]){fc.moveTo(0,y);fc.lineTo(12*sign,y+11)}fc.stroke()
}
const snowMaterial=new T.SpriteMaterial({map:new T.CanvasTexture(flake),transparent:true,depthWrite:false})
for(let j=0;j<42;j++){
 let t=.19+.76*((j*13)%42)/42,a=1.53+j*2.399,[x,y,z]=pos(t,a,1.135)
 let obj,sz
 if(j%2){
   obj=new T.Mesh(bell,brass)
   let clapper=new T.Mesh(sphere,metal);clapper.scale.setScalar(.28);clapper.position.y=-.88;obj.add(clapper)
   let loop=new T.Mesh(new T.TorusGeometry(.2,.06,6,14),metal);loop.position.y=1.07;obj.add(loop)
   obj.rotation.z=.3*sin(j*63);obj.rotation.x=.19;sz=.084+t*.049
 }else{obj=new T.Sprite(snowMaterial);sz=.2+t*.134;obj.renderOrder=2}
 tree.add(obj);balls.push({obj,x,y,z,sz,at:(j%2?8.13:9.42)+t*.58,far:new T.Vector3(rand()*10,rand()*6,rand()*9)})
}
// Share the same vertex buffers and materials for repeated ornaments.
const batches=new Map(),temps=new T.Matrix4()
for(const item of balls){
 const {obj}=item
 if(obj.isSprite)continue
 tree.remove(obj)
 item.slots=[]
 for(const child of [obj,...obj.children]){
 const key=child.material.id+'-'+child.geometry.type+'-'+child.geometry.attributes.position.count
 if(!batches.has(key)){
  const mesh=new T.InstancedMesh(child.geometry,child.material,balls.length)
  mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batches.set(key,mesh);tree.add(mesh)
 }
 child.updateMatrix()
 item.slots.push({mesh:batches.get(key),offset:child===obj?null:child.matrix})
 }
}
// Warm highlight strips reflected by the metal and enamel.
for(const m of [...glass,metal,brass]){
 m.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,illumination)
 shader.fragmentShader='uniform sampler2D room; uniform float cameraMix;\n'+shader.fragmentShader.replace('#include <colorspace_fragment>','gl_FragColor = sRGBTransferOETF(gl_FragColor);').replace('#include <opaque_fragment>' , `
 vec3 refl=reflect(-normalize(vViewPosition),normal);
 float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.);
 float softbox=smoothstep(.82,.98,dot(refl,normalize(vec3(-.64,.87,.38))));
 float glint=smoothstep(.976,.998,dot(refl,normalize(vec3(.58,.39,.72))));
 outgoingLight+=vec3(.93,.93,1.)*(.33*rim+.45*softbox)+vec3(1.,.79,.45)*glint;
 vec3 env=texture2D(room,refl.xy*.46+.5).rgb;
 outgoingLight+=cameraMix*env*env*(.12+.45*rim);
 outgoingLight+=.12*vec3(.53,.67,.85)*smoothstep(.35,.83,-refl.y);
 #include <opaque_fragment>`)
 }
}
const rings=[]
for(let i=0;i<3;i++){
 let plane=new T.Mesh(new T.RingGeometry(.991,1,196),new T.MeshBasicMaterial({color:0xabe7ff,side:T.DoubleSide,transparent:true,depthWrite:false,...glowBlend}))
 plane.rotation.x=-Math.PI/2;plane.position.y=-2.675;rig.add(plane);rings.push(plane)
}
const star=starGroup,starGeo=new T.BufferGeometry(),verts=[],colors=[]
// Two pyramidal faces, a bevel and a narrow equatorial rim give the
// crystal real facets when the wrist turns and light slides across it.
function point(i,k=1,z=0){
 const a=i*tau/12,radius=(i%2?.149:.367)*k
 return [sin(a)*radius,cos(a)*radius,z]
}
function facet(a,b,c,shade){
 verts.push(...a,...b,...c)
 colors.push(...shade,...shade,...shade)
}
for(let i=0;i<12;i++){
 const j=i+1
 for(const sign of [1,-1]){
  const a=point(i,.84,.051*sign),b=point(j,.84,.051*sign)
  facet([0,0,.186*sign],a,b,i%2?[.46,.76,1]:[.98,1,1])
  facet(a,point(i),point(j),[.68,.91,1])
  facet(a,point(j),b,[.88,.96,1])
 }
}
starGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
starGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
starGeo.computeVertexNormals()
const silver=new T.MeshStandardMaterial({vertexColors:true,metalness:.53,roughness:.17,emissive:0x659dcc,side:T.DoubleSide})
star.add(new T.Mesh(starGeo,silver))
star.position.y=3.14;rig.add(star)
const halo=new Dust()
halo.add(0,0,.12,icy,3.3,3,.29)
halo.add(0,0,.13,icy,1.53,3,.4)
halo.add(0,0,.12,icy,2.1,2,.8)
for(let j=0;j<164;j++){
 let d=r()**2*.83,a=r()*tau
 halo.add(cos(a)*d,sin(a)*d,.14,icy,r()*.09,1,r()*.98)
}
halo.draw(star)
export function wish(){uniforms.burst.value=0}
export function aim(x,y){uniforms.hand.value.set((x/width-.5)*width/height*10,(.5-y/height)*10,1)}
export function updatePhotos(images){
 for(const p of snapshots){tree.remove(p);p.material.map.dispose();p.material.dispose()}
 snapshots.length=0
 images.forEach((image,i)=>{
 const texture=new T.CanvasTexture(image);texture.colorSpace=T.SRGBColorSpace
 const p=new T.Sprite(new T.SpriteMaterial({map:texture}))
 p.material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>','gl_FragColor=sRGBTransferOETF(gl_FragColor);')}
 p.renderOrder=3
 const a=1.57+i*2.4,t=.37+.52*((i*5)%12)/12
 p.userData.point=new T.Vector3(...pos(t,a,1.17))
 p.userData.far=new T.Vector3(3*cos(a),2.45*sin(a*2+.8),3*sin(a))
 p.layers.set(1);tree.add(p);snapshots.push(p)
 })
}
export function closest(x,y,limit=Infinity){
 let index=-1
 snapshots.forEach((p,i)=>{
 if(!p.visible)return
 const v=p.getWorldPosition(new T.Vector3()).project(camera)
 const d=Math.hypot((v.x+1)*width/2-x,(1-v.y)*height/2-y)
 if(d<limit){limit=d;index=i}
 });return index
}
const clamp=t=>Math.min(1,Math.max(0,t))
const smooth=t=>{const q=clamp(t);return q*q*(3-2*q)}
let elapsed=0
const greeting=document.querySelector('.greeting')
export function skip(){elapsed=15}
export function replay(){elapsed=0;state.open=false;state.spread=0;state.angle=0;state.kick=0;uniforms.burst.value=99}
export function tick(dt){
 if(quality.sample(dt))updateSize()
 clock+=dt;elapsed+=dt
 const t=elapsed,flight=clamp((t-1.55)/6.55)
 uniforms.intro.value=t
 const show=smooth((t-10.25)/1.55)
 greeting.style.opacity=show*(1-state.spread)
 greeting.style.transform='translateY('+((1-show)*15)+'px)'
 const count=Math.floor(700*arc[Math.floor(flight*600)]/arcLength)
 tube.setDrawRange(0,36*count)
 rings.forEach((plane,i)=>{
 const age=t-9.84-i*1.27,progress=(age%3.81)/3.81
 plane.visible=age>=0&&state.spread<.97
 plane.scale.setScalar(.28+progress*3.94)
 plane.material.opacity=.62*Math.sin(Math.PI*progress)*(1-progress)*(1-state.spread)
 })
 const u=uniforms
 state.spread+=((state.open?1:0)-state.spread)*(1-Math.exp(-dt*(state.open?4.1:3.85)))
 let s=state.spread
 u.spread.value=s;u.time.value=clock;u.burst.value+=dt;u.hand.value.z*=Math.exp(-dt*8)
 if(!state.drag)state.angle+=dt*(state.kick+(state.hand?.13:.25)+.096*s)
 state.kick*=Math.exp(-dt*1.25);tree.rotation.y=state.angle
 tree.rotation.x=(state.elevation||0)+smooth(s)*.64
 tree.rotation.z=smooth(s)*(-.24+.09*sin(clock*.42))
 foliage.visible=s<.39&&t>1.55
 aurora.visible=s<.97
 const worldScale=pose(state.ar,state.hand,dt,width,height,scale,baseY)
 u.unit.value=height*renderer.getPixelRatio()*.1*rig.scale.x
 updateAir(state.ar,state.mirror,clock,dt,renderer.domElement.height,rig.position.z,s)
 const onPalm=state.ar&&fit.seen
 let radius=1
 if(onPalm&&state.hand){
  const p=state.hand
  const span=(i,j)=>Math.hypot(p[i].X-p[j].X,p[i].Y-p[j].Y,p[i].Z-p[j].Z)
  const gap=span(8,20)/Math.max(.001,span(5,17))
  radius*=.79+.27*smooth((gap-1.1)/1.63)
 }
 u.aperture.value+=(Math.max(.59,radius)-u.aperture.value)*(1-Math.exp(-dt*8))
 u.pixels.value=renderer.domElement.height*Math.pow(Math.min(2.25,Math.max(1,width/height)),.8)
 galaxy(state,fit,width,height,dt)
 const unfurl=onPalm?fit.unfold:1
 if(onPalm&&t>11.75){
  u.intro.value=1.55+unfurl*10.4
  const n=clamp((u.intro.value-1.55)/6.55)
  tube.setDrawRange(0,36*Math.floor(700*arc[Math.floor(n*600)]/arcLength))
  tree.rotation.y+=.68*(1-unfurl)
  for(const ring of rings)ring.material.opacity*=unfurl
 }
 sparks.visible=state.ar&&u.intro.value>9&&s<.97
 baseDust.visible=s<.94&&u.intro.value>9.25
 fireworks.visible=u.burst.value<1.82
 blizzard.visible=!state.ar&&s<.97
 trunk.visible=u.intro.value>8.1&&s<.09
 ribbon.material.opacity=smooth(unfurl*3)*(1-smooth(s*3))*smooth(flight*5)*(.88+.11*sin(clock*2))
 ribbon.visible=s<.34
 star.position.copy(spiral(flight))
 if(onPalm&&t>11.75){
  star.position.set(0,-2.3+5.24*smooth(unfurl),0)
 }
 star.position.y+=.32*smooth((flight-.965)/.035)+.07*sin(clock*3)*(1-smooth(flight*24))
 star.scale.setScalar((1+3.6*(1-unfurl)**2)*Math.max(0,1-s*1.7)*(.99+.078*sin(clock*3)+.35*Math.exp(-((t-8.13)**2)*7)));star.visible=s<.58
 star.rotation.z=.25*sin(clock*1.68)*(1-flight)
 star.rotation.y=.4*sin(clock*1.25)-rig.rotation.y*.49
 star.rotation.x=.13*sin(clock*.8)
 silver.emissiveIntensity=.87+.33*sin(clock*2.13)
 const ornaments=1-smooth((s-.06)/.62)
 for(const mesh of batches.values())mesh.count=0
 for(let {obj,x,y,z,far,at,sz,slots} of balls){
 obj.visible=ornaments>.02&&u.intro.value>at
 if(!obj.visible)continue
 obj.scale.setScalar(sz*ornaments*smooth((u.intro.value-at)*2.6)*(1+.034*sin(clock*2+x*13)))
 const swing=.026*Math.sin(clock*1.86+z*8)*(1+Math.abs(fit.roll)*2.)
 obj.position.set(x+swing,y+.006*Math.cos(clock*1.86+z*8),z).lerp(far,s*s*(3-2*s))
 if(obj.geometry===bell)obj.rotation.z=swing*4+(state.ar?fit.roll*.54:0)
 if(slots){
 obj.updateMatrix()
 for(const {mesh,offset} of slots)mesh.setMatrixAt(mesh.count++,offset?temps.multiplyMatrices(obj.matrix,offset):obj.matrix)
 }
 }
 for(const mesh of batches.values()){
 mesh.visible=mesh.count>0
 if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
 }
 brass.emissiveIntensity=.8+.63*sin(clock*2.3)
 snowMaterial.opacity=.84+.16*sin(clock*2.8)
 glass.forEach((m,i)=>{m.emissive.copy(m.color);m.emissiveIntensity=.09+.08*sin(clock*2.7+i*1.4)})
 snapshots.forEach(p=>{
 p.position.copy(p.userData.point).lerp(p.userData.far,s)
 p.visible=u.intro.value>9.8&&(p.position.x*(-sin(state.angle))+p.position.z*cos(state.angle)>-.26||s>.4)
 p.scale.setScalar(.59+.34*s)
 })
 if(!highRes||!drawDetail(width,height,worldScale,state.ar||state.cameraPending||s>.005||state.open)){
   highRes=false;camera.layers.enableAll();renderer.render(scene,camera)
 }
 return elapsed>=11.75
}

// Interpolate the distant aurora from a shallow curved sheet. At 4K this
// evaluates the trigonometry at 12k vertices instead of millions of pixels.
const aurora = new T.Mesh(new T.PlaneGeometry(2,2,256,48),new T.ShaderMaterial({
 transparent:true,depthTest:false,depthWrite:false,...glowBlend,uniforms,
 vertexShader:`
 varying vec4 veil;uniform float time,cameraMix,spread;
 void main(){
 float x=uv.x,y=.48+.52*uv.y,t=time*.14;
 gl_Position=vec4(position.x,2.*y-1.,1.,1.);
 float fall=smoothstep(.48,.76,y)*(1.-smoothstep(.91,1.19,y));

 vec3 sky=vec3(0.);
 for(int j=0;j<3;j++){
 float i=float(j),xx=x+i*.114+.042*sin(y*4.+t+i)+.017*cos(t*.8+10.*x);
 float ridge=.772+.095*sin(xx*6.+t+i*.4)+.043*cos(xx*12.-t*.7)+.014*sin(xx*22.+t);
 float h=y-ridge+.06*i;
 float strands=.83+.08*sin(60.*xx+t*2.)+.044*cos(271.*xx+.6*t)+.047*sin(460.*xx-t*3.);
 float f=exp(-abs(h)*9.)*smoothstep(-.07,.022,h)+.21*exp(-abs(h)*3.5);
 vec3 tint=mix(vec3(.04,.83,.67),vec3(.29,.25,.83),.5+.48*cos(xx*8.+t-i*1.2));
 sky+=strands*f*tint*(.44+.47*sin(xx*7.-t*.56+i));
 }
 float mist=mix(.255,.137*(1.-spread),cameraMix);
 veil=vec4(sky,fall*mist);
 }`,
 fragmentShader:`varying vec4 veil;void main(){gl_FragColor=veil;}`
}))
aurora.renderOrder=-10;aurora.frustumCulled=false;scene.add(aurora)

// Isolate the needle geometry, baubles, ribbon and topper from the snow and lake.
for(const group of [tree,star])group.traverse(item=>item.layers.set(1))
scene.traverse(item=>{
 if(item.isLight||item.renderOrder===-50)item.layers.enable(1)
})
let highRes=true
const drawDetail=createDetail(renderer,scene,camera,rig,uniforms.unit)
