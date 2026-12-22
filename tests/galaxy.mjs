import assert from 'node:assert/strict'
import * as T from '../lib/three.mjs'
import {mountGalaxy} from '../galaxy.js'

const camera=new T.PerspectiveCamera(35,1,.1,90)
camera.position.z=5/Math.tan(T.MathUtils.degToRad(17.5))
const scene=new T.Scene(),disc=new T.Matrix4()
const uniforms={disc:{value:disc},spread:{value:1},time:{value:0}}
const update=mountGalaxy(scene,camera,uniforms)
const point=new T.Vector3()

// Measure the projected outer orbit on the first frame after each resize.
// A full orbit should reach both sides without clipping the bright arms.
for(const [width,height] of [[393,852],[852,393],[1024,768],[768,1024],[720,720],[360,800],[1280,720],[2560,1080]]){
 camera.aspect=width/height
 camera.updateProjectionMatrix()
 for(const turn of [0,.7,2.1]){
  update(width,height,1/60,turn,0)
  assert.equal(disc.elements[12],0)
  assert.equal(disc.elements[13],0)
  let left=0,right=0,top=0,bottom=0
  for(let i=0;i<360;i++){
   const a=i*Math.PI/180
   point.set(5.9*Math.cos(a),0,5.9*Math.sin(a)).applyMatrix4(disc).applyMatrix4(camera.projectionMatrix)
   left=Math.min(left,point.x);right=Math.max(right,point.x)
   bottom=Math.min(bottom,point.y);top=Math.max(top,point.y)
  }
  assert.ok(-left>.96&&right>.96&&-left<1.04&&right<1.04)
  assert.ok(top<.92&&bottom>-.92)
  assert.ok((top-bottom)/2>.59*Math.min(1,camera.aspect))
 }
}
console.log('Centered, width-fitted galaxy across eight viewports and three rotations')
