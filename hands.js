const video=document.querySelector('video')
let model,stream,session=0,loaded,lastTime=0,lastFrame=-1,hand,lostAt=0,stable='',pending='',since=0,previousX,glide=0
async function init(){
 const {FilesetResolver,HandLandmarker}=await import('./lib/vision_bundle.mjs')
 const wasm=await FilesetResolver.forVisionTasks(new URL('./lib/wasm',location.href).href)
 return HandLandmarker.createFromOptions(wasm,{baseOptions:{modelAssetPath:new URL('./lib/hands.task',location.href).href},runningMode:'VIDEO',numHands:1,minHandPresenceConfidence:.55,minTrackingConfidence:.5})
}
export async function start(){
 if(!navigator.mediaDevices?.getUserMedia)throw Error("unsupported")
 const token=++session
 const capture=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false})
 if(token!==session){capture.getTracks().forEach(t=>t.stop());return}
 stream=capture;video.srcObject=stream
 await video.play()
 loaded??=init().catch(e=>{loaded=null;throw e})
 const detector=await loaded
 if(token===session)model=detector
}
export function stop(){
 session++;stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;stream=null;model=null
 hand=null;stable='';previousX=undefined;pending='';glide=0;lastFrame=-1
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function gesture(p){
 const d=dist(p[5],p[17]),wrist=p[0]
 let extended=[8,12,16,20].filter(i=>dist(wrist,p[i])>1.18*dist(wrist,p[i-2])).length
 if(extended<=1&&[8,12,16,20].every(i=>dist(p[i],wrist)<1.33*dist(p[i-3],wrist)))return 'fist'
 if(dist(p[4],p[8])<d*(stable==='pinch'?.46:.32))return 'pinch'
 if(extended>=4)return 'open'
 return 'wave'
}
export function detect(t,change,pan,missing){
 if(!model)return hand
 if(!stream.active)throw Error('camera ended')
 if(t-lastTime<42||video.readyState<2||video.currentTime===lastFrame)return hand
 lastTime=t;lastFrame=video.currentTime
 const points=model.detectForVideo(video,t).landmarks[0]
 if(!points){
 if(hand&&t-lostAt>250){hand=null;previousX=undefined;stable=pending='';glide=0;missing()}
 return hand
 }
 lostAt=t
 const w=innerWidth,h=innerHeight,ratio=video.videoWidth/video.videoHeight
 const coords=points.map(p=>({x:(1-p.x)*ratio,y:p.y}))
 const value=gesture(coords)
 const sx=Math.min(w*1.18,h*ratio*1.3),sy=sx/ratio
 const center=(points[9].x+points[0].x)*.5
 if(previousX!==undefined){
 let delta=previousX-center
 if(Math.abs(delta)>.004&&Math.abs(delta)<.16&&value!=='pinch'){
 glide=glide*.5+delta*4.6;pan(glide)
 }else glide=0
 }
 previousX=center
 hand=points.map(({x,y},i)=>{
 const px=w*.5+(.5-x)*sx,py=h*.5+(y-.5)*sy
 return hand?{x:hand[i].x*.32+px*.68,y:hand[i].y*.32+py*.68}:{x:px,y:py}
 })
 if(value!==pending){pending=value;since=t}
 if(value!==stable&&t-since>85){stable=value;change(value,hand[8])}
 return hand
}
// Local hand coordinates for the four interactive previews
const poses={
 open:[[0,78],[-30,49],[-51,23],[-76,0],[-92,-22],[-30,-8],[-42,-53],[-48,-83],[-53,-107],[-3,-14],[-6,-66],[-8,-99],[-10,-126],[24,-9],[30,-56],[34,-87],[39,-111],[45,4],[60,-31],[71,-53],[81,-74]],
 fist:[[0,76],[-32,50],[-60,18],[-40,-6],[-6,-8],[-38,-26],[-44,-57],[-40,-24],[-32,1],[-8,-32],[-11,-65],[-8,-26],[-7,2],[19,-29],[23,-61],[21,-21],[18,7],[40,-15],[50,-44],[49,-11],[34,17]],
 pinch:[[0,78],[-31,50],[-58,19],[-70,-13],[-62,-43],[-31,-8],[-35,-62],[-54,-65],[-62,-43],[-2,-14],[0,-62],[7,-91],[12,-116],[24,-9],[32,-49],[41,-80],[49,-105],[45,4],[60,-31],[71,-53],[81,-74]]
}
const paths=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]]
let demo='',begin=0,trails=[]
export function preview(mode){demo=mode;begin=performance.now();trails=[]}
export function demoHand(t,w,h){
 let age=(t-begin)/1000
 if(!demo||age>2.75)return null
 let move=demo==='wave'?Math.sin(age*5)*.095:0
 let ratio=Math.min(h/690,w/720,1.55),p=poses[demo]||poses.open
 let u=Math.min(1,Math.max(0,age*2.7));u=u*u*(3-2*u)
 const src=demo==='open'?poses.fist:poses.open
 return p.map(([x,y],i)=>({x:w*((w/h>.98?.76:.76)+move)+(x*u+src[i][0]*(1-u))*ratio,y:h*(w/h>.98?.49:.37)+(y*u+src[i][1]*(1-u))*ratio}))
}
const canvas=document.querySelector('#magic'),ctx=canvas.getContext('2d')
let pixel=1,particles=[],dirty=false
export function sizeCanvas(){
 pixel=Math.min(2,devicePixelRatio);canvas.width=innerWidth*pixel;canvas.height=innerHeight*pixel;ctx.setTransform(pixel,0,0,pixel,0,0)
}
function dot(x,y,size,color){ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
function trail(i,point,dt){
 let arr=trails[i]??=[]
 if(point){
 arr.unshift(point)
 if(!i||Math.random()<.65)particles.push({x:point.x,y:point.y,vx:Math.random()*42-21,vy:Math.random()*68-46,age:0})
 }
 if(arr.length>16||!point)arr.pop()
 for(let j=1;j<arr.length;j++){
 const a=arr[j-1],b=arr[j];if(dist(a,b)>innerWidth*.17)continue
 ctx.globalAlpha=(1-j/arr.length)*.88;ctx.strokeStyle=i%2?'#ffcf68':'#79fff6';ctx.lineWidth=4*(1-j/arr.length)+.4
 ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()
 }
 ctx.globalAlpha=1
}
export function paintHand(p,mouse,t,dt){
 if(!p&&!mouse&&!dirty)return
 ctx.clearRect(0,0,innerWidth,innerHeight)
 ctx.save();ctx.lineJoin=ctx.lineCap='round'
 ctx.shadowColor='#1aefff';ctx.shadowBlur=10
 trail(0,mouse,dt)
 for(let j=1;j<6;j++)trail(j,p?.[4*j],dt)
 if(p){
 const radius=Math.max(2,Math.min(4,dist(p[0],p[9])*.035))
 ctx.strokeStyle='#7dfffa';ctx.lineWidth=radius*.62
 ctx.beginPath()
 for(let path of paths){path.forEach((idx,j)=>{let {x,y}=p[idx];if(!j)ctx.moveTo(x,y);else ctx.lineTo(x,y)})}
 ctx.stroke();ctx.stroke()
 ctx.beginPath();for(let i of [0,1,5,9,13,17])ctx.lineTo(p[i].x,p[i].y)
 ctx.fillStyle='#4ad7ef24';ctx.fill()
 p.forEach(({x,y},i)=>{
 const tip=i&&i%4===0
 ctx.shadowColor=tip?'#ff9400':'#31eaff'
 if(tip){
 ctx.beginPath();ctx.arc(x,y,radius*2.5+Math.sin(t*.006+i),0,Math.PI*2);ctx.strokeStyle='#ffd16a';ctx.lineWidth=1.4;ctx.stroke()
 }
 dot(x,y,radius*(tip?1.55:1),tip?'#ffe18a':'#d2ffff')
 })
 }
 particles=particles.filter(v=>v.age<.6)
 ctx.shadowBlur=5;ctx.shadowColor='#ffb739'
 for(let v of particles){
 v.age+=dt;v.x+=v.vx*dt;v.y+=v.vy*dt;ctx.globalAlpha=Math.max(0,1-v.age/.6)
 dot(v.x,v.y,1.6,'#ffe2a2')
 }
 ctx.restore()
 dirty=!!p||!!mouse||particles.length>0||trails.some(a=>a.length)
}
