// Run in its own Node process. Hold the IndexedDB callback until after the
// network path has completed, then verify the next page needs no download.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const records=new Map(),downloads=[]
const store={
 put(value,key){records.set(key,value)},
 get(key){
  const request={result:records.get(key)}
  queueMicrotask(()=>request.onsuccess())
  return request
 }
}
let openRequest
globalThis.indexedDB={
 open(){
  openRequest={result:{transaction:()=>({objectStore:()=>store})}}
  return openRequest
 }
}
globalThis.fetch=async url=>{
 downloads.push(url)
 return new Response(await readFile(new URL(url)))
}
const first=await import('../detector.js?first')
assert.ok(await first.prepare())
assert.equal(downloads.length,2)
openRequest.onsuccess()
await new Promise(resolve=>setImmediate(resolve))
assert.equal(records.size,2)
const next=await import('../detector.js?next')
const ready=next.prepare()
openRequest.onsuccess()
assert.ok(await ready)
assert.equal(downloads.length,2)
console.log('Late IndexedDB open preserves both tracker files across navigation')
