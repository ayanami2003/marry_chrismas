const url=path=>new URL(path,import.meta.url).href
const legacy={path:url('./lib/hand.gzbin'),size:5853810,raw:7819105}
const gzip=[
 {path:url('./lib/hand8.gzbin'),size:2747944,raw:7865385,expand:true},
 {path:url('./lib/vision.gzbin'),size:2913128,raw:9574032}
]
const compact=[
 {...gzip[0],path:url('./lib/hand8.brbin'),size:2587833,compression:'brotli'},
 {...gzip[1],path:url('./lib/vision.brbin'),size:2026591,compression:'brotli'}
]
let files=gzip
try{new DecompressionStream('brotli');files=compact}catch{}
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
  let offset=0
  loaded[i]=0
  for(;;){
   const {value,done}=await reader.read()
   if(done)break
   reset()
   bytes.set(value,offset);offset+=value.length
   loaded[i]=Math.floor(files[i].size*offset/file.size)
  }
  if(offset!==file.size)throw Error('Incomplete model')
  return bytes
 }finally{clearTimeout(timer)}
}
async function unpack(bytes,file){
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream(file.compression||'gzip'))
 const data=new Uint8Array(await new Response(stream).arrayBuffer())
 if(data.length!==file.raw)throw Error('Invalid tracker file')
 if(!file.expand)return data
 // Each tensor has a 256-entry FP16 codebook. Decode in reverse so the
 // expanded weights never overwrite indices that have yet to be read.
 const view=new DataView(data.buffer)
 for(let p=legacy.raw;p<data.length;p+=520){
  const base=view.getUint32(p,true),length=view.getUint32(p+4,true)
  if(base+length*2>legacy.raw)throw Error('Invalid model weights')
  for(let j=length-1;j>=0;j--){
   const at=p+8+data[base+j]*2
   data[base+j*2]=data[at];data[base+j*2+1]=data[at+1]
  }
 }
 return data.subarray(0,legacy.raw)
}
async function load(file,i){
 const db=cache()
 // Keep the cache keys stable across compression formats and releases.
 const key='v1:'+gzip[i].path
 try{
  let saved=await lookup(db,key)
  if(saved===undefined&&file.expand)saved=await lookup(db,'v1:'+legacy.path)
  const format=[file,gzip[i],...(file.expand?[legacy]:[])].find(f=>saved?.length===f.size)
  if(format){
   const data=await unpack(saved,format)
   loaded[i]=file.size
   return data
  }
 }catch{} // Redownload an unreadable or damaged entry.
 const formats=file===gzip[i]?[file]:[file,gzip[i]]
 for(const format of formats){
  try{
   const bytes=await download(format,i)
   const data=await unpack(bytes,format)
   loaded[i]=file.size
   db.then(store=>store?.transaction('models','readwrite').objectStore('models').put(bytes,key)).catch(()=>{})
   return data
  }catch(error){if(format===gzip[i])throw error}
 }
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
