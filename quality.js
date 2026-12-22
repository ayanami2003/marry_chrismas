// Start at full resolution. Require sustained pressure or sustained headroom
// before reallocating a WebGL buffer. A single camera or tab stall is ignored.
export function qualityController(){
 const steps=[4096,3328,2688,2160]
 let level=0,time=0,count=0,slow=0,fast=0
 return {
  get target(){return steps[level]},
  sample(dt){
   if(dt<=0||dt>.12)return false
   time+=dt;count++
   if(time<1)return false
   const fps=count/time
   time=count=0
   slow=fps<37?slow+1:0
   fast=fps>53?fast+1:0
   const previous=level
   if(slow>=2&&level<steps.length-1)level++
   if(fast>=6&&level>0)level--
   if(level===previous)return false
   fast=slow=0
   return true
  }
 }
}
