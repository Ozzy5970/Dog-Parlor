import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {CheckCircle2,Scissors} from 'lucide-react'
import {Booking} from '../diary/Booking'
import {supabase} from '../lib/supabase'
import {day,money,pausedNow} from '../../supabase/functions/_shared/diary'
import type {Diary} from '../../supabase/functions/_shared/diary'

const sizes=['Small','Medium','Large']
const styles=[
 ['Summer cut','A short, even cut all over, with tidy feet and a hygiene trim.'],
 ['Trim & tidy','Keep more length and neaten the face, feet and under the tail.'],
 ['Light trim','A light scissor trim to take off the long ends and keep the shape.'],
 ['Typical breed groom','Shape the coat to suit your dog’s breed and your preferred length.'],
 ['Half length','Leave about half of the current coat length.'],
 ['Scissor cut all over','Shape the whole coat with scissors for a softer finish.'],
 ['Same as last time','Ask us to repeat the last groom on file.'],
 ['Discuss with groomer','Talk through the options with us before we start.']
]
const basics=[
 ['Wash & blow dry','A wash, blow dry and brush without a haircut.'],
 ['Nail clipping','Just a nail trim, without a wash or haircut.']
]
const picks=[...styles,...basics]
const input='px-5 py-3 rounded-xl text-sm font-bold border transition-colors cursor-pointer '
const selected='border-indigo-600 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-600'
const idle='border-slate-200 bg-white text-slate-800 hover:border-indigo-300'
export default function Choose({home=false}:{home?:boolean}){
 const params=new URLSearchParams(location.search)
 const [size,setSize]=useState(()=>!home&&sizes.includes(params.get('size')||'')?params.get('size')!:'')
 const [choice,pick]=useState(()=>!home&&size?picks.findIndex(x=>x[0]===params.get('style')):-1)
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
 const basic=choice>=styles.length
 const match=(i:number)=>s?.services.find(x=>x.active&&['','All',size].includes(x.size)&&
  (i<styles.length?/full groom/i:i===styles.length?/wash/i:/nail/i).test(x.name))
 const service=match(choice)
 const selectedStyle=picks[choice]?.[0]
 function card([name,description]:string[],i:number){
  const item=match(i)
  return <button type="button" key={name} aria-pressed={choice===i} onClick={()=>pick(i)}
   className={'text-left rounded-2xl shadow-xs p-5 border transition-all hover:shadow-md cursor-pointer '+(choice===i?selected:idle)}>
   <span className="flex justify-between items-center font-extrabold text-sm gap-2">{name}
    {choice===i?<CheckCircle2 size={19} className="text-indigo-600"/>:open&&item?<span>{money(item.price)}</span>:null}
   </span>
   <span className="block mt-2 text-sm leading-relaxed text-slate-700 font-medium">{description}</span>
  </button>
 }
 if(done)return <section className="py-12 text-center space-y-5"><CheckCircle2 className="mx-auto text-indigo-600" size={42}/><h1 className="font-bold text-3xl">Request received</h1><p>We’ll contact you to confirm the time and price.</p><Link to="/" className="underline">Back to Groomers</Link></section>
 return <div className="space-y-6" id="services">
  {!home&&<><Link to="/" className="text-indigo-700 font-bold text-sm">← Groomers Dog Parlour</Link><h1 className="text-3xl font-extrabold tracking-tight">Choose a groom</h1></>}
  <fieldset disabled={busy} className="space-y-5">
   <legend className="font-extrabold text-slate-900 mb-3">How big is your dog?</legend>
   <div className="grid grid-cols-3 gap-2">{sizes.map(x=><button key={x} type="button" className={input+' px-1 '+(x===size?selected:idle)} aria-pressed={size===x} onClick={()=>{setSize(x);warn('')}}>{x}</button>)}</div>
   <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs">
    <h3 className="text-lg font-extrabold flex gap-2 items-center"><Scissors className="text-indigo-600" size={21}/> Full groom</h3>
    <p className="mt-1 text-sm font-semibold text-slate-700">Includes a wash, blow dry, brush, nail trim and your choice of cut.</p>
    {size&&<><div className="grid sm:grid-cols-2 gap-3 mt-5">{styles.slice(0,4).map(card)}</div>
    <details className="mt-4" open={choice>=4&&!basic||undefined}><summary className="font-bold text-sm text-indigo-700 cursor-pointer">More cut options</summary>
      <div className="grid sm:grid-cols-2 gap-3 mt-3">{styles.slice(4).map((x,i)=>card(x,i+4))}</div></details></>}
   </div>
   <h3 className="text-lg font-extrabold">Just the basics</h3>
   {size?<div className="grid sm:grid-cols-2 gap-3">{basics.map((x,i)=>card(x,styles.length+i))}</div>:<p className="text-sm font-semibold">Choose a size above to see the cuts, wash and blow dry, or nail clipping.</p>}
  </fieldset>
  {!loading&&!open&&<p className="text-sm font-semibold bg-slate-50 border border-slate-200 p-4 rounded-xl" role="status">Online requests are temporarily paused. Please arrange your visit and confirm the price directly with the parlour.</p>}
  {size&&choice>=0&&<div className="flex items-center flex-wrap gap-3 justify-between">
   <strong className="text-sm">{size} dog · {selectedStyle}{open&&service?' · '+money(service.price):''}</strong>
   {home&&open&&service&&<Link className="bg-indigo-600 text-white rounded-xl px-5 py-3 font-bold text-sm" to={'/book?'+new URLSearchParams({size,style:selectedStyle})}>Continue booking</Link>}
   {open&&!service&&<p role="alert">Please check availability with the parlour for this service.</p>}
  </div>}
  {!home&&open&&s&&service&&size&&choice>=0&&<div className="gp publicForm">
   <fieldset disabled={busy}><Booking s={s} web date={day()} initial={{size,service:service.id,cut:basic?'No cut':selectedStyle}}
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
