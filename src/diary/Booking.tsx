import {useState,useEffect} from 'react'
import {Plus,Trash2,CalendarDays} from 'lucide-react'
import {day,plus,slots,money,uid,options,preset,quote,holds,at} from '../../supabase/functions/_shared/diary'
import type {Diary,Dog,Visit,Command} from '../../supabase/functions/_shared/diary'
import Turnstile from '../components/Turnstile'
import {demo} from './sample'
import {supabase} from '../lib/supabase'
export type Save=(c:Command,token?:string)=>Promise<boolean>
import {fields,nice} from './format'
const cuts=['Discuss with groomer','Same as last time','Summer cut','Trim & tidy','Breed style','Scissor cut','Wash & brush','No cut','Custom cut']
export function DayCheck({s,date,skip}:{s:Diary,date:string,skip:string[]}){
 const [now]=useState(Date.now)
 const list=s.visits.flatMap(x=>x.original?[x,{...x,...x.original,id:x.id+'-held',status:'Booked' as const,proposed:false}]:[x]).filter(x=>x.date===date&&!skip.includes(x.id)&&(['Booked','Here','Ready','With driver'].includes(x.status)||holds(x,now))).sort((a,b)=>a.time.localeCompare(b.time))
 const h=s.hours[new Date(date+'T12:00Z').getUTCDay()]
 const blocks=s.blocks.filter(x=>Date.parse(x.from)<at(plus(date,1))&&Date.parse(x.to)>at(date))
 return <details><summary><CalendarDays size={18}/>View {nice(date)} · {list.length} other {list.length===1?'dog':'dogs'}</summary>
 <p>{h?h.join(' – '):'Closed'} · Up to {s.limit} dogs at a time</p>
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
function ServicePicker({s,dog,change}:{s:Diary,dog:Dog,change:(patch:Partial<Dog>)=>void}){
 const sv=s.services.find(x=>x.id===dog.service)
 const [show,set]=useState(false)
 const included=sv?preset(s,sv,dog.cut):[]
 const picked=(dog.extras||'').split(',').filter(Boolean)
 const on=(id:string)=>included.includes(id)||picked.includes(id)
 const sorted=options(s).sort((a,b)=>Number(on(b.id))-Number(on(a.id)))
 const packages=s.services.filter(x=>x.active&&['','All',dog.size].includes(x.size)).sort((a,b)=>Number(b.id===dog.service)-Number(a.id===dog.service))
 return <div className="stack">
 <button className="between packageToggle" type="button" onClick={()=>set(!show)}><b>{sv?sv.name:'Services & prices'}</b>{sv&&money(quote(s,sv,dog).price)}<span>{show?'−':'+'}</span></button>
 {!show&&sv&&<small>{quote(s,sv,dog).lines.slice(1).map(x=>x.name+(x.amount?' +'+money(x.amount):'')).join(' · ')}</small>}
 {show&&<>
 <div className="cards">{packages.map(x=><button key={x.id} type="button" className={x.id===dog.service?'selected':''} aria-pressed={x.id===dog.service} onClick={()=>{if(x.id!==dog.service)change({service:x.id,extras:'',cut:/wash|nail/i.test(x.name)?'No cut':cuts[0]})}}><b>{x.name}</b><strong>{money(x.price)}</strong><small>{x.mins} min</small></button>)}</div>
 {sv&&<>
 {/full groom/i.test(sv.name)&&<div className="two">{['Summer cut','Trim & tidy'].map(c=><button type="button" key={c} className={dog.cut===c?'selected':''} onClick={()=>change({cut:c,extras:picked.filter(id=>!preset(s,sv,c).includes(id)).join(',')})}>{c}</button>)}</div>}
 <b>Included & optional services</b>
 <div className="cards compact">{sorted.filter(x=>!x.name.startsWith('Blade')&&!['Summer cut','Trim & tidy','Discuss cut','Breed groom','Scissor cut all over'].includes(x.name)).map(x=>{
 const base=included.includes(x.id),selected=on(x.id)
 return <button key={x.id} type="button" aria-pressed={selected} disabled={base||x.price===null} className={selected?'selected':''} onClick={()=>change({extras:(selected?picked.filter(id=>id!==x.id):[...picked,x.id]).join(',')})}><b>{selected?'✓ ':''}{x.name}</b><small>{base?'Included':x.price===null?'Ask owner':x.price?'+'+money(x.price):'No extra fee'}</small></button>
 })}</div>
 <button type="button" className="primary" onClick={()=>set(false)}>Done · {money(quote(s,sv,dog).price)}</button>
 </>}</>}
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
 const changed=dogs.some(d=>d.service&&(!s.services.some(x=>x.active&&x.id===d.service)||(d.extras||'').split(',').filter(Boolean).some(id=>!options(s).some(x=>x.id===id&&x.price!==null))))
 const estimate=changed?0:dogs.reduce((n,d)=>{const svc=s.services.find(x=>x.id===d.service);return n+(svc?quote(s,svc,d).price:0)},0)
 const update=(i:number,obj:Partial<Dog>)=>set(dogs.map((x,j)=>i===j?{...x,...obj}:x))
 if(changed)return <p role="alert">The price list has changed. Reopen the booking to review the new prices.</p>
 return <form className="stack" onSubmit={async e=>{
 e.preventDefault()
 const submitted=fields(e.currentTarget)
 submitted.estimate=String(estimate)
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
 <div className={web?'two':'stack'}><label>Size<select value={dog.size} onChange={e=>update(i,{size:e.target.value,service:'',extras:'',cut:cuts[0]})}>{['Small','Medium','Large'].map(x=><option key={x}>{x}</option>)}</select></label>
 {web?<label>Service<select required value={dog.service} onChange={e=>update(i,{service:e.target.value,cut:cuts[0]})}><option value="">Choose service</option>
 {s.services.filter(x=>x.active&&['','All',dog.size].includes(x.size)).map(x=><option key={x.id} value={x.id}>{x.name} · {money(x.price)}</option>)}</select></label>:<ServicePicker s={s} dog={dog} change={obj=>update(i,obj)}/>}</div>
 <label>Cut<select value={dog.cut} onChange={e=>{const sv=s.services.find(x=>x.id===dog.service);update(i,{cut:e.target.value,extras:(dog.extras||'').split(',').filter(id=>!sv||!preset(s,sv,e.target.value).includes(id)).join(',')})}}>{cuts.filter(x=>!/wash|nail/i.test(s.services.find(v=>v.id===dog.service)?.name||'')||[cuts[0],'No cut','Wash & brush','Custom cut'].includes(x)).map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Instructions for the groomer {dog.cut==='Custom cut'?'':'(optional)'}<textarea required={dog.cut==='Custom cut'} value={dog.note} placeholder="Previous cut, coat, likes and dislikes…" onChange={e=>update(i,{note:e.target.value})}/></label>
 <label>Allergies, health or handling concerns<select required value={dog.care==='None reported'||dog.care==='Unknown'?dog.care:dog.care?'Yes':''} onChange={e=>update(i,{care:e.target.value==='Yes'?' ':e.target.value})}><option value="">Please choose</option><option>None reported</option><option>Yes</option><option value="Unknown">Discuss at drop-off</option></select></label>
 {dog.care&&!['None reported','Unknown'].includes(dog.care)&&<label>Care details<textarea required value={dog.care} onChange={e=>update(i,{care:e.target.value||' '})}/></label>}
 </div>)}
 {dogs.length<5&&<button type="button" onClick={()=>set([...dogs,blank])}><Plus/>Add another dog</button>}
 <label>Transport<select value={transport} name="transport" onChange={e=>setTransport(e.target.value)}><option value="None">I’ll drop off and collect</option><option value="Collect">Collect from home</option><option value="Deliver">Deliver home</option><option value="Both">Collect and deliver</option></select></label>
 {transport!=='None'&&<label>Address and preferred time · subject to confirmation<textarea required name="address" defaultValue={previous?.address}/></label>}
 <Times s={s} web={web} date={when} setDate={setDate} ids={dogs.map(x=>x.service)}/>
 <div className="between"><b>Service estimate</b><b>{money(estimate)}</b></div>
 {web&&<p className="hint">Allow at least {s.notice} minutes’ notice. We’ll confirm the time, any transport fees and extras with you. A request is not a confirmed booking.</p>}
 {web&&!demo&&<Turnstile key={attempt} sitekey={import.meta.env.VITE_TURNSTILE_SITE_KEY||''} onVerify={verify} onExpire={()=>verify('')}/>}
 <button className="primary" disabled={dogs.some(d=>!d.service)||(web&&!demo&&!token)}>{web?'Request appointment':'Save booking'}</button>
 </form>
}
