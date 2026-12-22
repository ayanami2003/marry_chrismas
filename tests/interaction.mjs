import assert from 'node:assert/strict'
import {gesture,gestureSequence} from '../gestures.js'
import {qualityController} from '../quality.js'

function hand(gap,curled=[],pinch=false){
 const p=Array.from({length:21},()=>({x:0,y:0,z:0}))
 for(let i=0;i<4;i++){
  const head=[5,9,13,17][i],x=i/3-.5
  p[head]={x,y:1,z:0}
  p[head+1]={x,y:1.45,z:0}
  p[head+3]={x:x*gap,y:curled.includes(i)?.83:2,z:0}
 }
 p[4]=pinch?{...p[8]}:{x:-.98,y:.92,z:0}
 return p
}
for(const [name,p] of [['open',hand(2)],['palm',hand(1)],['fist',hand(1,[0,1,2,3])],
 ['victory',hand(1.8,[2,3])],['pinch',hand(1,[],true)],['open',hand(2,[1])]]){
 assert.equal(gesture(p,p,''),name)
 assert.equal(gesture(p,null,''),name)
}
const side=hand(1,[],true)
side[4].z=1
assert.equal(gesture(side,side,''),'palm')
const edge=hand(1.35)
assert.equal(gesture(edge,edge,'open'),'open')
assert.equal(gesture(edge,edge,'palm'),'palm')
const sequence=gestureSequence()
assert.equal(sequence.step('fist',10),undefined)
assert.equal(sequence.step('fist',79),'fist')
assert.equal(sequence.armed,true)
assert.equal(sequence.step('wave',126),undefined)
assert.equal(sequence.step('palm',157),'release')
assert.equal(sequence.armed,false)
assert.equal(sequence.step('palm',314),undefined)
sequence.tap()
sequence.step('open',360)
assert.equal(sequence.step('open',951),undefined)
sequence.reset(true)
sequence.step('open',1000)
assert.equal(sequence.step('open',1800),undefined)
sequence.step('fist',1900)
assert.equal(sequence.step('fist',1975),'fist')
assert.equal(sequence.step('open',2000),'release')
sequence.reset()
sequence.step('open',2500)
assert.equal(sequence.step('open',2580),undefined)
sequence.step('fist',2650)
assert.equal(sequence.step('wave',2666),undefined)
assert.equal(sequence.armed,false)
const q=qualityController()
for(const [fps,n,target] of [[60,121,4096],[20,30,4096],[20,14,3328],[24,105,2160],[60,1150,4096]]){
 for(let i=0;i<n;i++)q.sample(1/fps)
 assert.equal(q.target,target)
}
console.log('Gesture, hysteresis, depth and render-budget checks passed')
