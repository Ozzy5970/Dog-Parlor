import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowLeft,CalendarClock,CheckCircle2,Phone} from 'lucide-react'
import {Booking} from '../diary/Booking'
import {supabase} from '../lib/supabase'
import {tour} from '../diary/mode'
import {fromCache,savePractice,guest} from '../diary/runtime'
import {apply,day,pausedNow} from '../../supabase/functions/_shared/diary'
import type {Diary} from '../../supabase/functions/_shared/diary'
import './booking.css'

function CallParlour({phone}:{phone?:string}){
 const number=phone?.trim()
 if(!number||!/^\+?[\d ()-]+$/.test(number))return null
 const digits=number.replace(/\D/g,'')
 const local=digits.startsWith('27')?'0'+digits.slice(2):digits
 if(!/^0[1-9]\d{8}$/.test(local))return null
 const display=local.slice(0,3)+' '+local.slice(3,6)+' '+local.slice(6)
 return <a className="bookingCall inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 font-black text-sm text-white shadow-md hover:shadow-lg transition-all duration-200 motion-safe:hover:-translate-y-0.5" href={'tel:+27'+local.slice(1)}>
  <Phone aria-hidden size={18}/>Call Groomers · {display}
 </a>
}

async function availability():Promise<Diary|null>{
 try{
  if(tour)return fromCache()
  const {data,error}=await supabase.functions.invoke('parlour',{body:{mode:'web'}})
  return error?null:data?.state??null
 }catch{return null}
}

export default function Choose({returnToStaff}:{returnToStaff?:()=>void}){
 const [s,put]=useState<Diary|null>(null)
 const [loading,wait]=useState(true),[error,warn]=useState(''),[busy,send]=useState(false),[done,finish]=useState(false)
 const [reload,retry]=useState(0)
 useEffect(()=>{
  let current=true
  window.scrollTo(0,0)
  void availability().then(state=>{if(current){put(state);wait(false)}})
  return ()=>{current=false}
 },[reload])
 useEffect(()=>{
  if(!s||done||busy)return
  let current=true
  async function checkPause(){
   if(document.hidden)return
   const latest=await availability()
   if(current&&latest&&(pausedNow(latest)||s?.paused||s?.launchLocked)){
    put(latest);warn('')
    if(pausedNow(latest))window.scrollTo(0,0)
   }
  }
  document.addEventListener('visibilitychange',checkPause)
  return ()=>{current=false;document.removeEventListener('visibilitychange',checkPause)}
 },[s,done,busy])
 const paused=s&&(pausedNow(s)||!tour&&!import.meta.env.VITE_TURNSTILE_SITE_KEY)
 const open=s&&!paused&&!done
 return <div className={'bookingPage '+(open?'bookingOpen':'bookingNotice')}>
  {tour?<button className="backHome" onClick={returnToStaff} aria-label="Back to staff"><ArrowLeft size={22}/></button>:<Link className="backHome" to="/" aria-label="Back to Groomers"><ArrowLeft size={22} aria-hidden/></Link>}
  <section className="bookingIntro" aria-labelledby="bookingTitle">
   <img className="bookingLogo" src="/logo-transparent-optimized.png" alt="Groomers Dog Parlour" width="128" height="128"/>
   <h1 id="bookingTitle" className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-slate-900 leading-tight">
    {done?'Request':'Book an'} <span className="bg-gradient-to-r from-indigo-600 to-rose-600 bg-clip-text text-transparent">{done?'received':'Appointment'}</span>
   </h1>
   {done?<p className="bookingMessage" role="status"><CheckCircle2 aria-hidden/>{tour?'Open Staff to review the practice request.':'We’ll contact you to confirm the time and price.'}</p>
   :loading?<p className="bookingMessage" role="status">Checking availability…</p>
   :!s?<><p className="bookingMessage" role="alert">We couldn’t check availability.</p><button className="retryBooking" onClick={()=>{wait(true);retry(x=>x+1)}}>Try again</button></>
   :paused?<><p className="bookingMessage" role="status"><CalendarClock aria-hidden/>Online appointments are paused.</p>
    <CallParlour phone={s.contact?.phone}/></>:null}
  </section>
  {open&&<div className="gp publicForm">
   <fieldset disabled={busy}><Booking s={s} web date={day()}
   save={async(command,token)=>{
    if(busy)return false
    send(true);warn('')
    try{
     if(tour){
      try{savePractice(apply(fromCache(),guest,command))}
      catch(e){warn(e instanceof Error?e.message:'Review your appointment.');return false}
      finish(true);window.scrollTo(0,0);return true
     }
     const {data,error}=await supabase.functions.invoke('parlour',{body:{mode:'web',command,token}})
     if(error||!data?.state){
      const latest=data?.message?await availability():null
      if(latest&&pausedNow(latest)){
       put(latest);window.scrollTo(0,0)
      }else warn(data?.message||'We could not confirm your request. Please check with reception before trying again.')
      return false
     }
     finish(true);window.scrollTo(0,0);return true
    }catch{warn('Please check with reception before trying again.');return false}finally{send(false)}
   }}/></fieldset>
   {error&&<p role="alert" className="bad">{error}</p>}
  </div>}
 </div>
}
