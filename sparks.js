import * as T from './lib/three.mjs'
import {random} from './sky.js'
import {glowBlend} from './light.js'

// Golden motes rise from the palm. Each particle has a 3D orbit, so it can
// pass behind the needles and then appear in front of the lower branches.
export function embers(rig,uniforms){
 const rand=random(9931)
 const geo=new T.BufferGeometry()
 const params=[]
 for(let i=0;i<990;i++)params.push(rand(),rand(),rand())
 geo.setAttribute('position',new T.Float32BufferAttribute(params,3))
 const effect=new T.Points(geo,new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,...glowBlend,
  vertexShader:`uniform float time,unit,burst,spread;
   varying float power,focus;
   void main(){
    float id=position.y,age=fract(position.x+time*(.09+.07*position.z));
    float phi=age*6.68+id*.53+time*.66+floor(id*2.)*3.14;
    float kick=exp(-burst*1.68);
    float r=(2.4+1.14*sin(age*3.14)-age*age*1.6)+.6*(id-.5)*age+kick*2.;
    vec3 p=vec3(cos(phi)*r,-2.6+age*5.5+.34*sin(3.*phi+time)*age+position.z*.25,sin(phi)*r);
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    focus=abs(p.z)*.3;
    float size=(.024+.1*pow(position.z,9.))*(1.+focus*.7);
    gl_PointSize=max(1.,size*unit*15.86/-v.z);
    power=sin(age*3.14159)*(.77+.33*sin(time*3.+id*190.))*(.95+kick)*(1.-spread);
   }`,
  fragmentShader:`varying float power,focus;void main(){
    float d=length(gl_PointCoord*2.-1.);
    if(d>1.)discard;
    float c=exp(-d*d*(18.-10.*focus)),a=.85*c+.32*pow(1.-d,2.);
    gl_FragColor=vec4(mix(vec3(1.,.46,.12),vec3(1.,.88,.52),c),power*a);
   }`
 }))
 effect.frustumCulled=false;effect.renderOrder=4;rig.add(effect)
 return effect
}
