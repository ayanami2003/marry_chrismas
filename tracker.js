// Classic worker so the MediaPipe WASM loader can use importScripts.
let detector
onmessage=async ({data:{frame,t,packed}})=>{
 try{
  if(!frame){
   const {createDetector}=await import('./detector.js?v=live7')
   detector=await createDetector(packed)
   postMessage({ready:true})
  }else{
   const detected=detector.detectForVideo(frame,t)
   postMessage({points:detected.landmarks[0],world:detected.worldLandmarks[0],t})
  }
 }catch(error){postMessage({error:String(error)})}
 finally{frame?.close()}
}
