// Only opaque request IDs survive a restart. No contact, PIN, amount or command is stored.
const prefix='groomers:pending:'
export function beginSave(id:string){
 try{localStorage.setItem(prefix+id,'1')}
 catch{sessionStorage.setItem(prefix+id,'1')}
}
export function finishSave(id:string){
 try{localStorage.removeItem(prefix+id)}catch{/* Storage blocked */}
 try{sessionStorage.removeItem(prefix+id)}catch{/* Storage blocked */}
}
export function pendingSaves(){
 const ids=new Set<string>()
 for(const store of [()=>localStorage,()=>sessionStorage]){
  try{
   for(const key of Object.keys(store()))if(key.startsWith(prefix))ids.add(key.slice(prefix.length))
  }catch{/* Storage blocked */}
 }
 try{if(sessionStorage.getItem('diary-pending'))ids.add('legacy')}catch{/* Storage blocked */}
 return [...ids]
}
export function acknowledge(ids:string[]){
 for(const id of ids){
  if(id==='legacy'){try{sessionStorage.removeItem('diary-pending')}catch{/* Storage blocked */}}
  else finishSave(id)
 }
}
