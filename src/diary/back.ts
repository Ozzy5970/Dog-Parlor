import {useEffect} from 'react'

// One history entry while any sheet is open. Browser Back follows the same
// cancellation path as Escape, including PIN prompts and saves in progress.
const stack:HTMLDialogElement[]=[]
function guard(){
 if(!history.state?.diarySheet)history.pushState({diarySheet:true},'')
}
function back(){
 const dialog=stack.at(-1)
 if(!dialog)return
 dialog.dispatchEvent(new Event('cancel',{cancelable:true}))
 queueMicrotask(()=>{if(stack.length)guard()})
}
export function useSheetBack(ref:{current:HTMLDialogElement|null}){
 useEffect(()=>{
  const dialog=ref.current
  if(!dialog)return
  stack.push(dialog)
  guard()
  window.addEventListener('popstate',back)
  return ()=>{
   stack.splice(stack.indexOf(dialog),1)
   if(!stack.length)window.removeEventListener('popstate',back)
   queueMicrotask(()=>{if(!stack.length&&history.state?.diarySheet)history.back()})
  }
 },[ref])
}
