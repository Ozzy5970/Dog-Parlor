import {createClient} from '@supabase/supabase-js'
import {useEffect,useState} from 'react'
import {supabaseUrl,supabaseAnonKey} from '../lib/supabase'

// The recovery link must be opened in the same browser. Keep only the
// short-lived PKCE verifier across tabs. Never persist the recovery session.
function makeRecovery(){
 const memory=new Map<string,string>()
 return createClient(supabaseUrl,supabaseAnonKey,{auth:{
  storageKey:'groomers-recovery',flowType:'pkce',detectSessionInUrl:false,autoRefreshToken:false,
  storage:{
   getItem(k){
    if(!k.endsWith('-code-verifier'))return memory.get(k)??null
    const entry=JSON.parse(localStorage.getItem(k)||'null')
    return entry?.until>Date.now()?entry.value:null
   },
   setItem(k,value){
    if(k.endsWith('-code-verifier'))localStorage.setItem(k,JSON.stringify({value,until:Date.now()+3600000}))
    else memory.set(k,value)
   },
   removeItem(k){if(k.endsWith('-code-verifier'))localStorage.removeItem(k);else memory.delete(k)}
  }
 }})
}
const code=location.pathname==='/recover'?new URLSearchParams(location.search).get('code'):null
if(code)history.replaceState({},'','/recover')
let exchange:Promise<boolean>|undefined

export default function Recovery(){
 const [client]=useState(makeRecovery)
 const [step,show]=useState(code?'opening':'email')
 const [factor,setFactor]=useState('')
 const [busy,wait]=useState(false),[error,warn]=useState('')
 useEffect(()=>{
  if(!code)return
  let live=true
  exchange??=client.auth.exchangeCodeForSession(code).then(result=>!!result.data.session).catch(()=>false)
  void exchange.then(async ok=>{
   if(!live)return
   const factors=ok?await client.auth.mfa.listFactors():null
   if(!live)return
   if(!factors?.data){warn('Open the latest link in the same browser you used to request it.');show('email');return}
   setFactor(factors.data.totp[0]?.id||'')
   show('password')
  })
  const timer=setTimeout(()=>{void client.auth.signOut({scope:'local'});location.replace('/')},300000)
  return ()=>{live=false;clearTimeout(timer)}
 },[client])
 async function submit(form:HTMLFormElement){
  if(busy)return
  const f=new FormData(form)
  wait(true);warn('')
  try{
   if(step==='email'){
    const result=await client.auth.resetPasswordForEmail(String(f.get('email')).trim(),{redirectTo:location.origin+'/recover'})
    // Account-specific rejections must look the same as an accepted request.
    if(result.error&&(!result.error.status||result.error.status>=500))throw Error()
    show('sent')
   }else{
    const password=String(f.get('password'))
    if(password!==f.get('repeat')){warn('The passwords differ. Try again.');return}
    if(factor){
     const check=await client.auth.mfa.challengeAndVerify({factorId:factor,code:String(f.get('code'))})
     if(check.error)throw Error()
    }
    const changed=await client.auth.updateUser({password})
    if(changed.error)throw Error()
    await client.auth.signOut({scope:'global'})
    show('done')
   }
  }catch{warn(step==='email'?'Unable to start recovery. Try again later.':'Unable to reset the password. Please try again.')}
  finally{wait(false)}
 }
 return <div className="gp work"><main className="startDay">
 <h1>Reset owner password</h1>
 {step==='opening'&&<p>Checking your link…</p>}
 {step==='sent'&&<p>If that account exists, open the email link in this browser.</p>}
 {step==='done'&&<p>Password changed. Sign in again.</p>}
 {['password','email'].includes(step)&&<form className="stack" onSubmit={e=>{e.preventDefault();void submit(e.currentTarget)}}>
 {step==='email'?<label>Email<input type="email" name="email" required autoComplete="email"/></label>:<>
 <label>New password · at least 15 characters<input name="password" type="password" required minLength={15} autoComplete="new-password"/></label>
 <label>Repeat password<input name="repeat" type="password" required autoComplete="new-password"/></label>
 {factor&&<label>Authenticator code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required/></label>}</>}
 <button disabled={busy} className="handover">{step==='email'?'Send reset link':'Change password'}</button>
 </form>}
 {error&&<p role="alert">{error}</p>}
 <a href="/">Back to sign-in</a>
 </main></div>
}
