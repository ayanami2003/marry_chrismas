import {resize,tick,aim,skip,replay,state,wish,updatePhotos,closest} from './tree.js'
import {start,stop,detect,paintHand,sizeCanvas,demoHand,preview} from './hands.js'
import {music} from './music.js'
const $=s=>document.querySelector(s)
const world=$('#world'),hint=$('#hint'),status=$('#status'),camera=$('#camera'),album=$('#gallery'),view=$('#focus')
const initial=hint.innerHTML
let last=performance.now(),pointer=null,down=null,active=false,waiting=false,run=0,notice,photos=[],zoomed=false
function toast(message){
 clearTimeout(notice);$('#toast').textContent=message;$('#toast').hidden=false
 notice=setTimeout(()=>$('#toast').hidden=true,3450)
}
function mark(){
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
 skip()
 const live=!!point
 if(live)status.textContent=({fist:'握拳 · 聚合',open:'张手 · 散开',wave:'挥手 · 旋转',pinch:photos.length?'捏合 · 聚焦':'捏合 · 许愿'})[mode]
 else preview(mode)
 if(mode!=='pinch'&&zoomed)closePhoto()
 if(mode==='fist'||mode==='open'){
 state.open=mode==='open';state.kick=0;mark()
 }else if(mode==='wave'&&!live)state.kick=5.4
 else if(mode==='pinch'){
 if(photos.length)focusPhoto(closest(point?.x??innerWidth/2,point?.y??innerHeight/2),live)
 else wish()
 }
}
for(let el of document.querySelectorAll('[data-mode]'))el.onclick=()=>change(el.dataset.mode)
function lost(){
 status.textContent='请在镜头前举起一只手'
 if(zoomed)closePhoto()
}
function off(){
 run++;stop();waiting=false;active=false;status.hidden=true;$('#camera span').textContent='开启手势';hint.innerHTML=initial
 if(zoomed)closePhoto()
}
camera.onclick=async()=>{
 if(active||waiting){off();return}
 let id=++run;waiting=true;status.hidden=false;status.textContent='正在准备摄像头和手势模型…'
 $('#camera span').textContent='取消开启'
 hint.textContent='仅在本机识别手势，摄像头画面不会上传'
 try{
 await start()
 if(run!==id)return
 active=true;waiting=false;$('#camera span').textContent='关闭手势';lost()
 hint.textContent='手掌面向镜头 · 左右移动旋转 · 拇指与食指捏合'
 }catch(e){
 if(run!==id)return
 off();console.error(e)
 toast(e.name==='NotAllowedError'?'摄像头权限未开启，可点击下方图标体验':e.name==='NotFoundError'?'未检测到摄像头，可点击下方图标体验':'摄像头或模型未能启动，请用最新版浏览器打开在线网址重试')
 }
}
window.addEventListener('pagehide',off)
$('#replay').onclick=()=>{if(active||waiting)off();preview('');replay();mark()}
world.onpointerdown=e=>{
 if(down)return
 world.setPointerCapture(e.pointerId);state.drag=true;state.kick=0
 down={id:e.pointerId,x:e.clientX,y:e.clientY,prior:e.clientX,moved:false}
}
world.onpointermove=e=>{
 pointer={x:e.clientX,y:e.clientY}
 if(down&&down.id===e.pointerId){
 if(Math.hypot(pointer.x-down.x,pointer.y-down.y)>6)down.moved=true
 if(down.moved){skip();state.angle+=(pointer.x-down.prior)*7/innerWidth}
 down.prior=pointer.x
 }
}
world.onpointerup=e=>{
 if(!down||down.id!==e.pointerId)return
 if(!down.moved){
 let photo=closest(e.clientX,e.clientY,Math.min(innerWidth*.09,innerHeight*.052))
 if(photo>=0)focusPhoto(photo,false)
 else if(!ready)skip()
 else {state.open=!state.open;mark()}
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
 const full=!!document.fullscreenElement
 $('#full').title=full?'退出全屏':'全屏';$('#full').setAttribute('aria-label',$('#full').title)
 $('#full path').setAttribute('d',full?'M3 9h6V3M15 3v6h6M3 15h6v6M15 21v-6h6':'M3 9V4h5M16 4h5v5M3 15v5h5M16 20h5v-5')
})
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){closePhoto();document.body.classList.remove('cinema')}
 if(album.open||!view.hidden)return
 if(e.key.toLowerCase()==='h')document.body.classList.toggle('cinema')
 if(e.code==='Space'&&e.target===document.body){e.preventDefault();skip();state.open=!state.open;mark()}
})
function fit(){resize();sizeCanvas()}
let pending
window.addEventListener('resize',()=>{clearTimeout(pending);pending=setTimeout(fit,110)})
let ready=false
function frame(t){
 const dt=Math.max(0,Math.min(.15,(t-last)/1000));last=t
 let hand=null
 if(active&&!album.open){
 try{hand=detect(t,change,delta=>{if(view.hidden)state.angle+=delta},lost)}
 catch(e){console.error(e);off();toast('摄像头连接已中断，请重新开启')}
 }
 hand=hand||demoHand(t,innerWidth,innerHeight)
 const cursor=hand?.[8]||pointer
 if(cursor)aim(cursor.x,cursor.y)
 ready=tick(dt)
 paintHand(hand,hand?null:pointer,t,dt)
 requestAnimationFrame(frame)
}
fit();last=performance.now();requestAnimationFrame(frame)
