export function random(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
export function paintSky(canvas,w,h){
 // A fixed distant sky behind the volumetric light, lake and drifting snow.
 canvas.width=1;canvas.height=1
}
