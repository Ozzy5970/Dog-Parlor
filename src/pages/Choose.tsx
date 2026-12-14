import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {CheckCircle2} from 'lucide-react'
import {Booking} from '../diary/Booking'
import {CustomerGroom} from '../diary/CustomerGroom'
import type {Preference} from '../diary/CustomerGroom'
import {supabase} from '../lib/supabase'
import {day,pausedNow} from '../../supabase/functions/_shared/diary'
import type {Diary,Dog} from '../../supabase/functions/_shared/diary'

export default function Choose(){
 const [dog,setDog]=useState<Dog>({breed:'',size:'',service:'',cut:'',name:'',pet:'',note:'',care:''})
 const [choice,pick]=useState<Preference>({style:'',items:[]})
 const [s,put]=useState<Diary|null>(null)
 const [loading,wait]=useState(true),[error,warn]=useState(''),[busy,send]=useState(false),[done,finish]=useState(false)
 useEffect(()=>{
  let current=true
  supabase.functions.invoke('parlour',{body:{mode:'web'}}).then(({data})=>{
   if(current&&data?.state)put(data.state)
  }).catch(()=>{}).finally(()=>{if(current)wait(false)})
  return ()=>{current=false}
 },[])
 const open=s&&!pausedNow(s)&&!!import.meta.env.VITE_TURNSTILE_SITE_KEY
 if(done)return <section className="py-12 text-center space-y-5"><CheckCircle2 className="mx-auto text-indigo-600" size={42}/><h1 className="font-bold text-3xl">Request received</h1><p>We’ll contact you to confirm the time and price.</p><Link to="/" className="underline">Back to Groomers</Link></section>
 return <div className="space-y-6">
  <Link to="/" className="text-indigo-700 font-bold text-sm">Back to Groomers</Link>
  <h1 className="text-3xl font-extrabold tracking-tight">Book an Appointment</h1>
  {loading?<p role="status">Checking availability…</p>:!s?<p role="alert">We couldn’t load the booking menu. <button className="underline" onClick={()=>location.reload()}>Try again</button></p>:!open?
  <div className="gp publicForm stack">
   <p className="rounded-xl bg-slate-50 text-slate-700 p-4" role="status">Online requests are paused. You can explore the options below. Your choices stay on this page.</p>
   <CustomerGroom browse s={s} dog={dog} choice={choice} change={(data,pref)=>{setDog({...dog,...data});pick(pref)}}/>
  </div>:<div className="gp publicForm">
   <fieldset disabled={busy}><Booking s={s} web date={day()}
   save={async(command,token)=>{
    if(busy)return false
    send(true);warn('')
    try{
     const {data,error}=await supabase.functions.invoke('parlour',{body:{mode:'web',command,token}})
     if(error||!data?.state){warn(data?.message||'We could not confirm your request. Please check with reception before trying again.');return false}
     finish(true);window.scrollTo(0,0);return true
    }catch{warn('Please check with reception before trying again.');return false}finally{send(false)}
   }}/></fieldset>
   {error&&<p role="alert" className="bad">{error}</p>}
  </div>}
 </div>
}
