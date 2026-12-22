// Classic worker so the MediaPipe WASM loader can use importScripts.
let detector
onmessage=async ({data:{frame,t,packed,pixels,w,h,session}})=>{
 try{
  if(!frame&&!pixels){
   const {createDetector}=await import('./detector.js?v=live7b')
   detector=await createDetector(packed)
   postMessage({ready:true})
  }else{
   const detected=detector.detectForVideo(pixels?new ImageData(pixels,w,h):frame,Math.round(t))
   postMessage({points:detected.landmarks[0],world:detected.worldLandmarks[0],t,session})
  }
 }catch(error){postMessage({error:String(error)})}
 finally{frame?.close()}
}
