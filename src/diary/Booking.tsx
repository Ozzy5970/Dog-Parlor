import {useState,useEffect} from 'react'
import {Plus,Trash2,CalendarDays} from 'lucide-react'
import {day,plus,slots,money,uid} from '../../supabase/functions/_shared/diary'
import type {Diary,Dog,Visit,Command} from '../../supabase/functions/_shared/diary'
import Turnstile from '../components/Turnstile'
import {demo} from './sample'
import {supabase} from '../lib/supabase'
export type Save=(c:Command,token?:string)=>Promise<boolean>
import {fields,nice} from './format'
const cuts=['Discuss with groomer','Same as last time','Summer cut','Trim & tidy','Breed style','Scissor cut','Wash & brush','No cut','Custom cut']
export function Times({s,web=false,date,setDate,ids,move}:{s:Diary,web?:boolean,date:string,setDate:(d:string)=>void,ids:string[],move?:Visit}){
 const [times,setTimes]=useState<string[]>([]),[problem,problemSet]=useState(''),[waiting,wait]=useState(true)
 const idList=ids.join(',')
 const moveId=move?.id,minutes=move?.mins
 const chosen=ids.every(Boolean)
 useEffect(()=>{
  const services=idList.split(',')
  const lens=minutes?[minutes]:services.map(x=>s.services.find(y=>y.id===x)?.mins||0)
  let live=true
  async function load(){
   wait(true);problemSet('')
   try{
    if(!date||!lens.every(Boolean)){setTimes([]);return}
    if(!web||demo)setTimes(slots(s,date,lens,web,Date.now(),moveId?[moveId]:[]))
    else{
     const {data,error}=await supabase.functions.invoke('parlour',{body:{mode:'web',date,services}})
     if(error||!data.times)throw Error()
     if(live)setTimes(data.times)
    }
   }catch{if(live)problemSet('Could not load times. Check your connection.')}
   finally{if(live)wait(false)}
  }
  void load()
  return ()=>{live=false}
 },[date,idList,s,web,minutes,moveId])
 return <div className="stack">
 <label>Appointment date<input required name="date" type="date" min={day()} max={plus(day(),s.advance)} value={date} onChange={e=>setDate(e.target.value)}/></label>
 <div className="line"><CalendarDays size={18}/><b>{date?nice(date):'Pick a date'}</b></div>
 {waiting?'Checking times…':problem||(!chosen?'Choose a service first.':times.length?<div className="times" key={date+idList}>{times.map(t=><label key={t}><input type="radio" name="time" value={t} required/><span>{t}</span></label>)}</div>:<div className="notice">No times available. {date&&date<plus(day(),s.advance)&&<button type="button" onClick={()=>setDate(plus(date,1))}>Try next day</button>}</div>)}
 </div>
}
export function Booking({s,web,date,save,previous}:{s:Diary,web:boolean,date:string,save:Save,previous?:Visit}){
 const blank:Dog={name:'',breed:'',care:'',service:'',pet:'',note:'',cut:cuts[0],size:'Small'}
 const [dogs,set]=useState<Dog[]>([previous?{...blank,name:previous.name,breed:previous.breed,size:['Small','Medium','Large'].find(x=>x.toLowerCase()===previous.size.toLowerCase())||'Small',service:s.services.some(x=>x.active&&x.id===previous.service)?previous.service:'',cut:previous.cut||cuts[0],pet:previous.pet,care:previous.care}:blank])
 const [transport,setTransport]=useState('None'),[token,verify]=useState(''),[attempt,retry]=useState(0)
 const [key]=useState(uid)
 const [when,setDate]=useState(()=>{
  const first=date>=day()?date:day()
  if(!demo&&web){
   const h=s.hours[new Date(first).getUTCDay()]
   if(h&&Date.parse(first+'T'+h[1]+':00+02:00')>Date.now()+3600000)return first
  }
  for(let n=0;n<8;n++){
   const d=plus(first,n)
   if(slots(s,d,[60],web,Date.now()).length||(!demo&&web&&n>0&&s.hours[new Date(d).getUTCDay()]))return d
  }
  return first
 })
 const update=(i:number,obj:Partial<Dog>)=>set(dogs.map((x,j)=>i===j?{...x,...obj}:x))
 return <form className="stack" onSubmit={async e=>{
 e.preventDefault()
 const submitted=fields(e.currentTarget)
 submitted.estimate=String(dogs.reduce((n,d)=>n+(s.services.find(x=>x.id===d.service)?.price||0),0))
 const ok=await save({action:web?'Request':'Book',key,fields:submitted,dogs},token)
 if(!ok){retry(x=>x+1);verify('')}
 }}>
 {demo&&<p className="hint">Practice only · use fictional details.</p>}
 <div className="two"><label>Full name<input name="client" defaultValue={previous?.client} required maxLength={100}/></label>
 <label>Mobile number<input name="phone" type="tel" defaultValue={previous?.phone} required maxLength={22}/></label></div>
 <label>Email (optional)<input name="email" type="email" defaultValue={previous?.email}/></label>
 {dogs.map((dog,i)=><div className="block stack" key={i}>
 <div className="between"><h3>{dog.name||'Dog '+(i+1)}</h3>{dogs.length>1&&<button type="button" onClick={()=>set(dogs.filter((_,j)=>j!==i))}><Trash2 size={16}/> Remove</button>}</div>
 <div className="two"><label>Dog’s name<input required maxLength={60} value={dog.name} onChange={e=>update(i,{name:e.target.value})}/></label>
 <label>Breed<input value={dog.breed} onChange={e=>update(i,{breed:e.target.value})}/></label></div>
 <div className="two"><label>Size<select value={dog.size} onChange={e=>update(i,{size:e.target.value,service:''})}>{['Small','Medium','Large'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Service<select required value={dog.service} onChange={e=>update(i,{service:e.target.value})}><option value="">Choose service</option>
 {s.services.filter(x=>x.active&&['','All',dog.size].includes(x.size)).map(x=><option key={x.id} value={x.id}>{x.name} · {money(x.price)}</option>)}</select></label></div>
 <label>Cut<select value={dog.cut} onChange={e=>update(i,{cut:e.target.value})}>{cuts.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Instructions for the groomer {dog.cut==='Custom cut'?'':'(optional)'}<textarea required={dog.cut==='Custom cut'} value={dog.note} placeholder="Previous cut, coat, likes and dislikes…" onChange={e=>update(i,{note:e.target.value})}/></label>
 <label>Allergies, health or handling concerns<select required value={dog.care==='None reported'||dog.care==='Unknown'?dog.care:dog.care?'Yes':''} onChange={e=>update(i,{care:e.target.value==='Yes'?' ':e.target.value})}><option value="">Please choose</option><option>None reported</option><option>Yes</option><option value="Unknown">Discuss at drop-off</option></select></label>
 {dog.care&&!['None reported','Unknown'].includes(dog.care)&&<label>Care details<textarea required value={dog.care} onChange={e=>update(i,{care:e.target.value||' '})}/></label>}
 </div>)}
 {dogs.length<5&&<button type="button" onClick={()=>set([...dogs,blank])}><Plus/>Add another dog</button>}
 <label>Transport<select value={transport} name="transport" onChange={e=>setTransport(e.target.value)}><option value="None">I’ll drop off and collect</option><option value="Collect">Collect from home</option><option value="Deliver">Deliver home</option><option value="Both">Collect and deliver</option></select></label>
 {transport!=='None'&&<label>Address and preferred time · subject to confirmation<textarea required name="address" defaultValue={previous?.address}/></label>}
 <Times s={s} web={web} date={when} setDate={setDate} ids={dogs.map(x=>x.service)}/>
 <div className="between"><b>Service estimate</b><b>{money(dogs.reduce((n,d)=>n+(s.services.find(x=>x.id===d.service)?.price||0),0))}</b></div>
 {web&&<p className="hint">Allow at least {s.notice} minutes’ notice. We’ll confirm the time, any transport fees and extras with you. A request is not a confirmed booking.</p>}
 {web&&!demo&&<Turnstile key={attempt} sitekey={import.meta.env.VITE_TURNSTILE_SITE_KEY||''} onVerify={verify} onExpire={()=>verify('')}/>}
 <button className="primary" disabled={web&&!demo&&!token}>{web?'Request appointment':'Save booking'}</button>
 </form>
}
