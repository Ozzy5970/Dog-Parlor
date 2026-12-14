import {supabase} from '../lib/supabase'

// IndexedDB structured-clones a non-exportable signing key. No credentials in
// localStorage, URLs or the app manifest. Only a public point goes to the server.
async function keyStore(value?:CryptoKeyPair):Promise<CryptoKeyPair|undefined>{
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('groomers-work',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('devices')
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>resolve(request.result)
 })
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('devices',value?'readwrite':'readonly')
   const store=tx.objectStore('devices')
   const op=value?store.put(value,'current'):store.get('current')
   tx.oncomplete=()=>resolve(value||op.result)
   tx.onabort=()=>reject(tx.error)
  })
 }finally{db.close()}
}
export async function deviceKey(create=false){
 const old=await keyStore()
 if(old||!create)return old
 const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
 return keyStore(pair)
}

export async function signedRequest(body:object,ownerToken?:string){
 const pair=await deviceKey()
 if(!pair)throw Error('Register this tablet first.')
 const payload=JSON.stringify({...body,mode:ownerToken?'owner':'staff',at:Date.now(),nonce:crypto.randomUUID()})
 const bytes=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode(payload))
 const signature=btoa(String.fromCharCode(...new Uint8Array(bytes)))
 return supabase.functions.invoke('parlour',{headers:ownerToken?{Authorization:'Bearer '+ownerToken}:undefined,body:{payload,signature}})
}
export function management(token:string,body:object){
 return supabase.functions.invoke('parlour',{headers:{Authorization:'Bearer '+token},body:{mode:'owner',...body}})
}
