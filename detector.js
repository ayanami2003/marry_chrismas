const url=path=>new URL(path,import.meta.url).href
async function bytes(path,packed=false){
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),24000)
 try{
  const response=await fetch(url(path),{signal:controller.signal})
  if(!response.ok)throw Error(path+' HTTP '+response.status)
  const data=await response.arrayBuffer()
  if(!packed)return new Uint8Array(data)
  const source=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(source).arrayBuffer())
 }finally{clearTimeout(timeout)}
}
export async function createDetector(standard=false){
 const {FilesetResolver,HandLandmarker}=await import('./lib/vision_bundle.mjs')
 const wasm=await FilesetResolver.forVisionTasks(url('./lib/wasm'))
 const options={runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.32,minHandPresenceConfidence:.34,minTrackingConfidence:.34}
 if(!standard&&typeof DecompressionStream==='function'&&wasm.wasmBinaryPath.endsWith('/vision_wasm_internal.wasm')){
  let blob
  try{
   const [modelAssetBuffer,runtime]=await Promise.all([bytes('./lib/hand.gzbin',true),bytes('./lib/vision.gzbin',true)])
   blob=URL.createObjectURL(new Blob([runtime],{type:'application/wasm'}))
   return await HandLandmarker.createFromOptions({...wasm,wasmBinaryPath:blob},{...options,baseOptions:{modelAssetBuffer,delegate:'CPU'}})
  }catch(e){console.warn('Using original model files',e)}
  finally{if(blob)URL.revokeObjectURL(blob)}
 }
 return HandLandmarker.createFromOptions(wasm,{...options,baseOptions:{modelAssetPath:url('./lib/hands.task'),delegate:'CPU'}})
}
