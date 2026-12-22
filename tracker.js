// Classic worker so the MediaPipe WASM loader can use importScripts.
let detector
onmessage=async ({data:{frame,t}})=>{
 try{
  if(!frame){
   const {createDetector}=await import('./detector.js')
   detector=await createDetector()
   postMessage({ready:true})
  }else{
   const points=detector.detectForVideo(frame,t).landmarks[0]
   postMessage({points,t})
  }
 }catch(error){postMessage({error:String(error)})}
 finally{frame?.close()}
}
