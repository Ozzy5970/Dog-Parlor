import {beginSave,finishSave,pendingSaves} from './interruption'
import {createPreview} from './preview'
import Recovery from './Recovery'
import {useEffect,useRef,useState} from 'react'
import {createClient} from '@supabase/supabase-js'
import {supabaseUrl,supabaseAnonKey} from '../lib/supabase'
import Parlour,{StaffCode} from './Parlour'
import {deviceKey,management,signedRequest} from './device'
import {report,day} from '../../supabase/functions/_shared/diary'
import './work.css'

const makeAuth=()=>createClient(supabaseUrl,supabaseAnonKey,{auth:{
 storageKey:'owner-only',persistSession:false,detectSessionInUrl:false,autoRefreshToken:false,flowType:'pkce'
}})
type Screen='loading'|'home'|'start'|'resume'|'owner'|'manage'|'desk'|'sleep'|'closed'
type Challenge={id:string,qr?:string}
const logo=<img className="workLogo" src="/logo-transparent-optimized.png" alt="Groomers"/>

export default function WorkApp(){return location.pathname==="/recover"?<Recovery/>:<Workspace/>}
function Workspace(){
 const [preview,showPreview]=useState<ReturnType<typeof createPreview>>()
 const [screen,go]=useState<Screen>('loading')
 const [paired,setPaired]=useState(false)
 const [status,update]=useState({working:false,closed:false,rev:0})
 const [error,warn]=useState(''),[busy,wait]=useState(false)
 const [challenge,challengeWith]=useState<Challenge>()
 const [token,owner]=useState('')
 const [firstFloat,showFloat]=useState(false)
 const auth=useRef<ReturnType<typeof makeAuth>|null>(null)
 const ticket=useRef<unknown>(null),epoch=useRef(0)
 function leave(next:Screen='sleep'){
  epoch.current++
  showPreview(undefined)
  const client=auth.current
  auth.current=null
  if(client)void client.auth.signOut({scope:'local'}).catch(()=>{})
  ticket.current=null
  owner('');challengeWith(undefined);warn('');wait(false);go(next)
 }
 async function home(){
  leave('loading')
  const run=epoch.current
  try{
   const key=await deviceKey()
   if(!key){if(run===epoch.current){setPaired(false);go('owner')}return}
   const {data,error}=await signedRequest({status:true})
   if(run!==epoch.current)return
   if(error||!data)throw Error()
   if(data.locked){setPaired(false);go('owner');return}
   if(typeof data.working!=='boolean')throw Error()
   setPaired(true);update(data);go('home')
  }catch{if(run===epoch.current){warn('Unable to check this tablet. Check the connection and device time.');go('home')}}
 }
 useEffect(()=>{
  void home()
  return ()=>{epoch.current++}
 },[])
 useEffect(()=>{
  let timer:number,until=0
  const delay=screen==='manage'?300000:180000
  const lock=()=>{if(!['closed','sleep'].includes(screen))leave()}
  function reset(){
   if(until&&Date.now()>=until){lock();return}
   until=Date.now()+delay
   clearTimeout(timer);timer=window.setTimeout(lock,delay)
  }
  function hidden(){if(document.hidden&&screen!=='owner')lock()}
  reset()
  document.addEventListener('visibilitychange',hidden)
  window.addEventListener('pagehide',lock)
  window.addEventListener('pointerdown',reset)
  window.addEventListener('keydown',reset)
  return ()=>{
   clearTimeout(timer);document.removeEventListener('visibilitychange',hidden)
   window.removeEventListener('pagehide',lock)
   window.removeEventListener('pointerdown',reset);window.removeEventListener('keydown',reset)
  }
 },[screen])
 useEffect(()=>{
  if(screen!=='closed')return
  const t=setTimeout(()=>go('sleep'),2600)
  return ()=>clearTimeout(t)
 },[screen])
 useEffect(()=>{
  if(!paired||!navigator.wakeLock||screen==='closed'||status.closed&&!status.working)return
  let lock:WakeLockSentinel|undefined,active=true
  async function keep(){
   if(document.hidden||lock&&!lock.released)return
   try{lock=await navigator.wakeLock.request('screen');if(!active)await lock.release()}catch{/* Device power settings take priority. */}
  }
  void keep()
  document.addEventListener('visibilitychange',keep)
  return ()=>{active=false;void lock?.release();document.removeEventListener('visibilitychange',keep)}
 },[paired,screen,status])
 async function signIn(form:HTMLFormElement){
  if(busy)return
  const run=epoch.current
  const fields=new FormData(form)
  const client=auth.current??=makeAuth()
  warn('');wait(true)
  try{
   if(!challenge){
    const email=String(fields.get('email')).trim(),password=String(fields.get('password'))
    form.querySelector<HTMLInputElement>('input[type=password]')!.value=''
    if(!email||!password||!form.querySelector<HTMLInputElement>('input[type=email]')!.validity.valid)throw Error()
    const login=await client.auth.signInWithPassword({email,password})
    if(run!==epoch.current)return
    if(login.error&&(!login.error.status||login.error.status>=500)){
     warn('Unable to sign in. Please try again later.');return
    }
    if(login.error||!login.data.session)throw Error()
    const factors=await client.auth.mfa.listFactors()
    if(factors.error||run!==epoch.current)throw Error()
    const existing=factors.data.totp[0]
    if(existing){challengeWith({id:existing.id});return}
    // A cancelled setup must never replace an already verified factor.
    for(const f of factors.data.all.filter(x=>x.factor_type==='totp'&&x.status==='unverified')){
     await client.auth.mfa.unenroll({factorId:f.id})
    }
    const setup=await client.auth.mfa.enroll({factorType:'totp',issuer:'Groomers',friendlyName:'Groomers management'})
    if(setup.error||run!==epoch.current)throw Error()
    challengeWith({id:setup.data.id,qr:setup.data.totp.qr_code})
   }else{
    form.reset()
    if(!/^\d{6}$/.test(String(fields.get('code'))))throw Error()
    const result=await client.auth.mfa.challengeAndVerify({factorId:challenge.id,code:String(fields.get('code'))})
    if(result.error||!result.data.access_token)throw Error()
    const jwt=result.data.access_token
    const verified=await management(jwt,{deviceAction:'check'})
    if(!verified.data?.ok){
     if(run===epoch.current){leave('owner');warn('Unable to verify sign-in. Please try again.')}
     return
    }
    if(run!==epoch.current)return
    challengeWith(undefined);owner(jwt);go('manage')
   }
  }catch{if(run===epoch.current)warn(challenge?'Unable to verify sign-in. Please try again.':'Incorrect email or password.')}
  finally{if(run===epoch.current)wait(false)}
 }
 async function staff(pin:string){
  if(busy)return
  warn('');wait(true)
  const run=epoch.current
  try{
   const start=screen==='start'
   const key=crypto.randomUUID()
   if(start)beginSave(key)
   const {data,error}=await signedRequest(start?{pin,rev:status.rev,command:{action:'Clock',key,fields:{direction:'in'}}}:{pin,unlock:true})
   if(start&&data&&!error&&!data.message?.startsWith('Unable to confirm'))finishSave(key)
   if(run!==epoch.current)return
   if(error||!data||data.message?.startsWith('Unable to confirm'))throw Error()
   if(data.conflict||data.locked){await home();return}
   if(!data.pass||!data.state){warn('Unable to sign in. Try again or ask the owner.');return}
   ticket.current=data.pass
   showFloat(!report(data.state,day()).opening)
   go('desk')
  }catch{if(run===epoch.current)await home()}
  finally{if(run===epoch.current)wait(false)}
 }
 async function desk(body:object){
  const run=epoch.current
  const response=await signedRequest({...body,pass:ticket.current})
  if(run!==epoch.current)throw Error('Diary locked.')
  const {data}=response
  if(data?.locked){
   if(data.closed)update({closed:true,working:false,rev:0})
   leave(data.closed?'closed':'sleep')
  }else if(data?.pass)ticket.current=data.pass
  return response
 }
 if(screen==='manage'&&token){
  const endPreview=()=>showPreview(undefined)
  if(preview)return <Parlour key="preview" preview={preview} manage={endPreview} lockApp={endPreview}/>
  return <Parlour key="management" previewStaff={services=>showPreview(createPreview(services))} paired={paired} managementToken={token} lockApp={()=>void home()}/>
 }
 if(screen==='desk')return <Parlour key="staff" firstFloat={firstFloat} desk={desk} manage={()=>leave('owner')} lockApp={()=>leave()}/>
 if(screen==='sleep'||screen==='closed')return <div className="gp work"><button className={'rest '+screen} onClick={()=>void home()} aria-label="Wake Groomers">{logo}{screen==='closed'&&<h1>Day closed</h1>}</button></div>
 return <div className="gp work"><main className="startDay">
 {logo}
 {screen==='home'&&<>
 {error?<button onClick={()=>void home()}>Try again</button>:<>
 {pendingSaves().length>0&&<p role="alert">A save may have been interrupted. Check the last entry before repeating it.</p>}
 {status.working&&<button className="handover" onClick={()=>go('resume')}>Unlock diary</button>}
 {!status.closed&&<button className={status.working?'':'handover'} onClick={()=>go('start')}>Clock in</button>}
 {status.closed&&!status.working&&<h1>Day closed</h1>}
 </>}
 <button className="bare" onClick={()=>leave('owner')}>Owner login</button>
 </>}
 {(screen==='start'||screen==='resume')&&<fieldset key={screen} disabled={busy}><StaffCode submit={staff}/></fieldset>}
 {screen==='owner'&&<form noValidate onInput={()=>warn('')} key={challenge?.id||'owner'} className="stack" onSubmit={e=>{e.preventDefault();void signIn(e.currentTarget)}}>
 <h1>{challenge?'Verify sign-in':'Owner login'}</h1>
 {!challenge?<><label>Email<input name="email" type="email" required autoComplete="username"/></label>
 <label>Password<input name="password" type="password" required autoComplete="current-password"/></label></>:<>
 {challenge.qr&&<><p>Scan this once with your authenticator app.</p><img className="pairQR" src={challenge.qr} alt="Set up your authenticator"/></>}
 <label>Authenticator code<input autoFocus name="code" autoComplete="one-time-code" inputMode="numeric" required pattern="[0-9]{6}" maxLength={6}/></label></>}
 <button className="handover" disabled={busy}>{busy?'Checking…':challenge?'Verify':'Sign in'}</button>
 {!challenge&&!paired&&<a href="/recover">Forgot password?</a>}
 </form>}
 {error&&<p role="alert" className="bad">{error}</p>}
 {(screen==='start'||screen==='resume'||screen==='owner'&&(paired||challenge))&&<button className="bare" onClick={()=>void home()}>Back</button>}
 </main></div>
}

