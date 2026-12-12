import {useEffect,useRef,useState} from 'react'
import type {ReactNode} from 'react'
import {BookOpen,Users,Clock3,Ellipsis,Plus,CalendarDays,ChevronLeft,ChevronRight,X,Search,Check,MessageCircle,Bell,Phone,TriangleAlert,Truck,Scissors,Wallet,Settings,ChartColumn,Globe,LogOut,RotateCcw,UserRound,Volume2,PawPrint} from 'lucide-react'
import {active,familyBalances,apply,at,day,holds,local,money,plus,report,stamp,tel,total,uid} from '../../supabase/functions/_shared/diary'
import type {Actor,Command,Diary,Fields,Visit} from '../../supabase/functions/_shared/diary'
import {supabase} from '../lib/supabase'
import {demo,people,guest,cache,fromCache} from './sample'
import {Booking,Times} from './Booking'
import {fields,nice} from './format'
import Dog from './Dog'
import './styles.css'

const iconSize=20
const audio={ctx:null as AudioContext|null}
function beep(test=false){
 try{
  if(!test&&!audio.ctx)return
  const ctx=audio.ctx??=new AudioContext()
  void ctx.resume()
  for(const [i,hz] of [660,880].entries()){
   const o=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+i*.18
   o.frequency.value=hz;gain.gain.setValueAtTime(.12,t);gain.gain.exponentialRampToValueAtTime(.001,t+.32)
   o.connect(gain).connect(ctx.destination);o.start(t);o.stop(t+.34)
  }
 }catch{/* visible requests remain available */}
}
function Brand(){return <div className="brand"><Dog large breed="retriever"/><div>Groomers<small>Dog Parlour</small></div></div>}
function Calendar({date,pick,s}:{date:string,pick:(v:string)=>void,s:Diary}){
 const first=date.slice(0,7)+'-01'
 const shift=(new Date(first).getUTCDay()+6)%7
 const next=plus(first,32).slice(0,7)+'-01'
 return <section className="paper calendar">
 <div className="between"><h3>{new Date(first).toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h3>
 <div><button className="bare" aria-label="Previous month" onClick={()=>pick(plus(first,-1))}><ChevronLeft/></button><button className="bare" aria-label="Next month" onClick={()=>pick(next)}><ChevronRight/></button></div></div>
 <div className="month">{'MTWTFSS'.split('').map((x,i)=><small key={i}>{x}</small>)}
 {Array.from({length:42},(_,i)=>plus(first,i-shift)).filter((_,i)=>i<35||plus(first,35-shift)<next).map(x=>
 <button key={x} aria-label={nice(x,true)} aria-pressed={x===date} className={(x===date?'chosen':x===day()?'current':x<first||x>=next?'dim':'')+(s.visits.some(v=>v.date===x&&['Booked','Request','Here','Ready'].includes(v.status))?' dot':'')} onClick={()=>pick(x)}>{+x.slice(-2)}</button>)}</div></section>
}
function Modal({title,children,close,error,busy}:{title:string,children:ReactNode,close:()=>void,error:string,busy:boolean}){
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{if(error)dialog.current?.scrollTo(0,0)},[error])
 useEffect(()=>{const d=dialog.current!;d.showModal();return ()=>d.close()},[])
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)close()}} aria-label={title} className="panel">
 <div className="between panelTop"><h2>{title}</h2><button aria-label="Close" className="bare" disabled={busy} onClick={close}><X/></button></div>
 {error&&<div className="bad" role="alert">{error}</div>}
 <fieldset className="panelBody" disabled={busy}>{children}</fieldset>
 </dialog>
}
function Summary({v,s}:{v:Visit,s:Diary}){
 const {price,paid,due}=total(s,v)
 return <><div className="line"><Dog breed={v.breed}/><div><h3>{v.name} · {v.breed||v.size}</h3><p>{v.client} · {v.phone}</p></div></div>
 <div className="block stack"><b>{nice(v.date)} at {v.time} · {v.title}</b>
 <p>{[v.cut,v.note].filter(Boolean).join(' · ')||'Discuss the cut at drop-off'}</p>
 <p className={v.care!=='None reported'?'warning':''}>Care · {v.care}</p>
 {v.transport!=='None'&&<p>Transport · {v.transport} · {v.address} {v.driver}</p>}
 {v.done&&<p>Completed by {v.groomer} · {[v.done,v.coat,v.temper,v.products].filter(Boolean).join(' · ')}</p>}
 {v.reason&&<p>{v.status} · {v.reason}</p>}
 {v.collector&&<p>Handed to {v.collector}</p>}
 {v.legacy?<b>Historic price unverified</b>:<div className="between"><span>{money(price)} agreed</span><span>{money(paid)} paid</span><b>{money(Math.abs(due))} {due<0?'credit':'due'}</b></div>}
 </div></>
}
function Work({v,actor}:{v:Visit,actor:Actor}){
 return <><label>Work completed<textarea required name="done" defaultValue={[v.title,v.cut].filter(x=>x&&!['Discuss with groomer','Same as last time'].includes(x)).join(' · ')}/></label>
 <label>Groomer<input required name="groomer" defaultValue={actor.name}/></label>
 <details><summary>Coat, behaviour, blades & products</summary><div className="stack">
 <div className="two"><label>Coat<select name="coat"><option value="">Unrecorded</option><option>Good</option><option>Fair</option><option>Matted</option></select></label><label>Behaviour<select name="temper"><option value="">Unrecorded</option><option>Relaxed</option><option>Nervous</option></select></label></div>
 <label>Blade, shampoo, dip, nails, glands, ears or omissions<textarea name="products" placeholder="e.g. #5 body, scissor feet, own shampoo"/></label></div></details>
 <label className="tick"><input name="checked" type="checkbox" value="yes" required/>I’ve checked the care notes and actual work.</label></>
}
function Amount({value,label='Amount in rand'}:{value?:number,label?:string}){return <label>{label}<input required type="number" step=".01" min="0" name="amount" defaultValue={value===undefined?'':(value/100).toFixed(2)}/></label>}
function Why({required=true}:{required?:boolean}){return <label>Reason {required?'':'(if needed)'}<input name="reason" required={required}/></label>}
function Settlement({balance,owner,canTake}:{balance:number,owner:boolean,canTake:boolean}){
 const [exception,chooseException]=useState(!canTake)
 if(!canTake&&!owner)return <p>Ask the owner to resolve the balance or historic price.</p>
 return <>
 {canTake&&<label>Settle {money(balance)} at handover<select name="settle" required defaultValue="" onChange={e=>chooseException(e.target.value==='Exception')}>
 <option value="">Choose payment method</option><option>Cash</option><option>Card</option><option>EFT</option>
 {owner&&<option value="Exception">Owner exception</option>}</select></label>}
 {exception?<><p>Record why this balance is unresolved.</p><Why/></>:<label className="tick"><input type="checkbox" name="paid" value="yes" required/>I’ve verified payment of {money(balance)}.</label>}
 </>
}
const kinds=['Payment','Refund','Extra','Discount','Expense','Float','Close','Reopen','Quote']
export default function Parlour({account,logout,web=false}:{account?:Actor,logout?:()=>Promise<void>,web?:boolean}){
 const [person,setPerson]=useState(0),actor=account||(web?guest:people[person]),owner=actor.role==='owner'
 const [s,put]=useState<Diary|null>(()=>demo?fromCache():null)
 const [date,pick]=useState(day),[page,show]=useState(web?(location.pathname==='/book'?'Request appointment':'Website'):'')
 const [id,select]=useState(''),[query,search]=useState(''),[error,warn]=useState(''),[offline,down]=useState(false)
 const [toast,say]=useState(''),[filter,filterBy]=useState('All'),[busy,wait]=useState(false),[now,tick]=useState(Date.now)
 const [when,move]=useState(date),[copy,write]=useState(''),[message,choose]=useState('Ready'),[period,setPeriod]=useState(day().slice(0,7))
 const pending=useRef(false),seen=useRef<Set<string>|null>(null),requestKey=useRef<string>(''),base=useRef(-1)
 function open(p='',item=''){
  show(p);select(item);warn('');search('');move(date<day()?day():date);requestKey.current=uid();base.current=s?.rev??-1
 }

 const close=()=>open(web?'Website':'')
 const selectDate=(d:string)=>{pick(d);filterBy('All')}
 useEffect(()=>{if(!toast)return;const handle=setTimeout(()=>say(''),3600);return()=>clearTimeout(handle)},[toast])
 useEffect(()=>{
  let live=true
  async function refresh(){
   if(pending.current)return
   try{
    let next:Diary
    if(demo)next=fromCache()
    else{
     const {data,error}=await supabase.functions.invoke('parlour',{body:{mode:web?'web':'staff'}})
     if(!web&&data?.message&&['Please sign in again.','No access.'].includes(data.message)){if(live)put(null);throw Error()}
     if(error||!data?.state)throw Error()
     next=data.state
    }
    if(!live||pending.current)return
    down(false)
    put(old=>!old||next.rev>old.rev?next:old)
   }catch{if(live)down(true)}
   tick(Date.now())
  }
  void refresh()
  const timer=setInterval(refresh,20000)
  window.addEventListener('focus',refresh);window.addEventListener('storage',refresh)
  return()=>{live=false;clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('storage',refresh)}
 },[web])
 useEffect(()=>{
  if(!s||web)return
  const keys=new Set(s.visits.filter(x=>holds(x,Date.now())).map(x=>x.group))
  if(seen.current&&[...keys].some(k=>!seen.current!.has(k))){beep();say('New request in the diary')}
  seen.current=keys
 },[s,web])
 useEffect(()=>{
  if(demo||web||!logout)return
  let timer:number
  const reset=()=>{clearTimeout(timer);timer=window.setTimeout(()=>void logout(),15*60000)}
  reset();window.addEventListener('pointerdown',reset);window.addEventListener('keydown',reset)
  return()=>{clearTimeout(timer);window.removeEventListener('pointerdown',reset);window.removeEventListener('keydown',reset)}
 },[logout,web])
 if(!s)return <div className="gp center"><Brand/>{offline?'Unable to load the diary. Check the connection and refresh.':'Opening Groomers…'}{offline&&<button onClick={()=>location.reload()}>Retry</button>}</div>
 const visits=s.visits.map(v=>v.status==='Request'&&!holds(v,now)?{...v,status:'Expired' as const}:v)
 const v=visits.find(x=>x.id===id)
 const onSite=visits.filter(active),today=day(now)
 const group=(x:Visit)=>visits.filter(y=>y.group===x.group&&y.status==='Request')
 const requests=visits.filter(x=>x.status==='Request'&&group(x)[0].id===x.id)
 const till=report(s,today)
 const list=visits.filter(x=>(x.date===date||(date===today&&active(x)))&&x.status!=='Request').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))
 const filtered=list.filter(x=>filter==='All'?!['Cancelled','Expired','No show','Collected'].includes(x.status):filter==='Here'?active(x):filter==='History'?['Cancelled','Expired','No show','Collected'].includes(x.status):x.status===filter)
 const shift=s.shifts.find(x=>x.staff===actor.id&&!x.end)
 const balance=v?total(s,v).due:0
 const previous=v?visits.filter(x=>x.id!==id&&x.pet===v.pet&&x.status==='Collected').sort((a,b)=>b.date.localeCompare(a.date)):[]
 const matches=v?visits.filter(x=>x.pet!==v.pet&&x.status==='Collected'&&(tel(x.phone)===tel(v.phone)||x.name.toLowerCase()===v.name.toLowerCase())):[]
 const peopleList=visits.filter(x=>!['Request','Cancelled','Expired','No show'].includes(x.status)&&[x.name,x.phone,x.client,x.breed].join(' ').toLowerCase().replace(/\s/g,'').includes(query.toLowerCase().replace(/\s/g,''))).sort((a,b)=>b.date.localeCompare(a.date))
 const save=async(c:Command,token?:string)=>{
  if(pending.current||!s)return false
  if(base.current!==s.rev&&c.action!=='Request'){warn('The diary changed. Close and review the latest details before saving.');return false}
  pending.current=true;wait(true);warn('')
  try{
   let next:Diary
   if(demo){
    const commit=()=>{
     const cur=fromCache()
     if(cur.rev!==s.rev){put(cur);throw Error('The diary changed. Review the latest entries before saving.')}
     const res=apply(cur,c.action==='Request'?guest:actor,c)
     localStorage.setItem(cache,JSON.stringify(res));return res
    }
    next=navigator.locks?await navigator.locks.request(cache,commit):commit()
   }else{
    const {data,error}=await supabase.functions.invoke('parlour',{body:{mode:web?'web':'staff',command:c,rev:s.rev,token}})
    if(error)throw Error('Save unconfirmed. Refresh and verify before repeating.')
    if(data.conflict){if(data.state)put(data.state);throw Error('The diary changed. Check the latest details before retrying.')}
    if(data.message)throw Error(data.message)
    next=data.state
   }
   put(next);tick(Date.now())
   if(c.action==='Book'&&c.fields)selectDate(c.fields.date)
   if(c.action==='Request')open('Request received')
   else if(c.action==='Accept'&&v){selectDate(v.date);notify(v,'Confirmation')}
   else if(['Extra','Discount','Payment','Pay family','Refund','Quote','Edit','Link'].includes(c.action))open('Visit',id)
   else if(['Float','Close','Expense','Reopen'].includes(c.action))open('Cash-up')
   else if(c.action==='Service')open('Services')
   else if(c.action==='Correct shift')open('Owner')
   else close()
   base.current=next.rev
   say(c.action==='Request'?'Request saved':c.action==='Clock'?(shift?'Clocked out':'Clocked in'):c.action==='Accept'?'Booking accepted':'Saved to the diary')
   return true
  }catch(e){warn(e instanceof Error?e.message:'Check the diary before retrying.');return false}
  finally{pending.current=false;wait(false)}
 }
 function act(action:string,f:Fields={},item=id){
  return save({action,fields:f,id:item,key:requestKey.current||uid()})
 }
 function notify(x:Visit,kind='Ready'){
  open('Notify',x.id);choose(kind)
  const names=kind==='Confirmation'?visits.filter(y=>y.group===x.group&&y.status==='Request'&&y.date===x.date&&y.time===x.time).map(y=>y.name).join(' & '):x.name
  const greeting='Hi '+x.client.split(' ')[0]+', '
  const delivery=['Both','Deliver'].includes(x.transport)
  write(greeting+(kind==='Soon'?names+' should be ready in about 20 minutes.':kind==='Confirmation'?'your booking for '+names+' is confirmed for '+nice(x.date)+' at '+x.time+'.':kind==='Ready'?names+(delivery?' is ready for delivery. We’ll confirm the drop-off with you.':' is ready for you to pick up!'): 'we’re getting in touch about '+names+'’s visit on '+nice(x.date)+'. ')+' — Groomers Dog Parlour')
 }
 const form=(action:string,content:ReactNode,label:string)=> <form className="stack" onSubmit={e=>{e.preventDefault();void act(action,fields(e.currentTarget))}}>{content}<button className="primary">{label}</button></form>
 const button=(label:string,view:string,item='',icon:ReactNode=null,style='')=><button key={label} className={style} onClick={()=>open(view,item)}>{icon}{label}</button>
 const history=(items:Visit[])=>items.map(x=><button key={x.id} className="record" onClick={()=>open('Visit',x.id)}><Dog breed={x.breed}/><span><b>{x.name} · {x.client}</b><small>{nice(x.date)} {x.date.slice(0,4)} · {x.status} · {x.title}</small></span></button>)
 const team=<><div className="block"><h3>{actor.name}</h3><p>{shift?'Clocked in since '+stamp(shift.start).replace('T',' '):'Off shift'}</p></div>
 <button className="primary" onClick={()=>act('Clock',{direction:shift?'out':'in'},'')}>{shift?'Clock out':'Clock in'}</button>
 {s.shifts.filter(x=>x.staff===actor.id).slice(-7).reverse().map(x=><p key={x.id}>{stamp(x.start).replace('T',' ')} – {x.end?stamp(x.end).replace('T',' '):'Working'}</p>)}</>

 function renderPanel(){
 if(!s)return null
 if(['Add booking','Request appointment'].includes(page))return <>
 {page==='Add booking'&&!v&&button('Find a returning dog','Clients','',<Search/>)}
 <Booking s={s} web={page==='Request appointment'} date={page==='Request appointment'?today:date} save={save} previous={v}/></>
 if(page==='Request received')return <><div className="block"><h3>Thanks, we’ll review your request.</h3><p>{demo?'This practice request is now in the diary.':'Your time still needs confirmation. We’ll contact you to agree the details.'}</p></div>
 {!demo&&s.wa&&<a className="btn" href={'https://wa.me/'+tel(s.wa)+'?text='+encodeURIComponent('Hi Groomers, I have a question about my booking request.')}>Ask on WhatsApp</a>}
 <button className="primary" onClick={close}>{demo?'Back to diary':'Done'}</button></>
 if(page==='More')return <>
 <p>{actor.name} · {owner?'Owner':'Staff'} {demo?'· Practice mode':''}</p>
 {button('Cash-up','Cash-up','',<Wallet/>)}
 {button('Record expense','Expense','',<Plus/>)}
 {owner&&button('Owner reports','Owner','',<ChartColumn/>)}
 {owner&&button('Services & prices','Services','',<Scissors/>)}
 {owner&&button('Closures','Closures','',<CalendarDays/>)}
 {owner&&button('Booking settings','Settings','',<Settings/>)}
 <button onClick={()=>{beep(true);say('Request chime enabled on this tab')}}><Volume2/>Test request chime</button>
 {demo?<>{button('Customer website','Website','',<Globe/>)}
 <button onClick={()=>{setPerson(1-person);close()}}><UserRound/>Try {owner?'staff':'owner'} view</button>{button('Reset practice day','Reset','',<RotateCcw/>)}</>:<button onClick={()=>void logout?.()}><LogOut/>Sign out</button>}</>
 if(page==='Reset')return <><p>Replace all practice changes on this device with the original sample day?</p><button className="primary" onClick={()=>{localStorage.removeItem(cache);location.reload()}}>Reset practice data</button></>
 if(page==='My shift')return team
 if(page==='Clients')return <><label>Search by client, phone, dog or breed<input autoFocus value={query} onChange={e=>search(e.target.value)} placeholder="e.g. Zach"/></label>
 {peopleList.length?history(peopleList.filter((x,i,a)=>a.findIndex(y=>x.pet===y.pet)===i)):<p>No matches.</p>}{button('New booking','Add booking','',<Plus/>)}</>
 if(page==='Requests')return requests.length?requests.map(x=><button key={x.id} className="record" onClick={()=>open('Visit',x.id)}><Dog breed={x.breed}/><span>{group(x).map(d=>d.name).join(' & ')} · {x.client}<small>{nice(x.date)} · {x.time}</small></span></button>):<p>No requests waiting.</p>
 if(page==='Closures')return <>
 <p>Block a holiday or a short break. Existing appointments must be moved first.</p>
 {s.blocks.filter(x=>Date.parse(x.to)>now).map(x=><div key={x.from+x.to} className="between">{stamp(x.from).replace('T',' ')} – {stamp(x.to).replace('T',' ')}
 <button onClick={()=>act('Unblock',{from:x.from,to:x.to})}>Remove</button></div>)}
 {form('Block',<><label>Closed from<input name="from" type="datetime-local" required/></label><label>Reopen at<input name="to" type="datetime-local" required/></label><Why/></>,'Block this time')}</>
 if(page==='Settings')return form('Settings',<><label>Maximum dogs at once<input type="number" min="1" max="50" name="limit" required defaultValue={s.limit}/></label>
 <label className="tick"><input type="checkbox" name="paused" defaultChecked={s.paused} value="yes"/>Pause new online requests</label>
 <p>Online notice · {s.notice} min. Holds expire after 24 hours or at the booked time. Existing appointments stay on the diary.</p></>,'Save settings')
 if(page==='Services')return <>{s.services.map(x=><button className="between" key={x.id} onClick={()=>open('Service',x.id)}>{x.name} · {x.mins} min {x.active?'':'(hidden)'}<b>{money(x.price)}</b></button>)}{button('Add service','Service','',<Plus/>)}</>
 if(page==='Service'){
  const z=s.services.find(x=>x.id===id)
  return form('Service',<><label>Service<input name="name" required defaultValue={z?.name}/></label><Amount value={z?.price}/><label>Minutes<input type="number" required min={5} name="mins" defaultValue={z?.mins}/></label>
  <label>Size<select name="size" defaultValue={z?.size}>{['All','Small','Medium','Large'].map(x=><option key={x}>{x}</option>)}</select></label>
  <label className="tick"><input type="checkbox" name="active" value="yes" defaultChecked={z?.active??true}/>Available for bookings</label><p>Existing visits keep their agreed prices.</p></>,'Save service')
 }
 if(page==='Cash-up')return <>
 <h3>{nice(today,true)}</h3>
 {[['Opening float',till.opening?.amount||0],['Net cash receipts',till.cash],['Card',till.card],['EFT',till.eft],['Expenses',till.costs],['Expected cash',till.expected]].map(([x,n])=><div key={x} className="between"><span>{x}</span><b>{money(Number(n))}</b></div>)}
 {till.closed?<><p>Closed by {till.closed.by} · Difference {money(till.closed.amount-till.expected)}</p>{owner&&button('Reopen till','Reopen')}</>:<>
 {!till.opening&&button('Record opening float','Float')}
 {button('Record expense','Expense')}{till.opening&&button('Count & close','Close','','','primary')}</>}
 <details><summary>Today’s entries</summary>{till.items.map(x=><p key={x.id}>{stamp(x.at).slice(-5)} · {x.kind} {x.method} {money(x.amount)} · {x.by} {x.reason}</p>)}</details>
 <h3>Follow-up</h3><p>{onSite.length} {onSite.length===1?'dog':'dogs'} in care · {requests.length} {requests.length===1?'request':'requests'}</p>
 {history(visits.filter(x=>active(x)||(['Cancelled','Collected','No show'].includes(x.status)&&total(s,x).due!==0)))}</>
 if(page==='Owner'&&owner){
  const dates=[...new Set(s.entries.map(e=>stamp(e.at).slice(0,10)).filter(d=>d.startsWith(period)))].sort()
  const days=dates.map(d=>report(s,d))
  const shifts=s.shifts.filter(x=>stamp(x.start).startsWith(period))
  const done=visits.filter(x=>x.left&&stamp(x.left).startsWith(period))
  const receipts=days.reduce((a,b)=>a+b.received,0),costs=days.reduce((a,b)=>a+b.costs,0)
  return <><h3>Today · {nice(today)}</h3><p>{s.shifts.filter(x=>!x.end).length} clocked in · {onSite.length} dogs in care · {money(till.received)} received</p>
  <label>Report month<input type="month" value={period} onChange={e=>setPeriod(e.target.value||today.slice(0,7))}/></label>
  <div className="block stack"><b>{done.length} handovers · {new Set(shifts.map(x=>x.staff)).size} employees · {shifts.length} shifts</b>
  <p>Receipts less refunds {money(receipts)} · Expenses {money(costs)}</p><h3>Net movement {money(receipts-costs)}</h3><small>By transaction date. Unverified historic amounts excluded.</small></div>
  <h3>Attendance</h3>{[...new Set(shifts.map(x=>x.staff))].map(who=>{
   const rows=shifts.filter(x=>x.staff===who)
   const minutes=rows.reduce((n,x)=>n+(x.end?(Date.parse(x.end)-Date.parse(x.start))/60000:0),0)
   return <p key={who}>{rows[0].name} · {new Set(rows.map(x=>stamp(x.start).slice(0,10))).size} days · {(minutes/60).toFixed(1)} hours on closed shifts</p>
  })}{shifts.map(x=><button key={x.id} className="record" onClick={()=>open('Correct shift',x.id)}><span>{x.name}<small>{stamp(x.start).replace('T',' ')} – {x.end?stamp(x.end).replace('T',' '):'On shift'}</small></span></button>)}
  <h3>Daily cash-up</h3>{dates.map((d,i)=><details key={d}><summary>{nice(d)} · {money(days[i].received)} · {days[i].closed?'Closed':'Open'}</summary>
  {days[i].items.map(x=><p key={x.id}>{stamp(x.at).slice(-5)} · {x.by} · {x.kind} {x.method} {money(x.amount)} {x.reason} {visits.find(y=>y.id===x.visit)?.name}</p>)}</details>)}
  <details><summary>Activity log</summary>{s.events.filter(x=>stamp(x.at).startsWith(period)).reverse().map((x,i)=><p key={i}>{stamp(x.at).replace('T',' ')} · {x.by} · {x.action} {x.reason}</p>)}</details>{button('View today’s cash-up','Cash-up')}</>
 }
 if(page==='Correct shift'){
  const x=s.shifts.find(y=>y.id===id)
  if(!x)return <p>Shift no longer available.</p>
  return form(page,<><b>{x.name}</b><label>Start<input name="start" required type="datetime-local" defaultValue={stamp(x.start)}/></label><label>Finish<input name="end" required type="datetime-local" defaultValue={x.end?stamp(x.end):local()}/></label><Why/></>,'Correct record')
 }
 if(kinds.includes(page))return form(page,<>{v&&<Summary s={s} v={v}/>}
 {page==='Close'&&<p>Expected cash {money(till.expected)}. Explain any difference below.</p>}
 {page!=='Reopen'&&<Amount label={page==='Close'?'Counted cash in rand':'Amount in rand'} value={page==='Payment'?balance:page==='Refund'&&balance<0?-balance:undefined}/>}
 {['Expense','Payment','Refund'].includes(page)&&<><label>Method<select name="method"><option>Cash</option><option>Card</option><option>EFT</option></select></label>
 <label className="tick"><input type="checkbox" required/>I verified this transaction.</label></>}
 {!['Payment','Float'].includes(page)&&<Why required={page!=='Close'}/>}
 </>,page==='Close'?'Close today’s till':'Record '+page.toLowerCase())
 if(!v)return <p>Entry no longer available.</p>
 const isActive=active(v),ready=v.status==='Ready',request=v.status==='Request',booked=v.status==='Booked',delivery=['Both','Deliver'].includes(v.transport)
 const family=familyBalances(s,v)
 if(page==='Pay family'){
  const expected=family.reduce((n,x)=>n+total(s,x).due,0)
  return form(page,<>{family.map(x=><div className="between" key={x.id}>{x.name}<b>{money(total(s,x).due)}</b></div>)}
  <input type="hidden" name="expected" value={expected}/>
  <label>Payment method<select name="method"><option>Cash</option><option>Card</option><option>EFT</option></select></label>
  <label className="tick"><input type="checkbox" name="paid" value="yes" required/>I verified the full payment of {money(expected)}.</label></>,'Record family payment')
 }
 if(page==='Visit')return <>
 {v.alerted&&<p>Last contact action · {stamp(v.alerted).replace('T',' ')}. Confirm delivery in WhatsApp.</p>}
 <Summary v={v} s={s}/>
 {request&&group(v).filter(x=>x.id!==v.id).map(x=><Summary key={x.id} v={x} s={s}/>)}
 {request&&<button className="primary" onClick={()=>act('Accept')}><Check/>Accept {group(v).length>1?'all '+group(v).length+' dogs':'request'}</button>}
 {booked&&v.date<=today&&button('Check in','Arrive',id,<Check/>,'primary')}
 {v.status==='Here'&&<button className="primary" onClick={()=>notify(v)}><MessageCircle/>Notify customer</button>}
 {isActive&&delivery&&v.status!=='With driver'&&button('Send with driver','Dispatch',id,<Truck/>)}
 {isActive&&button(v.status==='With driver'?'Confirm delivery':'Hand over','Collect',id,<Check/>,ready?'primary':'')}
 {v.legacy&&owner&&v.status!=='Collected'&&button('Verify agreed price','Quote',id)}
 {!request&&!v.legacy&&balance>0&&button('Take payment · '+money(balance),'Payment',id,<Wallet/>)}
 {family.length>1&&family.includes(v)&&button('Pay for '+family.length+' dogs together','Pay family',id)}
 {owner&&!request&&!v.legacy&&<details><summary>Discount, extra or refund</summary><div className="stack">{button('Discount','Discount',id)}{button('Extra charge','Extra',id)}{button('Refund','Refund',id)}</div></details>}
 <div className="two"><button onClick={()=>notify(v,ready?'Ready':'Question')}><MessageCircle/>Contact</button>{demo?<button onClick={()=>say('Phone calls disabled in practice')}><Phone/>Call</button>:<a className="btn" href={'tel:+'+tel(v.phone)}><Phone/>Call</a>}</div>
 {(request||booked||isActive)&&button('Edit instructions & details','Edit',id)}
 {(request||booked||v.status==='Expired')&&<><div className="two">{button('Reschedule','Move',id)}{button(request?'Decline dog':'Cancel visit','Cancel',id)}</div>
 {booked&&at(v.date,v.time)<=now&&button('Mark no-show','No show',id)}</>}
 {v.status==='Collected'&&button('Book again','Add booking',id,<Plus/>)}
 {previous.length>0&&<details><summary>Previous visits · {previous.length}</summary>{history(previous)}</details>}
 {matches.length>0&&(request||booked||v.status==='Here')&&<details><summary>Possible match · check previous records</summary>
 {matches.map(x=><div key={x.id} className="stack"><Summary v={x} s={s}/><button onClick={()=>act('Link',{previous:x.id})}>Confirm same dog</button></div>)}</details>}
 <details><summary>Payment history</summary>{s.entries.filter(x=>x.visit===id).map(x=><p key={x.id}>{stamp(x.at).replace('T',' ')} · {x.kind} {money(x.amount)} {x.method} {x.reason}</p>)}</details></>
 if(page==='Edit')return form(page,<>{(['client','phone','cut','note','care','address','driver'] as const).map((x,i)=><label key={x}>{['Contact','Phone','Style','Instructions','Care alerts','Address and preferred time','Driver'][i]}<input name={x} defaultValue={v[x]}/></label>)}</>,'Save details')
 if(page==='Arrive')return form(page,<><Summary v={v} s={s}/>{previous[0]&&<p>Last groom · {previous[0].done} {previous[0].products}</p>}
 <label className="tick"><input name="checked" type="checkbox" value="yes" required/>I’ve confirmed the instructions and care notes.</label></>,'Check in '+v.name)
 if(page==='Move')return form(page,<><p>Move {v.name} only. This confirms the new time.</p><Times date={when} setDate={move} s={s} ids={[v.service]} move={v}/></>,'Confirm new time')
 if(['Cancel','No show'].includes(page))return form(page,<><Summary v={v} s={s}/><p>Remove this dog from the schedule. Any payment stays on record until refunded separately.</p><Why/></>,'Confirm '+page.toLowerCase())
 if(page==='Notify'){
  const action=v.status==='Here'&&['Ready','Soon'].includes(message)
  return <form className="stack" onSubmit={async e=>{
   e.preventDefault()
   const data=fields(e.currentTarget)
   const send=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='wa'
   const target='https://wa.me/'+tel(v.phone)+'?text='+encodeURIComponent(copy)
   const tab=send&&!demo?window.open('about:blank','_blank'):null
   if(tab)tab.opener=null
   if(action&&!(await act(message,data))){tab?.close();return}
   if(!action)close()
   if(send){if(demo)say('Practice only · no WhatsApp sent');else if(tab)tab.location.href=target;else location.assign(target)}
  }}>
  <Summary s={s} v={v}/>
  {v.status==='Here'&&<div className="two"><button type="button" className={message==='Ready'?'selected':''} onClick={()=>notify(v)}>Ready now</button><button type="button" className={message==='Soon'?'selected':''} onClick={()=>notify(v,'Soon')}>In 20 minutes</button></div>}
  {action&&message==='Ready'&&<Work v={v} actor={actor}/>}
  <label>WhatsApp draft<textarea rows={4} required value={copy} onChange={e=>write(e.target.value)}/></label>
  <p>{demo?'Practice only. No messages leave this page.':'You’ll review and send in WhatsApp. Opening a draft does not confirm delivery.'}</p>
  <button value="wa" className="primary"><MessageCircle/>{demo?'Try WhatsApp draft':'Open WhatsApp'}</button>
  {action&&message==='Ready'&&<button value="manual">Already called · save as ready</button>}</form>
 }
 if(page==='Collect'||page==='Dispatch')return form(page,<><Summary s={s} v={v}/>
 {!v.done&&<Work v={v} actor={actor}/>}
 {page==='Dispatch'?<label>Driver<input required name="driver" defaultValue={v.driver}/></label>:<>
 {(balance!==0||v.legacy)&&<Settlement balance={balance} owner={owner} canTake={balance>0&&!v.legacy&&!till.closed}/>}
 <label>Confirmed recipient<input required name="collector" defaultValue={v.client}/></label>
 <label className="tick"><input type="checkbox" required/>I checked the recipient and handed over {v.name}.</label>
 </>}</>,page==='Collect'?'Confirm handover':'Confirm dispatch')
 return null
 }

 const website=page==='Website'
 const help={Arrive:'Check in',Collect:'Hand over',Soon:'Nearly ready',Close:'Close the till',Visit:v?.name||'Visit',Quote:'Verify agreed price',Move:'Reschedule',Dispatch:'Send with driver',Notify:'Contact customer',Float:'Opening float',Owner:'Owner reports',Settings:'Booking settings'} as Record<string,string>
 return <div className="gp" onPointerDown={()=>{if(!audio.ctx&&!web)try{audio.ctx=new AudioContext()}catch{/* optional */}}}>
 <header><div className="wrap top"><Brand/>
 {!web&&!website&&<nav><button className="navOn" onClick={()=>{selectDate(today);close()}}><BookOpen/>Diary</button>
 {button('Clients','Clients','',<Users/>)}
 {button('My shift','My shift','',<Clock3/>)}
 {button('More','More','',<Ellipsis/>)}</nav>}
 {demo?<button className="practice" onClick={()=>open(website?'':'Website')}><Globe/>{website?'Back to diary':'Customer view'}</button>:!web?<button onClick={()=>open('More')}><UserRound/>{actor.name.split(' ')[0]}</button>:null}
 </div></header>
 {offline&&<div role="alert" className="bad">Connection lost. Check the latest records before trying again.</div>}
 {web||website?<main className="wrap publicShop">
 <div className="hero"><div className="stack"><b className="eyebrow">Plumstead · Cape Town</b>
 <h1>A fresh cut for your best friend.</h1>
 <p>Tell us how your dog likes to be groomed. Choose a visit for one dog or bring the whole family.</p>
 {button('Request an appointment','Request appointment','',<CalendarDays/>,'primary')}
 {demo&&<p>Practice website · fictional requests only</p>}</div>
 <div className="pack"><Dog breed="terrier"/><Dog breed="golden retriever"/><Dog breed="poodle"/></div></div>
 <div className="shopgrid"><section className="paper stack"><h2>Grooming menu</h2>{s.services.filter(x=>x.active).map(x=><div className="between price" key={x.id}><div><b>{x.name}</b><small>{x.mins} minutes · {x.size||'All'} size</small></div><strong>{money(x.price)}</strong></div>)}<p>We’ll confirm your request and agree on any extras before the groom.</p></section>
 <section className="paper stack"><h2>Plan your visit</h2>{['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((x,i)=><div className="between" key={x}>{x}<b>{s.hours[(i+1)%7]?.join(' – ')||'Closed'}</b></div>)}
 {s.contact?.address&&<p>{s.contact.address}</p>}
 {s.contact?.phone&&<a href={'tel:+'+tel(s.contact.phone)} className="btn"><Phone/>{s.contact.phone}</a>}
 {s.contact?.email&&<a href={'mailto:'+s.contact.email}>{s.contact.email}</a>}
 {s.wa&&!demo&&<a className="btn" href={'https://wa.me/'+tel(s.wa)}>WhatsApp the parlour</a>}</section></div>
 {!demo&&<footer><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/booking-policy">Booking policy</a> · <a href="/admin">Staff sign-in</a></footer>}</main>:
 <main className="wrap">
 <div className="between titlebar"><div><div className="eyebrow">Daily diary {demo&&<span> · Practice day</span>}</div><h1>{nice(date,true)}</h1></div>
 <div className="line controls"><label className="smallDate"><span>Jump to date</span><input aria-label="Jump to date" type="date" value={date} onChange={e=>{if(e.target.value)selectDate(e.target.value)}}/></label><div className="stepper"><button aria-label="Previous day" onClick={()=>selectDate(plus(date,-1))}><ChevronLeft/></button><button onClick={()=>selectDate(today)}>Today</button><button aria-label="Next day" onClick={()=>selectDate(plus(date,1))}><ChevronRight/></button></div>
 {button('Add booking','Add booking','',<Plus/>,'primary')}</div></div>
 {s.paused&&<div className="notice">Online requests are paused.</div>}
 <div className="layout"><aside>
 <section className="paper inbox">
 <div className="between"><h3 className="line"><Bell size={iconSize}/>Requests <span className="count">{requests.length}</span></h3>{requests.length>2&&button('View all','Requests')}</div>
 {requests.length===0?<p>All caught up</p>:requests.slice(0,2).map(x=><button key={x.id} className="request" onClick={()=>open('Visit',x.id)}>
 <div><b>{group(x).map(d=>d.name).join(' & ')}</b><small>{nice(x.date)} · {x.time}</small></div><span>Review</span></button>)}</section>
 <Calendar date={date} pick={selectDate} s={s}/>
 <div className="sidefoot"><Clock3 size={17}/> {shift?'On shift':'Off shift'} · {actor.name} <button className="bare" onClick={()=>open('My shift')}>{shift?'Clock out':'Clock in'}</button></div>
 </aside>
 <section className="paper diary"><div className="tabs">
 {['All','Here','Ready','History'].map((x,i)=><button className={filter===x?'on':''} key={x} onClick={()=>filterBy(x)}>{['Schedule','In care','Ready','History'][i]}{i<3&&<span>{i===0?list.filter(v=>['Booked','Here','Ready','With driver'].includes(v.status)).length:i===1?list.filter(active).length:list.filter(x=>x.status==='Ready').length}</span>}</button>)}</div>
 {filtered.map(x=>{
 const here=x.status==='Here',booked=x.status==='Booked',ready=x.status==='Ready',warn=x.care!=='None reported'
 return <div className="row" key={x.id}>
 <button className="visit" onClick={()=>open('Visit',x.id)}>
 <time>{x.date===date?x.time:nice(x.date)}</time>
 <Dog breed={x.breed}/><div className="identity"><b>{x.name}</b><small>{x.client}</small></div>
 <div className="service"><span>{x.title.replace(/^(Small|Medium|Large) dog /i,'').replace(/^full/,'Full')}</span>
 {warn?<small className="care"><TriangleAlert size={14}/>{x.care}</small>:<small>{x.breed||x.size}</small>}</div>
 <span className={'status '+(here?'here':ready?'ready':booked?'booked':'')}>{ready&&<Check size={15}/>}{here?'In care':x.status}</span></button>
 {here?<button className="notify" onClick={()=>notify(x)}><MessageCircle size={17}/>Notify</button>:ready?button(['Both','Deliver'].includes(x.transport)?'Dispatch':'Hand over',['Both','Deliver'].includes(x.transport)?'Dispatch':'Collect',x.id,null,'handover'):booked&&x.date<=today?button('Check in','Arrive',x.id):button('Details','Visit',x.id)}
 </div>})}
 {!filtered.length&&<div className="empty"><PawPrint/><h3>{filter==='All'?'No visits scheduled':'Nothing here yet'}</h3>{filter==='All'&&<p>Choose another day or add a booking.</p>}</div>}
 </section></div></main>}
 {page&&!website&&<Modal key={page+id} title={help[page]||page} close={close} busy={busy} error={error}>{renderPanel()}</Modal>}
 {toast&&<div role="status" className="toast">{toast}</div>}
 </div>
}
