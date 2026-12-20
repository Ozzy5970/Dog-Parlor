import {useState,useEffect} from 'react'
import {deviceKey,management} from './device'
import {Tablet,ShieldCheck} from 'lucide-react'

function localTime(value:unknown){
 if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))return ''
 return new Intl.DateTimeFormat('en-ZA',{timeZone:'Africa/Johannesburg',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value))+' SAST'
}

export function WorkTablet({token,exit,paired}:{token:string,exit:()=>void,paired:boolean}){
 const [registration,set]=useState<string|null>()
 const [registeredAt,record]=useState('')
 const [busy,wait]=useState(false),[error,warn]=useState('')
 const [confirm,ask]=useState(false),[attempt,retry]=useState(0)
 useEffect(()=>{
  let live=true
  async function check(){
   try{
    const {data}=await management(token,{deviceAction:'check'})
    if(!data?.ok)throw Error()
    if(live){set(data.registration);record(localTime(data.paired))}
   }catch{if(live)warn('Could not check tablet access. Try again.')}
  }
  void check()
  return ()=>{live=false}
 },[token,attempt])
 async function change(){
  if(busy)return
  wait(true);warn('')
  try{
   const pair=registration?null:await deviceKey(true)
   const publicKey=pair?await crypto.subtle.exportKey('jwk',pair.publicKey):null
   if(!registration&&!publicKey)throw Error()
   const {data}=await management(token,{deviceAction:registration?'revoke':'pair',registration,publicKey})
   if(!data?.ok)throw Error()
   exit()
  }catch{
   set(undefined);ask(false);wait(false)
   warn('Change unconfirmed. Check tablet access again before retrying.')
  }
 }
 if(error)return <><p role="alert" className="bad">{error}</p><button onClick={()=>{warn('');retry(n=>n+1)}}>Check again</button></>
 if(registration===undefined)return <p role="status">Checking tablet access…</p>
 return <>
 {registration?<div className="tabletSetup">
  <h3><ShieldCheck/>{paired?'This is the work tablet':'Another device is registered'}</h3>
  {registeredAt&&<p>Registered {registeredAt}</p>}
  <p>{paired?'Sign out to return to the staff clock.':'Staff clock in and use the diary on the registered tablet. This device opens the owner login.'}</p>
 </div>:<div className="tabletSetup">
  <h3><Tablet/>Register the shop tablet</h3>
  <p>On the shop tablet, add Groomers to the home screen. Open it from that icon and sign in as owner before registering.</p>
 </div>}
 {confirm?<><strong>{registration?'Remove access from the registered tablet?':'Use this device as the only staff tablet?'}</strong>
 <p>{registration?'Staff will need the owner to register a tablet again.':'This signs you out and opens the staff clock. Only continue on the shop tablet.'}</p>
 <button disabled={busy} className={registration?'primary':'handover'} onClick={change}>{busy?'Saving…':'Confirm and sign out'}</button>
 <button disabled={busy} onClick={()=>ask(false)}>Cancel</button></>:<>
 {registration&&paired&&<button className="handover" onClick={exit}>Return to staff screen</button>}
 <button className={registration?'bare removeItem':'handover'} onClick={()=>ask(true)}>{registration?'Revoke tablet':'Register this tablet'}</button>
 </>}
 </>
}
