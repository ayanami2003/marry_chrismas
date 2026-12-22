// Keep the real wrist, forearm and fingers at native video sharpness above
// a soft optical background. All coordinates use the same object-fit crop.
const video=document.querySelector('video'),canvas=document.querySelector('#fore')
const layer=canvas.getContext('2d',{alpha:true})
const mask=document.createElement('canvas'),ctx=mask.getContext('2d')
const stamp=document.createElement('canvas'),brush=stamp.getContext('2d')
stamp.width=stamp.height=96
const fade=brush.createRadialGradient(48,48,0,48,48,48)
fade.addColorStop(0,'white');fade.addColorStop(.56,'#ffffffef');fade.addColorStop(.83,'#ffffff64');fade.addColorStop(1,'#ffffff00')
brush.fillStyle=fade;brush.fillRect(0,0,96,96)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const paths=[[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]]
function disk(x,y,r){ctx.drawImage(stamp,x-r,y-r,r*2,r*2)}
function connect(a,b,r,R){
 const n=Math.min(30,Math.ceil(distance(a,b)/(.48*r)))
 for(let i=0;i<=n;i++){const t=n?i/n:0;disk(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,r+(R-r)*t)}
}
let last=-1,visible=false,blur=0
export function focusArm(p,pose,mirror){
 if(!p||!video.videoWidth){
  if(visible){canvas.hidden=true;video.style.filter='';visible=false;last=-1}
  return
 }
 const w=innerWidth,h=innerHeight,sw=video.videoWidth,sh=video.videoHeight
 if(performance.now()-last<24&&visible)return
 last=performance.now()
 // Never enlarge the camera crop just to throw pixels away after masking.
 const d=Math.min(Math.max(1,devicePixelRatio),2.5,Math.min(sw/w,sh/h),2160/Math.max(w,h))
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
  mask.width=Math.round(w*.33);mask.height=Math.round(h*.33)
 }
 const size=Math.min(Math.max(w,h)*.43,Math.max(18,pose.span))
 const radius=Math.round(Math.min(15,Math.max(4,size*.048)))
 if(!visible||Math.abs(radius-blur)>1){blur=radius;video.style.filter='blur('+radius+'px) brightness(.85) saturate(.89)'}
 canvas.hidden=false;visible=true
 ctx.setTransform(mask.width/w,0,0,mask.height/h,0,0);ctx.clearRect(0,0,w,h)
 const wrist=p[0],base=p[9]
 const dx=wrist.x-base.x,dy=wrist.y-base.y
 const len=Math.max(size*.38,Math.hypot(dx,dy)), L=Math.hypot(w,h)
 const end={x:wrist.x+dx/len*L,y:wrist.y+dy/len*L+L*.22}
 connect(wrist,end,size*.54,size*1.09)
 disk(pose.x,pose.y,size*.91)
 for(const path of paths){
  connect(wrist,p[path[0]],size*.39,size*.32)
  for(let i=0;i<3;i++)connect(p[path[i]],p[path[i+1]],size*(.27-.032*i),size*(.236-.032*i))
 }
 const z=Math.max(w/sw,h/sh)
 layer.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
 layer.globalCompositeOperation='copy';layer.drawImage(mask,0,0,w,h)
 layer.globalCompositeOperation='source-in'
 layer.save()
 if(mirror){layer.translate(w,0);layer.scale(-1,1)}
 layer.drawImage(video,(sw-w/z)*.5,(sh-h/z)*.5,w/z,h/z,0,0,w,h);layer.restore()
 layer.globalCompositeOperation='source-atop'
 const s=Math.max(1.5,pose.size)
 layer.save();layer.translate(pose.x,pose.y);layer.rotate(-pose.roll);layer.scale(1,.43)
 const shadow=layer.createRadialGradient(0,0,0,0,0,s*3.1)
 shadow.addColorStop(0,'rgba(30,12,6,.52)');shadow.addColorStop(.47,'rgba(56,21,4,.31)')
 shadow.addColorStop(.71,'rgba(255,177,63,.22)');shadow.addColorStop(1,'rgba(244,158,45,0)')
 layer.fillStyle=shadow;layer.fillRect(-s*3.1,-s*3.1,s*6.2,s*6.2)
 layer.restore()
 // Warm, moving light patches spill onto the palm from the lowest bulbs.
 layer.globalCompositeOperation='lighter'
 for(let i=0;i<3;i++){
  const a=i*2.094+performance.now()*.00047
  const x=pose.x+Math.cos(a)*s*1.53,y=pose.y+Math.sin(a)*s*.41
  const pool=layer.createRadialGradient(x,y,0,x,y,s*1.7)
  pool.addColorStop(0,i===0?'rgba(255,64,16,.2)':'rgba(255,160,56,.21)')
  pool.addColorStop(1,'rgba(255,183,69,0)')
  layer.fillStyle=pool;layer.fillRect(x-s*1.7,y-s*1.7,s*3.4,s*3.4)
 }
 layer.globalCompositeOperation='source-over'
}
