import {createDetector,prepare,progress} from './detector.js?v=live7'
const video=document.querySelector('video')
const analysis=document.createElement('canvas'),ctx2=analysis.getContext('2d',{alpha:false})
const apple=/Apple/.test(navigator.vendor)||/iPhone|iPad|iPod/.test(navigator.userAgent)
let frameCallback,videoFrame=0
let inFlight=0,frameCount=0,job=0,attempt=0
export function tracking(){
 if(fail)return '模型未就绪 · 点此重试'
 if(!ready){
  const pct=progress()
  return pct===100?'正在启动手势':pct?'加载手势 '+pct+'%':'正在加载手势'
 }
 if(!frameCount)return '正在读取镜头'
 if(!hand)return '等待手掌'
 return ({open:'张掌',palm:'并指',pinch:'捏合',wave:'转动',fist:'握拳',victory:'比 V'})[stable]||'跟随中'
}
let stream,session=0,worker,local,ready=false,pendingFrame=false,result,fail,initializing
let hand,target,integrated=0,lostAt=0,stable='',pending='',since=0,lastTime=0,lastFrame=-1,previousX
async function fallback(token,standard=false){
 if(token!==session)return
 const request=++job
 worker?.terminate();worker=null;pendingFrame=false;ready=false;result=null;clearTimeout(initializing)
 local?.close();local=null;fail=null
 try{
 const packed=standard?null:await prepare()
 if(token!==session||request!==job)return
 const detector=await createDetector(packed)
 if(token===session&&request===job){local=detector;ready=true}else detector.close()
 }catch(e){if(token===session&&request===job){fail=e;console.error(e)}}
}
async function setup(token){
 try{
 if(!window.Worker||!window.OffscreenCanvas||(!apple&&!window.createImageBitmap))throw Error('fallback')
 const packed=await prepare()
 if(token!==session)return
 const w=worker=new Worker(new URL('./tracker.js?v=live7',import.meta.url))
 function retry(e){
  if(w!==worker)return
  clearTimeout(initializing);console.warn('Local tracking fallback',e.message||e);fallback(token)
 }
 w.onerror=e=>{e.preventDefault();retry(e)}
 w.onmessageerror=retry
 w.onmessage=({data})=>{
  if(w!==worker)return
  if(data.error)return retry(data.error)
  if(data.ready){clearTimeout(initializing);ready=true;return}
  result=data;pendingFrame=false;frameCount++
 }
 initializing=setTimeout(()=>retry('timeout'),packed?3800:45000)
 w.postMessage({packed})
 }catch{fallback(token)}
}
export let mirrored=true
export const mobile=/iPhone|iPod|iPad|Android/.test(navigator.userAgent)||(navigator.maxTouchPoints>0&&(apple||matchMedia('(pointer:coarse)').matches))
export async function start(facing=mobile?'environment':'user'){
 if(!navigator.mediaDevices?.getUserMedia)throw Error('unsupported')
 const token=++session;attempt=frameCount=inFlight=0
 setup(token)
 const capture=await navigator.mediaDevices.getUserMedia({video:{
  facingMode:{ideal:facing},width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:60}
 },audio:false})
 if(token!==session){capture.getTracks().forEach(t=>t.stop());return}
 const track=capture.getVideoTracks()[0]
 const actual=track.getSettings().facingMode
 mirrored=actual?actual==='user':facing==='user'
 video.style.transform=mirrored?'scaleX(-1)':'none'
 stream=capture;video.hidden=false;video.style.opacity=1;video.muted=true;video.playsInline=true;video.autoplay=true;video.srcObject=stream
 await video.play()
 if(token!==session)return
 video.style.opacity=""
 if(video.requestVideoFrameCallback){
  function presented(){
   if(token!==session)return
   videoFrame++
   frameCallback=video.requestVideoFrameCallback(presented)
  }
  presented()
 }
}
export function stop(){
 session++;job++;clearTimeout(initializing)
 if(frameCallback!=null)video.cancelVideoFrameCallback?.(frameCallback)
 frameCallback=null;videoFrame=0
 stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;video.hidden=true;video.style.opacity="";stream=null
 worker?.terminate();worker=null;local?.close();local=null
 pendingFrame=ready=false;result=hand=target=fail=null;stable=pending='';previousX=undefined;integrated=0;lastFrame=-1
}
export function retryModel(){
 if(!stream)return
 frameCount=attempt=0;fallback(session)
}
function send(t){
 if(pendingFrame&&t-inFlight>1900){fallback(session);return}
 if(!ready||pendingFrame||t-lastTime<(worker?24:32)||video.readyState<2||video.videoWidth===0)return
 // Skip repeated frames while retaining a clock fallback on sleeping Safari streams.
 if(frameCallback!=null&&lastFrame===videoFrame&&t-lastTime<95)return
 lastFrame=videoFrame;lastTime=t
 // Match the visible cover crop, including landscape streams in portrait WebKit.
 const vw=video.videoWidth,vh=video.videoHeight
 const zoom=Math.max(innerWidth/vw,innerHeight/vh)
 const sw=innerWidth/zoom,sh=innerHeight/zoom
 const factor=Math.min(1,640/Math.max(sw,sh))
 const w=Math.max(1,Math.round(sw*factor)),h=Math.max(1,Math.round(sh*factor))
 if(analysis.width!==w||analysis.height!==h){analysis.width=w;analysis.height=h}
 ctx2.drawImage(video,(vw-sw)*.5,(vh-sh)*.5,sw,sh,0,0,w,h)
 if(local){
  try{
   const source=apple?ctx2.getImageData(0,0,w,h):analysis
   const data=local.detectForVideo(source,Math.round(t))
   result={points:data.landmarks[0],world:data.worldLandmarks?.[0],t};frameCount++
  }catch(error){
   if(attempt++<1)fallback(session,true)
   else{ready=false;fail=error;console.error(error)}
  }
  return
 }
 pendingFrame=true;inFlight=t
 const dest=worker,token=session
 // ImageBitmap(video) may be blank on iOS. Transfer the visible pixels to the
 // worker and keep the same ImageData path if worker WebGL is unavailable.
 if(apple){
  try{
   const pixels=ctx2.getImageData(0,0,w,h).data
   dest.postMessage({pixels,w,h,t},[pixels.buffer])
  }catch{fallback(token)}
  return
 }
 createImageBitmap(analysis).then(frame=>{
  if(dest!==worker){frame.close();return}
  dest.postMessage({frame,t},[frame])
 }).catch(()=>fallback(token))
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
// Measure spread relative to palm size, so moving toward the lens does
// not by itself switch gestures. Use metric landmarks for an edge-on palm.
function gesture(p,world){
 const screen=(i,j)=>dist(p[i],p[j])
 const metric=(i,j)=>Math.hypot(world[i].x-world[j].x,world[i].y-world[j].y,world[i].z-world[j].z)
 const d=world?metric:screen
 const width=Math.max(d(5,17),.58*d(0,9),1e-6)
 const fingers=[8,12,16,20].map(i=>d(0,i)>1.15*d(0,i-2))
 const n=fingers.filter(Boolean).length
 if(n<=1&&[8,12,16,20].every(i=>d(i,0)<1.34*d(i-3,0)))return 'fist'
 if(screen(4,8)<Math.max(screen(5,17),screen(0,9)*.59)*(stable==='pinch'?.46:.31))return 'pinch'
 if(n===2&&fingers[0]&&fingers[1]&&d(8,12)>.43*width)return 'victory'
 if(n>=3){
  const gap=d(8,20)/width
  if(n===4&&gap>(stable==='open'?1.23:1.47))return 'open'
  if(gap<1.30||n===4)return 'palm'
 }
 return 'wave'
}
export function resetGesture(){stable=pending='';since=0}
export function detect(t,change,pan,missing){
 if(!stream?.active)throw Error('camera ended')
 send(t)
 if(result){
  const {points,world,t:timestamp}=result;result=null
  if(points){
   lostAt=t
   const w=innerWidth,h=innerHeight,ratio=w/h
   const sx=w,sy=h
   const center=(points[9].x+points[0].x)*.5
   const value=gesture(points.map(p=>({x:p.x*ratio,y:p.y})),world)
   if(previousX!==undefined){
    const delta=(previousX-center)*(mirrored?1:-1)
    if(Math.abs(delta)>.003&&Math.abs(delta)<.18&&value!=='pinch')pan(delta*3.3)
   }
   previousX=center
   const next=points.map(({x,y,z},i)=>({
    x:w*.5+(mirrored?.5-x:x-.5)*sx,y:h*.5+(y-.5)*sy,z:-z*sx,
    X:(mirrored?-1:1)*(world?.[i]?.x??x*.35),Y:-(world?.[i]?.y??y*.35/ratio),Z:-(world?.[i]?.z??z*.35)
   }))
   // Compensate the short frame transfer and inference delay for the palm as a whole.
   if(target&&timestamp>target.time&&timestamp-target.time<110){
    const delta=timestamp-target.time
    for(let axis of ['x','y']){
     let movement=0
     for(let i of [0,5,9,13,17])movement+=(next[i][axis]-target[i][axis])/5
     const speed=Math.abs(movement)/delta
     // Extrapolate only the shared palm motion. Cap jumps on reacquisition.
     const lead=Math.min(.82,(t-timestamp+12)/delta)
     next[axis]=speed>.08&&speed<2.35?Math.max(-20,Math.min(20,movement*lead)):0
    }
   }
   next.time=timestamp;target=next
   if(value!==pending){pending=value;since=timestamp}
   // Give the first palm time to settle under the tree before it opens.
   const hold=!stable&&value==='open'?540:value==='victory'?145:90
   if(value!==stable&&timestamp-since>=hold){stable=value;change(value,target[8])}
  }
 }
 if(target&&t-lostAt>360){target=hand=null;previousX=undefined;stable=pending='';missing()}
 if(!target)return null
 if(!hand)hand=target.map(v=>({...v}))
 const step=Math.max(.002,Math.min(.064,(t-integrated)/1000))
 integrated=t
 const orient=1-Math.exp(-step*34)
 const k=Math.max(0,1-(t-lostAt)/69)
 const pixelSpan=Math.max(25,dist(target[5],target[17]))
 for(let i=0;i<hand.length;i++){
  const p=hand[i],q=target[i]
  const speed=19+Math.min(155,dist(p,q)*580/pixelSpan)
  const alpha=1-Math.exp(-step*speed)
  p.x+=(q.x+(target.x||0)*k-p.x)*alpha;p.y+=(q.y+(target.y||0)*k-p.y)*alpha;p.z+=(q.z-p.z)*orient
  for(const key of ['X','Y','Z'])p[key]+=(q[key]-p[key])*orient
 }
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
 arr.unshift({x:point.x,y:point.y})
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
// Two reusable optical flares keep the live overlay small and avoid
// blurring every fingertip on the full-size transparent canvas.
function flare(rgb){
 const tile=document.createElement('canvas');tile.width=tile.height=96
 const brush=tile.getContext('2d')
 const glow=brush.createRadialGradient(48,48,0,48,48,48)
 for(const [pos,alpha] of [[0,1],[.1,.87],[.28,.27],[.65,.08],[1,0]])glow.addColorStop(pos,'rgba('+rgb+','+alpha+')')
 brush.fillStyle=glow;brush.fillRect(0,0,96,96)
 brush.fillStyle='#fff8e6';brush.beginPath()
 for(let j=0;j<8;j++){
  const a=j*Math.PI*.25,r=j%2?3:22
  brush.lineTo(48+r*Math.cos(a),48+r*Math.sin(a))
 }
 brush.fill()
 return tile
}
const cool=flare('113,218,255'),warm=flare('255,190,66')
export function paintHand(p,mouse,t,dt,real,spread=0){
 if(!p&&!mouse&&!dirty)return
 ctx.clearRect(0,0,innerWidth,innerHeight)
 ctx.save();ctx.lineJoin=ctx.lineCap='round'
 ctx.shadowColor='#1aefff';ctx.shadowBlur=10
 trail(0,mouse,dt)
 for(let j=1;j<6;j++)trail(j,real&&(j!==2||stable==='fist')?null:p?.[4*j],dt)
 if(p&&real){
  ctx.shadowBlur=0
  const base=Math.max(12,Math.min(23,dist(p[5],p[17])*.17))
  const tile=spread>.42?cool:warm
  const fingers=stable==='fist'?[]:stable==='victory'?[8,12]:[4,8,12,16,20]
  for(const i of fingers){
   const {x,y}=p[i]
   const size=base*(i===8?1.25:.88)*(.94+.15*Math.sin(t*.005+i))
   ctx.drawImage(tile,x-size,y-size,2*size,2*size)
   if(i===8||stable==='pinch'&&i===4){
    ctx.strokeStyle=spread>.42?'#bffcffb3':'#ffe6a79e';ctx.lineWidth=1
    ctx.beginPath();ctx.arc(x,y,size*.41,0,Math.PI*2);ctx.stroke()
   }
  }
  if(stable==='pinch'){
   const x=(p[4].x+p[8].x)*.5,y=(p[4].y+p[8].y)*.5
   const u=((t-since)%720)/720
   ctx.globalAlpha=1-u;ctx.strokeStyle='#ffedbe'
   ctx.beginPath();ctx.arc(x,y,base*(.5+u*1.9),0,Math.PI*2);ctx.stroke()
   ctx.globalAlpha=1
  }
 }
 if(p&&!real){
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
