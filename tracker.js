// Classic worker so the MediaPipe WASM loader can use importScripts.
let detector,loading
onmessage=async ({data:{frame,t,packed,pixels,w,h,session,warm}})=>{
 try{
  if(warm){
   loading=Promise.all([import('./detector.js?v=live8b'),import('./lib/vision_bundle.mjs')])
   await loading
  }else if(!frame&&!pixels){
   const [{createDetector}]=await loading
   detector=await createDetector(packed)
   postMessage({ready:true})
  }else{
   const detected=detector.detectForVideo(pixels?new ImageData(pixels,w,h):frame,Math.round(t))
   postMessage({points:detected.landmarks[0],world:detected.worldLandmarks[0],t,session})
  }
 }catch(error){postMessage({error:String(error)})}
 finally{frame?.close()}
}
