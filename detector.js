const url=path=>new URL(path,import.meta.url).href
const files=[
 {path:url('./lib/hand.gzbin'),size:5853810,raw:7819105},
 {path:url('./lib/vision.gzbin'),size:2913128,raw:9574032}
]
const total=files.reduce((sum,f)=>sum+f.size,0)
const loaded=[0,0]
export const progress=()=>Math.floor(100*(loaded[0]+loaded[1])/total)
let storage
function cache(){
 if(!storage)storage=new Promise(resolve=>{
  const req=indexedDB.open('starry-noel-tracker',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('models')
  req.onerror=()=>resolve(null)
  req.onsuccess=()=>resolve(req.result)
 }).catch(()=>null)
 return storage
}
// Only the lookup has a deadline. A slow open must still accept the new
// bytes when it eventually succeeds, even if the download finished first.
async function lookup(db,key){
 let timer
 const limit=new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1500)})
 try{return await Promise.race([limit,db.then(store=>store?read(store,key):null)])}
 finally{clearTimeout(timer)}
}
function read(db,key){
 return new Promise(resolve=>{
  const req=db.transaction('models').objectStore('models').get(key)
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>resolve(null)
 })
}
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
 const db=cache(),key='v1:'+file.path
 try{
  const saved=await lookup(db,key)
  if(saved?.length===file.size){
   const data=await unpack(saved,file)
   loaded[i]=file.size
   return data
  }
 }catch{} // Redownload an unreadable or damaged entry.
 const bytes=await download(file,i)
 const data=await unpack(bytes,file)
 // Only the two validated, static model assets are persisted.
 db.then(store=>store?.transaction('models','readwrite').objectStore('models').put(bytes,key)).catch(()=>{})
 return data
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
