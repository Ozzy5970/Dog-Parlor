import {CustomerGroom} from './CustomerGroom'
import type {Preference} from './CustomerGroom'
import {PrivacyLink} from '../pages/Privacy'
import {useState,useEffect} from 'react'
import {Plus,Trash2,CalendarDays} from 'lucide-react'
import {day,plus,slots,money,uid,options,preset,holds,at} from '../../supabase/functions/_shared/diary'
import type {Diary,Dog,Visit,Command} from '../../supabase/functions/_shared/diary'
import Turnstile from '../components/Turnstile'
import {Questions,Plan} from './Grooming'
import {demo} from './runtime'
import {supabase} from '../lib/supabase'
export type Save=(c:Command,token?:string)=>Promise<boolean>
import {fields,nice} from './format'
const cuts=['Discuss with groomer','Same as last time','Summer cut','Trim & tidy','Light trim','Half length','Typical breed groom','Scissor cut all over','Custom cut']
const serviceName=(name:string)=>name.replace(/^(?:small|medium|large|big) dog full groom$/i,'Full groom')
const description:Record<string,string>={'Summer cut':'Short all over with tidy feet and a hygiene trim.','Trim & tidy':'Keep the length and neaten the face, feet and under the tail.','Light trim':'Just a little off the ends.','Half length':'Leave about half the current length.'}
export function DayCheck({s,date,skip}:{s:Diary,date:string,skip:string[]}){
 const now=Date.now()
 const list=s.visits.filter(x=>!skip.includes(x.id)).flatMap(x=>x.original&&holds(x,now)?[x,{...x,...x.original,id:x.id+'-held',status:'Booked' as const,proposed:false}]:[x.original?{...x,...x.original,status:'Booked' as const}:x]).filter(x=>x.date===date&&(['Booked','Here','Ready','With driver'].includes(x.status)||holds(x,now))).sort((a,b)=>a.time.localeCompare(b.time))
 const blocks=s.blocks.filter(x=>Date.parse(x.from)<at(plus(date,1))&&Date.parse(x.to)>at(date))
 if(!list.length)return <small>0 other dogs</small>
 return <details><summary><CalendarDays size={18}/>View {nice(date)} · {list.length} other {list.length===1?'dog':'dogs'}</summary>
 {blocks.length>0&&<p>There are blocked times on this date.</p>}
 {list.map(x=><div className="between attendance" key={x.id}><b>{x.time} · {x.name}</b><span>{x.mins} min · {x.proposed?'Awaiting reply':x.status}</span></div>)}
 </details>
}
export function Times({s,web=false,date,setDate,ids,move}:{s:Diary,web?:boolean,date:string,setDate:(d:string)=>void,ids:string[],move?:Visit}){
 const [times,setTimes]=useState<string[]>([]),[problem,problemSet]=useState(''),[waiting,wait]=useState(true)
 const idList=ids.join(',')
 const moveId=move?.id,minutes=move?.mins
 const [manual,override]=useState(false)
 const group=move?.status==='Request'?move.group:undefined
 const hours=date&&s.hours[new Date(date+'T12:00Z').getUTCDay()]
 const chosen=ids.every(Boolean)
 useEffect(()=>{
  const services=idList.split(',')
  const batch=group?s.visits.filter(x=>x.status==='Request'&&x.group===group):[]
  const lens=batch.length?batch.map(x=>x.mins):minutes?[minutes]:services.map(x=>s.services.find(y=>y.id===x)?.mins||0)
  let live=true
  async function load(){
   wait(true);problemSet('')
   try{
    if(!date||!lens.every(Boolean)){setTimes([]);return}
    if(!web||demo)setTimes(slots(s,date,lens,web,Date.now(),batch.length?batch.map(x=>x.id):moveId?[moveId]:[]))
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
 },[date,idList,s,web,minutes,moveId,group])
 return <div className="stack">
 <label>Appointment date<input required name="date" type="date" min={day()} max={plus(day(),web?s.advance:365)} value={date} onChange={e=>{setDate(e.target.value);override(false)}}/></label>
 {!web&&date&&<DayCheck s={s} date={date} skip={group?s.visits.filter(x=>x.group===group).map(x=>x.id):move?[move.id]:[]}/>}
 {!manual&&(waiting?'Checking times…':problem||(!chosen?'Choose a service first.':times.length?<><b>Appointment time</b><div className="times" key={date+idList}>{times.map(t=><label key={t}><input type="radio" name="time" value={t} required disabled={!!move&&move.date===date&&move.time===t}/><span>{t}</span></label>)}</div></>:<div className="notice">{!date?'Choose a date':!hours?'Closed on '+nice(date)+'.':'No available times for this service.'} {date&&date<plus(day(),s.advance)&&<button type="button" onClick={()=>setDate(plus(date,1))}>Try next day</button>}</div>))}
 {!web&&date&&chosen&&<button type="button" onClick={()=>override(!manual)}>{manual?'Show suggested times':'Choose another time manually'}</button>}
 {manual&&!web&&<><p className="notice">This overrides opening hours, closures and booking limits. Check the day first.</p><input type="hidden" name="override" value="yes"/><label>Appointment time<input type="time" name="time" required/></label><label>Reason to override<input name="overrideReason" required maxLength={120}/></label></>}
 </div>
}
function ServicePicker({s,dog,change,web}:{s:Diary,dog:Dog,change:(patch:Partial<Dog>)=>void,web:boolean}){
 const sv=s.services.find(x=>x.id===dog.service)
 const services=s.services.filter(x=>x.active&&['','All',dog.size].includes(x.size))
 const basic=sv&&/wash|nail/i.test(sv.name)&&!/full groom/i.test(sv.name)
 const included=sv?options(s).filter(x=>preset(s,sv).includes(x.id)&&!x.name.startsWith('Blade')).map(x=>x.name):[]
 const select=(id:string)=>change({plan:'',service:id,cut:/wash|nail/i.test(s.services.find(x=>x.id===id)?.name||'')?'No cut':cuts[0]})
 return <>
 {web?<label>Service<select required value={dog.service} onChange={e=>select(e.target.value)}><option value="">Choose a service</option>
 {services.map(x=><option key={x.id} value={x.id}>{x.name} · {money(x.price)}</option>)}</select></label>:
 <div className="cards">{services.map(x=><button key={x.id} type="button" className={x.id===dog.service?'selected':''} aria-pressed={x.id===dog.service} onClick={()=>{if(x.id!==dog.service)select(x.id)}}><b>{serviceName(x.name)}</b><strong>{money(x.price)}</strong><small>{x.mins} min</small></button>)}</div>}
 {sv&&!basic&&<label>Cut<select value={dog.cut} onChange={e=>change({plan:'',cut:e.target.value})}>{[...new Set([...cuts,dog.cut])].filter(Boolean).map(x=><option key={x}>{x}</option>)}</select></label>}
 {sv&&!basic&&<div className="includedNote">{description[dog.cut]} {included.length>0&&<span>Included · {included.map(x=>x==='Nails'?'Nail trim':x).join(', ')}</span>}</div>}
 </>
}
export function Booking({s,web,date,save,previous}:{s:Diary,web:boolean,date:string,save:Save,previous?:Visit}){
 const [choices,changeChoices]=useState<Preference[]>([{style:'',items:[]}])
 const blank:Dog={name:'',breed:'',care:'',service:'',pet:'',note:'',cut:web?'':cuts[0],size:web?'':'Small'}
 const [dogs,set]=useState<Dog[]>([previous?{...blank,name:previous.name,breed:previous.breed,size:['Small','Medium','Large'].find(x=>x.toLowerCase()===previous.size.toLowerCase())||'Small',service:s.services.some(x=>x.active&&x.id===previous.service)?previous.service:'',cut:previous.cut||cuts[0],pet:previous.pet,behaviour:previous.temper||previous.behaviour,care:previous.care}:blank])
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
 const changed=dogs.some(d=>d.service&&!s.services.some(x=>x.active&&x.id===d.service))
 const estimate=dogs.reduce((n,d)=>n+(s.services.find(x=>x.id===d.service)?.price||0),0)
 const update=(i:number,obj:Partial<Dog>)=>set(dogs.map((x,j)=>i===j?{...x,...obj}:x))
 if(changed)return <p role="alert">The price list has changed. Reopen the booking to review the new prices.</p>
 const contact=<>
 <div className="two"><label>Full name<input name="client" defaultValue={previous?.client} required maxLength={100}/></label>
 <label>Mobile number<input name="phone" type="tel" defaultValue={previous?.phone} required maxLength={22}/></label></div>
 <label>Email (optional)<input name="email" type="email" maxLength={254} defaultValue={previous?.email}/></label>
 </>
 return <form autoComplete={web?'on':'off'} className="stack" onSubmit={async e=>{
 e.preventDefault()
 // Only appointment fields leave the form. Each dog's answers travel in dogs.
 const form=fields(e.currentTarget)
 const keys=['client','phone','email','transport','date','time']
 if(transport!=='None')keys.push('address')
 if(!web&&form.override==='yes')keys.push('override','overrideReason')
 const submitted=Object.fromEntries(keys.map(key=>[key,form[key]??'']))
 submitted.estimate=String(estimate)
 if(web&&dogs.some(d=>!d.service||!d.size||!d.breed.trim()||!d.coatReport))return
 const ok=await save({action:web?'Request':'Book',key,fields:submitted,dogs},token)
 if(!ok){retry(x=>x+1);verify('')}
 }}>
 {demo&&<p className="hint">Practice only · use fictional details.</p>}
 {web?<><h2>{dogs.length===1?'About your dog':'About your dogs'}</h2><div className="collectionNote"><p>We use your details to arrange the visit, contact you by phone or WhatsApp and keep your dog’s grooming record. Only include health information about your dog.</p><PrivacyLink/></div></>:<PrivacyLink label="Customer privacy notice"/>}
 {!web&&contact}
 {dogs.map((dog,i)=><div className={web?'publicDog stack':'block stack'} key={i}>
 {dogs.length>1&&<div className="between"><h3>Dog {i+1}</h3>{<button type="button" onClick={()=>{set(dogs.filter((_,j)=>j!==i));changeChoices(choices.filter((_,j)=>j!==i))}}><Trash2 size={16}/> Remove</button>}</div>}
 <div className={web?"stack":"two"}><label>Dog’s name<input required maxLength={60} value={dog.name} onChange={e=>update(i,{name:e.target.value})}/></label>
 {!web&&<label>Breed<input required value={dog.breed} onChange={e=>update(i,{breed:e.target.value})}/></label>}</div>
 {web?<CustomerGroom s={s} dog={dog} choice={choices[i]} change={(data,choice)=>{update(i,data);changeChoices(choices.map((x,j)=>i===j?choice:x))}}/>:<div className="stack"><label>Size<select required value={dog.size} onChange={e=>{
  const size=e.target.value,current=s.services.find(x=>x.id===dog.service)
  const match=current&&s.services.find(x=>x.active&&['','All',size].includes(x.size)&&serviceName(x.name)===serviceName(current.name))
  update(i,{size,plan:'',service:match?.id||'',extras:'',cut:match?dog.cut:cuts[0]})
 }}>{web&&<option value="">Select size</option>}{['Small','Medium','Large'].map(x=><option key={x}>{x}</option>)}</select></label>
 {dog.size&&<ServicePicker s={s} web={web} dog={dog} change={obj=>update(i,obj)}/>}</div>}
 {!web&&<Plan dog={dog} s={s} change={obj=>update(i,obj)}/>}
 <Questions dog={dog} online={web} change={obj=>update(i,obj)}/>
 <label>Instructions for the groomer {dog.cut==='Custom cut'?'':'(optional)'}<textarea required={dog.cut==='Custom cut'} value={dog.note} placeholder="Please leave the tail and paws fluffy…" onChange={e=>update(i,{note:e.target.value})}/></label>
 <label>Medical conditions, allergies or handling concerns<select required value={dog.care==='None reported'||dog.care==='Unknown'?dog.care:dog.care?'Yes':''} onChange={e=>update(i,{care:e.target.value==='Yes'?' ':e.target.value})}><option value="">Please choose</option><option>None reported</option><option>Yes</option><option value="Unknown">Discuss at drop-off</option></select></label>
 {dog.care&&!['None reported','Unknown'].includes(dog.care)&&<label>Care details<textarea required maxLength={650} value={dog.care} onChange={e=>update(i,{care:e.target.value||' '})}/></label>}
 </div>)}
 {dogs.length<5&&<button type="button" onClick={()=>{set([...dogs,blank]);changeChoices([...choices,{style:'',items:[]}])}}><Plus/>Add another dog</button>}
 {web&&<><h2>Your details</h2>{contact}</>}
 {web&&<h2>Your visit</h2>}
 <label>Transport<select value={transport} name="transport" onChange={e=>setTransport(e.target.value)}><option value="None">{web?'I’ll drop off and collect':'Drop and collect'}</option><option value="Collect">Collect from home</option><option value="Deliver">Deliver home</option><option value="Both">Collect and deliver</option></select></label>
 {transport!=='None'&&<label>Address and preferred time · subject to confirmation<textarea required maxLength={320} name="address" defaultValue={previous?.address}/></label>}
 <Times s={s} web={web} date={when} setDate={setDate} ids={dogs.map(x=>x.service)}/>
 {dogs.every(x=>x.service)&&<div className="between"><b>Service estimate</b><b>{money(estimate)}</b></div>}
 {web&&<p className="hint">Allow at least {s.notice} minutes’ notice. We’ll confirm the time, any transport fees and extras with you. A request is not a confirmed booking.</p>}
 {web&&!demo&&<Turnstile key={attempt} sitekey={import.meta.env.VITE_TURNSTILE_SITE_KEY||''} onVerify={verify} onExpire={()=>verify('')}/>}
 <button className="primary" disabled={dogs.some(d=>!d.service)||(web&&!demo&&!token)}>{web?'Request appointment':'Save booking'}</button>
 </form>
}
