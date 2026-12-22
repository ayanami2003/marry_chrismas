import * as T from './lib/three.mjs'

// The tree has its own high-resolution render target. The camera and backdrop
// remain at their native sizes. Scale the target's frustum, not the video.
export function createDetail(renderer,scene,camera,rig,unit){
 const gpu=renderer.getContext()
 const max=Math.min(gpu.getParameter(gpu.MAX_RENDERBUFFER_SIZE),renderer.capabilities.maxTextureSize)
 const height=Math.min(max,matchMedia("(pointer:coarse)").matches?4096:5120),width=Math.floor(height*.85)
 renderer.domElement.dataset.detail=width+' × '+height
 const target=new T.WebGLRenderTarget(width,height,{depthBuffer:true,stencilBuffer:false})
 const overlay=new T.Scene()
 const rect=new T.Vector4()
 const shader=new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,premultipliedAlpha:true,
  uniforms:{layer:{value:target.texture},rect:{value:rect}},
  vertexShader:`uniform vec4 rect;varying vec2 v;
   void main(){v=uv;gl_Position=vec4(rect.xy+position.xy*rect.zw,0.,1.);}`,
  fragmentShader:`uniform sampler2D layer;varying vec2 v;
   void main(){
    vec2 diff=fwidth(v);
    vec4 c=vec4(0.);
    for(int i=0;i<4;i++)for(int j=0;j<4;j++){
     vec2 offset=(vec2(float(i),float(j))-1.5)*.25;
     c+=texture2D(layer,v+diff*offset);
    }
    float fade=smoothstep(0.,.052,min(v.x,1.-v.x))*smoothstep(0.,.045,min(v.y,1.-v.y));
    gl_FragColor=c*(fade/16.);
   }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),shader)
 quad.frustumCulled=false;overlay.add(quad)
 const center=new T.Vector3(),view=camera.clone()
 let initialized=false
 return function draw(w,h,scale,full){
  const base=unit.value
  if(full){
   camera.layers.enableAll()
   renderer.render(scene,camera)
   camera.layers.set(0)
   return true
  }
  if(!initialized){
   renderer.setRenderTarget(target)
   initialized=gpu.checkFramebufferStatus(gpu.FRAMEBUFFER)===gpu.FRAMEBUFFER_COMPLETE
   renderer.setRenderTarget(null)
   if(!initialized){target.dispose();delete renderer.domElement.dataset.detail;return false}
  }
  rig.updateMatrixWorld();camera.updateMatrixWorld()
  center.set(0,.29,0).applyMatrix4(rig.matrixWorld).project(camera)
  const pixels=scale*h*.1
  const hh=pixels*7.45,ww=hh*width/height
  const x=(center.x+1)*w/2-ww/2,y=(1-center.y)*h/2-hh/2
  view.copy(camera)
  view.setViewOffset(w,h,x,y,ww,hh)
  view.layers.set(1)
  unit.value=height/7.45*rig.scale.x/scale
  renderer.setRenderTarget(target)
  renderer.render(scene,view)
  renderer.setRenderTarget(null)
  unit.value=base
  renderer.render(scene,camera)
  rect.set(center.x,center.y,ww/w,hh/h)
  renderer.autoClear=false
  renderer.render(overlay,camera)
  renderer.autoClear=true
  return true
 }
}
