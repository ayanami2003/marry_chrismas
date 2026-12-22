// Measure spread relative to palm size, so moving toward the lens does
// not by itself switch gestures. Use metric landmarks for an edge-on palm.
export function gesture(p,world,stable){
 const screen=(i,j)=>Math.hypot(p[i].x-p[j].x,p[i].y-p[j].y)
 const metric=(i,j)=>Math.hypot(world[i].x-world[j].x,world[i].y-world[j].y,world[i].z-world[j].z)
 const d=world?metric:screen
 const width=Math.max(d(5,17),.58*d(0,9),1e-6)
 const fingers=[8,12,16,20].map(i=>d(0,i)>1.15*d(0,i-2))
 const n=fingers.filter(Boolean).length
 if(n<=1&&[8,12,16,20].every(i=>d(i,0)<1.34*d(i-3,0)))return 'fist'
 // Two fingertips may overlap in the image while separated in depth.
 const pinch=stable==='pinch'
 if(screen(4,8)<Math.max(screen(5,17),screen(0,9)*.59)*(pinch?.46:.32)&&
    (!world||metric(4,8)<width*(pinch?.68:.5)))return 'pinch'
 if(n===2&&fingers[0]&&fingers[1]&&d(8,12)>.43*width)return 'victory'
 if(n>=3){
  const gap=d(8,20)/width
  // Allow one briefly foreshortened middle finger without losing the spread.
  if(fingers[0]&&fingers[3]&&gap>(stable==='open'?1.23:1.47))return 'open'
  return 'palm'
 }
 return 'wave'
}

// A fist arms a release. Its first extended frame counts even if fingers
// are together, the classifier briefly saw a wave, or several frames dropped.
export function gestureSequence(){
 let stable='',pending='',since=0,armed=false,manual=false,last=0
 function reset(keepChoice=false){
  stable=pending='';since=last=0;armed=false
  if(!keepChoice)manual=false
 }
 return {
  get pose(){return stable},
  get since(){return since},
  get armed(){return armed},
  reset,
  tap(){manual=true;armed=false},
  step(value,t){
   if(t-last>180)pending=''
   last=t
   if(value!==pending){pending=value;since=t}
   if(armed&&(value==='palm'||value==='open'||value==='victory')){
    armed=false;stable=value
    return 'release'
   }
   if(value===stable)return
   const delay=value==='fist'?52:value==='victory'?110:value==='open'&&!stable?520:90
   if(t-since<delay)return
   stable=value
   if(value==='fist'){armed=true;manual=false;return 'fist'}
   if(armed)return
   if(value==='palm'||manual&&value==='open')return
   return value
  }
 }
}
