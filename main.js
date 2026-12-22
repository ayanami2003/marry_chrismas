import {focusArm} from './focus.js?v=live8b'
import {fit as palmPose} from './ar.js?v=live8b'
import {resize,tick,aim,skip,replay,state,wish,updatePhotos,closest} from './tree.js?v=live8b'
import {start,stop,detect,resetGesture,manualGesture,tracking,retryModel,mirrored,paintHand,sizeCanvas,demoHand,preview} from './hands.js?v=live8b'
import {music} from './music.js'
const $=s=>document.querySelector(s)
const world=$('#world'),status=$('#status'),camera=$('#camera'),album=$('#gallery'),view=$('#focus')

let resumeLens=null,last=performance.now(),pointer=null,down=null,active=false,waiting=false,run=0,notice,photos=[],zoomed=false
function toast(message){
 clearTimeout(notice);$('#toast').textContent=message;$('#toast').hidden=false
 notice=setTimeout(()=>$('#toast').hidden=true,3450)
}
function mark(){
 if(state.open&&!document.body.classList.contains('galaxy'))state.discTurn=state.discTilt=0
 document.body.classList.toggle('galaxy',state.open)
 for(let b of document.querySelectorAll('[aria-pressed][data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===(state.open?'open':'fist'))
}
function closePhoto(){view.hidden=true;zoomed=false}
function focusPhoto(i,gesture){
 if(i<0)i=0
 $('#focus img').src=photos[i].url;view.hidden=false;zoomed=gesture;view.focus()
 $('#focus span').textContent=gesture?'松开手指或轻点收起':'轻点收起'
}
view.onclick=closePhoto
function change(mode,point){
 const live=!!point
 const scatter=mode==='open'||mode==='victory'||mode==='release'
 const gather=mode==='fist'
 if(live&&mode==='wave'){
  if(zoomed)closePhoto()
  return
 }
 skip()
 if(!live)preview(mode)
 if(mode!=='pinch'&&zoomed)closePhoto()
 if(gather||scatter){
  if(!live&&active)manualGesture()
  if(scatter&&!state.open)wish()
  state.open=scatter;state.kick=scatter?.42:0;mark()
 }else if(mode==='wave'&&!live)state.kick=5.4
 else if(mode==='pinch'){
 if(photos.length)focusPhoto(closest(point?.x??innerWidth/2,point?.y??innerHeight/2),live)
 else wish()
 }
}
for(let el of document.querySelectorAll('[data-mode]'))el.onclick=()=>change(el.dataset.mode)
function lost(){
 state.hand=null
 status.textContent='请在镜头前举起一只手'
 if(zoomed)closePhoto()
}
const modeButton=$('#mode'),help=$('#help'),controls=$('.demoControls')
function syncInfo(){
 const video=$('video')
 const line=state.ar?'3D '+world.width+' × '+world.height:world.dataset.detail?'树 '+world.dataset.detail:''
 $('#resolution').textContent=line+(active?'  ·  镜头 '+video.videoWidth+' × '+video.videoHeight:'')
}
world.addEventListener('qualitychange',syncInfo)
function mode(ar){
 resetGesture();state.ar=ar;state.hand=null;state.open=false;state.kick=0;mark()
 document.body.classList.toggle('ar',ar)
 modeButton.hidden=!active;$('#flip').hidden=!ar;syncInfo()
 if(!ar)focusArm(null)
 modeButton.title=ar?'切换到星空手势':'切换到掌上实景'
 modeButton.setAttribute('aria-label',modeButton.title)
 modeButton.setAttribute('aria-pressed',ar)
 $('#pinchText').textContent=photos.length?'捏合聚焦':'捏合许愿'
}
function button(label,on){
 camera.title=label;camera.setAttribute('aria-label',label)
 camera.setAttribute('aria-pressed',on);$('#camera span').textContent=label
}
function off(switching=false){
 run++;stop(switching);state.cameraPending=waiting=false;active=false;status.hidden=true;button('开启手势',false)
 mode(false)
 if(zoomed)closePhoto()
}
async function enable(automatic=false,facing){
 if(active||waiting){off();return}
 const id=++run;state.cameraPending=waiting=true;button('取消开启',false)
 try{
 await start(facing)
 if(run!==id)return
 active=true;state.cameraPending=waiting=false;status.hidden=false;mode(true);button('关闭摄像头',true);lost()
 }catch(e){
 if(run!==id)return
 off()
 if(!automatic)toast(e.name==='NotAllowedError'?'请允许摄像头权限':e.name==='NotFoundError'?'未检测到摄像头':'无法开启摄像头')
 return false
 }
}
function toggleGalaxy(){
 if(active)manualGesture()
 skip()
 state.open=!state.open
 if(state.open)wish()
 mark()
}
status.onclick=()=>{if(tracking().includes('重试'))retryModel();else toggleGalaxy()}
camera.onclick=()=>enable()
$('#flip').onclick=async()=>{
 const old=mirrored?'user':'environment'
 off(true)
 const changed=await enable(true,mirrored?'environment':'user')
 if(changed===false&&!active&&!waiting)await enable(false,old)
 if(active&&(mirrored?'user':'environment')===old)toast('当前设备没有可切换的镜头')
}
modeButton.onclick=()=>{mode(!state.ar);skip()}
help.onclick=()=>{
 controls.hidden=!controls.hidden;syncInfo()
 help.setAttribute('aria-expanded',!controls.hidden)
}
window.addEventListener('pagehide',()=>{
 // Remember the choice, never turn a manually disabled camera back on.
 resumeLens=active?(mirrored?'user':'environment'):null
 off()
})
window.addEventListener('pageshow',event=>{
 if(event.persisted&&resumeLens&&!active&&!waiting)enable(true,resumeLens)
 resumeLens=null
})
document.addEventListener('visibilitychange',async()=>{
 if(document.hidden)return
 last=performance.now()
 if(!active)return
 const feed=$('video'),id=run
 try{
  if(!feed.srcObject?.active)throw Error('camera interrupted')
  if(feed.paused)await feed.play()
 }catch{
  if(id!==run)return
  const old=mirrored?'user':'environment',ar=state.ar
  off()
  if(await enable(true,old)===false)toast('点击相机重新开启')
  else if(active&&!ar)mode(false)
 }
})
window.addEventListener('online',()=>{
 if(active&&tracking().includes('重试'))retryModel()
})
$('#replay').onclick=()=>{preview('');state.elevation=0;replay();mark()}
world.onpointerdown=e=>{
 if(down)return
 if(!controls.hidden){help.click();if(!state.open)return}
 world.setPointerCapture(e.pointerId);state.drag=true;state.kick=0
 down={id:e.pointerId,x:e.clientX,y:e.clientY,prior:e.clientX,tilt:state.open?state.discTilt:state.elevation||0,moved:false}
}
world.onpointermove=e=>{
 pointer={x:e.clientX,y:e.clientY}
 if(down&&down.id===e.pointerId){
 if(Math.hypot(pointer.x-down.x,pointer.y-down.y)>(e.pointerType==='touch'?12:6))down.moved=true
 if(down.moved){
  skip()
  const yaw=(pointer.x-down.prior)*7/innerWidth
  const tilt=Math.min(.44,Math.max(-.36,down.tilt+(pointer.y-down.y)*1.4/innerHeight))
  if(state.open){state.discTurn+=yaw*.41;state.discTilt=tilt}
  else{state.angle+=yaw;state.elevation=tilt}
 }
 down.prior=pointer.x
 }
}
world.onpointerup=e=>{
 if(!down||down.id!==e.pointerId)return
 if(!down.moved){
 let photo=closest(e.clientX,e.clientY,Math.min(innerWidth*.09,innerHeight*.052))
 if(photo>=0)focusPhoto(photo,false)
 else if(!ready)skip()
 else toggleGalaxy()
 }
 down=null;state.drag=false;if(e.pointerType!=='mouse')pointer=null
}
world.onpointercancel=()=>{down=pointer=null;state.drag=false}
world.onpointerleave=()=>pointer=null
$('#album').onclick=()=>album.showModal()
$('#close').onclick=()=>album.close()
$('#pick').onclick=()=>$('#files').click()
function refresh(){
 const list=$('#photos');list.replaceChildren()
 photos.forEach(({url},i)=>{
 const button=document.createElement('button'),img=new Image()
 img.src=url;img.alt='移除照片 '+(i+1);button.title=img.alt
 button.append(img);button.onclick=()=>{photos.splice(i,1);refresh()}
 list.append(button)
 })
 $('#pinchText').textContent=photos.length?'捏合聚焦':'捏合许愿'
 $('#pick').disabled=photos.length>=12
 $('#pick').textContent=photos.length>=12?'相册已满，点击照片移除':'＋ 添加照片'
 updatePhotos(photos.map(p=>p.thumbnail))
}
$('#files').onchange=async e=>{
 let failed=0
 for(const file of e.target.files){
 if(photos.length>=12)break
 const img=new Image(),url=URL.createObjectURL(file)
 try{
 img.src=url;await img.decode()
 const size=Math.min(1,1800/Math.max(img.width,img.height)),full=document.createElement('canvas')
 full.width=img.width*size;full.height=img.height*size;full.getContext('2d').drawImage(img,0,0,full.width,full.height)
 const thumbnail=document.createElement('canvas'),c=thumbnail.getContext('2d')
 thumbnail.width=thumbnail.height=384;c.fillStyle='#fff1cd';c.fillRect(0,0,384,384)
 const s=Math.min(img.width,img.height);c.drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,12,12,360,338)
 photos.push({thumbnail,url:full.toDataURL('image/jpeg',.91)})
 }catch{failed++}finally{URL.revokeObjectURL(url)}
 }
 e.target.value='';refresh();album.close()
 if(photos.length){skip();state.angle=0;state.kick=0}
 if(failed)toast('部分照片无法读取，请尝试 JPG 或 PNG')
}
$('#music').onclick=async e=>{
 const b=e.currentTarget,on=b.getAttribute('aria-pressed')!=='true'
 try{await music(on);b.setAttribute('aria-pressed',on);b.title=on?'暂停音乐':'播放音乐';b.setAttribute('aria-label',b.title)}
 catch{toast('此浏览器暂不支持音频播放')}
}
$('#full').onclick=async()=>{
 try{
 if(document.fullscreenElement)await document.exitFullscreen()
 else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
 else if(document.documentElement.webkitRequestFullscreen)document.webkitFullscreenElement?document.webkitExitFullscreen():document.documentElement.webkitRequestFullscreen()
 else document.body.classList.toggle('cinema')
 }catch{document.body.classList.toggle('cinema')}
}
document.addEventListener('fullscreenchange',()=>{
 const full=!!document.fullscreenElement;document.body.classList.toggle('cinema',full)
 $('#full').title=full?'退出全屏':'全屏';$('#full').setAttribute('aria-label',$('#full').title)
 $('#full path').setAttribute('d',full?'M3 9h6V3M15 3v6h6M3 15h6v6M15 21v-6h6':'M3 9V4h5M16 4h5v5M3 15v5h5M16 20h5v-5')
})
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  closePhoto();document.body.classList.remove('cinema')
  controls.hidden=true;help.setAttribute('aria-expanded','false')
 }
 if(!view.hidden&&['Enter',' '].includes(e.key)){e.preventDefault();closePhoto();return}
 if(album.open||!view.hidden)return
 if(e.key.toLowerCase()==='h')document.body.classList.toggle('cinema')
 if(e.code==='Space'&&e.target===document.body){e.preventDefault();toggleGalaxy()}
})
function fit(){resize();sizeCanvas()}
let pending
window.addEventListener('resize',()=>{clearTimeout(pending);pending=setTimeout(fit,110)})
let ready=false,contextLost=false
world.addEventListener('webglcontextlost',event=>{
 event.preventDefault()
 contextLost=true
})
world.addEventListener('webglcontextrestored',()=>{
 contextLost=false;last=performance.now()
 fit()
})
function frame(t){
 if(document.hidden||contextLost){last=t;requestAnimationFrame(frame);return}
 const dt=Math.max(0,Math.min(.15,(t-last)/1000));last=t
 let hand=null
 if(active&&!album.open){
 try{hand=detect(t,change,delta=>{if(view.hidden&&!state.open)state.angle+=delta*(state.ar?.72:1)},lost)}
 catch(e){console.error(e);off();toast('摄像头连接已中断，请重新开启')}
 }
 if(active){
  const pose=tracking()
  const msg=state.open?'轻点屏幕 · 聚回掌心':!hand?pose:pose==='已蓄光'?'松开手掌 · 绽放星河':pose==='捏合'?(photos.length?'捏合 · 聚焦':'捏合 · 许愿')
   :'握拳蓄光 · 松手绽放'
  if(status.textContent!==msg)status.textContent=msg
  status.classList.toggle('locked',!!hand)
 }
 if(hand&&state.ar){
  const centerX=(hand[0].x+hand[9].x)*.5,centerY=(hand[0].y+hand[9].y)*.5
  if(!Number.isFinite(centerX+centerY)||centerX<0||centerX>innerWidth||centerY<innerHeight*.095||centerY>innerHeight)hand=null
  else if(!palmPose.seen)skip()
 }
 state.hand=hand;state.mirror=mirrored
 if(hand&&!album.open&&!state.drag)state.elevation=(state.elevation||0)*Math.exp(-dt*4)
 const showTracked=hand&&state.ar
 hand=hand||demoHand(t,innerWidth,innerHeight)
 const cursor=hand?.[8]||pointer
 if(cursor&&!showTracked&&!state.open)aim(cursor.x,cursor.y)
 ready=tick(dt)
 if(state.ar){
  try{focusArm(state.spread>.8?null:state.hand,palmPose,mirrored)}
  catch(e){console.warn(e);focusArm(null)}
 }
 const quiet=state.open&&state.spread>.42
 paintHand(quiet?null:hand,quiet||hand?null:pointer,t,dt,showTracked,state.spread)
 requestAnimationFrame(frame)
}
skip();fit();last=performance.now();requestAnimationFrame(frame)

enable(true)

// Keep installation off the initial interaction path.
if('serviceWorker' in navigator){
 const install=()=>navigator.serviceWorker.register('./offline.js',{updateViaCache:'none'}).catch(()=>{})
 window.addEventListener('load',()=>setTimeout(install,1800),{once:true})
}
