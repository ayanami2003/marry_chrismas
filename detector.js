const url=path=>new URL(path,import.meta.url).href
const files=[
 {path:url('./lib/hand.gzbin'),size:5853810,raw:7819105},
 {path:url('./lib/vision.gzbin'),size:2913128,raw:9574032}
]
const total=files.reduce((sum,f)=>sum+f.size,0)
const loaded=[0,0]
export const progress=()=>Math.floor(100*(loaded[0]+loaded[1])/total)
async function download(file,i){
 const cancel=new AbortController()
 let timer
 const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>cancel.abort(),16000)}
 reset()
 try{
  const res=await fetch(file.path,{signal:cancel.signal})
  if(!res.ok)throw Error('Tracker HTTP '+res.status)
  const reader=res.body.getReader(),bytes=new Uint8Array(file.size)
  loaded[i]=0
  for(;;){
   const {value,done}=await reader.read()
   if(done)break
   reset()
   bytes.set(value,loaded[i]);loaded[i]+=value.length
  }
  if(loaded[i]!==file.size)throw Error('Incomplete model')
  return bytes
 }finally{clearTimeout(timer)}
}
async function unpack(bytes,file){
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 const data=new Uint8Array(await new Response(stream).arrayBuffer())
 if(data.length!==file.raw)throw Error('Invalid tracker file')
 return data
}
async function load(file,i){
 return unpack(await download(file,i),file)
}
export function prepare(){
 if(typeof DecompressionStream!=='function')return Promise.resolve(null)
 // Keep successful requests across lens switches and partial download retries.
 return Promise.all(files.map((file,i)=>file.pending??=load(file,i).catch(e=>{
  file.pending=null
  throw e
 }))).catch(e=>{
  console.warn('Using original model files',e)
  return null
 })
}
export async function createDetector(packed){
 const {FilesetResolver,HandLandmarker}=await import('./lib/vision_bundle.mjs')
 const wasm=await FilesetResolver.forVisionTasks(url('./lib/wasm'))
 const options={runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.32,minHandPresenceConfidence:.34,minTrackingConfidence:.34}
 if(packed&&wasm.wasmBinaryPath.endsWith('/vision_wasm_internal.wasm')){
  const [modelAssetBuffer,runtime]=packed
  const blob=URL.createObjectURL(new Blob([runtime],{type:'application/wasm'}))
  try{
   return await HandLandmarker.createFromOptions({...wasm,wasmBinaryPath:blob},{...options,baseOptions:{modelAssetBuffer,delegate:'CPU'}})
  }catch(e){console.warn('Using original model files',e)}
  finally{URL.revokeObjectURL(blob)}
 }
 return HandLandmarker.createFromOptions(wasm,{...options,baseOptions:{modelAssetPath:url('./lib/hands.task'),delegate:'CPU'}})
}
