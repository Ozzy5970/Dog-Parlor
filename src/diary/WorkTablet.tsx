import {useState,useEffect} from 'react'
import {deviceKey,management} from './device'
import {Users,Tablet,ShieldCheck} from 'lucide-react'

export function WorkTablet({token,exit,staffCodes,paired}:{token:string,exit:()=>void,staffCodes:()=>void,paired:boolean}){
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
 return <>
 {error&&<p role="alert" className="bad">{error}</p>}
 {registration===undefined&&!error&&<p role="status">Checking tablet access…</p>}
 {registration!==undefined&&<>
 {registration?<div className="tabletSetup">
  <h3><ShieldCheck/>{paired?'This is the work tablet':'A work tablet is registered'}</h3>
  <p>{paired?'Return to the staff screen to clock in with your staff code.':'Staff can clock in on the registered tablet. You can manage the business here without starting a shift.'}</p>
 </div>:<div className="tabletSetup">
  <h3><Users/>Create staff codes</h3>
  <p>Add everyone who works a shift, including the owner. Each person needs their own four-digit code.</p>
 </div>}
 {!confirm&&<button disabled={busy} onClick={staffCodes}><Users/>Staff codes</button>}
 {!registration&&<div className="tabletSetup">
  <h3><Tablet/>Register the shop tablet</h3>
  <p>On the shop tablet, add Groomers to the home screen. Open it from that icon, sign in as owner and register it here.</p>
 </div>}
 {confirm?<><strong>{registration?'Remove access from the registered tablet?':'Use this device as the only staff tablet?'}</strong>
 <p>{registration?'Staff will need the owner to register a tablet again.':'This signs you out of management and opens the staff clock. Only continue on the shop tablet.'}</p>
 <button disabled={busy} className={registration?'primary':'handover'} onClick={change}>Confirm and sign out</button>
 <button disabled={busy} onClick={()=>ask(false)}>Cancel</button></>:<>
 {registration&&paired&&<button className="handover" onClick={exit}>Return to staff screen</button>}
 <button className={registration?'bare removeItem':'handover'} onClick={()=>ask(true)}>{registration?'Revoke tablet':'Register this tablet'}</button>
 </>}
 </>}
 </>
}
