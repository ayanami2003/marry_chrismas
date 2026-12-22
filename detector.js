export async function createDetector(){
 const {FilesetResolver,HandLandmarker}=await import('./lib/vision_bundle.mjs')
 const wasm=await FilesetResolver.forVisionTasks(new URL('./lib/wasm',import.meta.url).href)
 return HandLandmarker.createFromOptions(wasm,{
  baseOptions:{modelAssetPath:new URL('./lib/hands.task',import.meta.url).href},
  runningMode:'VIDEO',numHands:1,minHandPresenceConfidence:.55,minTrackingConfidence:.5
 })
}
