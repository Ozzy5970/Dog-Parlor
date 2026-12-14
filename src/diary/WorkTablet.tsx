import {useState,useEffect} from 'react'
import {deviceKey,management} from './device'

export function WorkTablet({token,exit}:{token:string,exit:()=>void}){
 const [registration,set]=useState<string|null>()
 const [busy,wait]=useState(false),[error,warn]=useState('')
 const [confirm,ask]=useState(false)
 useEffect(()=>{
  let live=true
  management(token,{deviceAction:'check'}).then(({data})=>{
   if(!live)return
   if(data?.ok)set(data.registration)
   else warn('Could not check tablet access. Sign in again.')
  })
  return ()=>{live=false}
 },[token])
 async function change(){
  wait(true);warn('')
  try{
   const pair=registration?null:await deviceKey(true)
   const publicKey=pair?await crypto.subtle.exportKey('jwk',pair.publicKey):null
   if(!registration&&!publicKey)throw Error()
   const {data}=await management(token,{deviceAction:registration?'revoke':'pair',registration,publicKey})
   if(!data?.ok)throw Error()
   exit()
  }catch{warn('Access change unconfirmed. Check registration before retrying.');wait(false)}
 }
 return <details><summary>Work tablet</summary>
 {registration!==undefined&&<div className="stack">
 <p>{registration?'One tablet registered. Removing access will lock its diary.':'On the work tablet, install Groomers on the home screen and open it there before registering. Only register the shop tablet.'}</p>
 {confirm?<><strong>{registration?'Remove tablet access?':'Register this browser as the work tablet?'}</strong>
 <button disabled={busy} onClick={change}>Confirm and sign out</button><button disabled={busy} onClick={()=>ask(false)}>Cancel</button></>:<button onClick={()=>ask(true)}>{registration?'Revoke tablet':'Register this tablet'}</button>}
 </div>}{error&&<p role="alert">{error}</p>}</details>
}
