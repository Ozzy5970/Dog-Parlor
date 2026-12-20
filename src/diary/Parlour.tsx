import {PrivacyNotice,PrivacyLink,privacyHref} from '../pages/Privacy'
import {Checkout} from './Checkout'
import {Receipts,Closures,ShiftPanel,Cash,Expense,ExpenseList,Shopping,Pause,TeamAdmin} from './Operations'
import {Manner,Questions,Sheet,Plan} from './Grooming'
import Reports from './Reports'
import {WorkTablet} from './WorkTablet'
import {Menu,ServiceFields,Preview} from './ServiceMenu'
import {signedRequest} from './device'
import {pausedNow,fits} from '../../supabase/functions/_shared/diary'
import {openingSample,operator} from './runtime'
import {useEffect,useRef,useState} from 'react'
import type {ReactNode} from 'react'
import {Menu as MenuIcon,Tablet,BookOpen,Users,ShoppingBasket,Clock3,Ellipsis,Plus,CalendarDays,ChevronLeft,ChevronRight,X,Search,Check,MessageCircle,Bell,Phone,TriangleAlert,Truck,Scissors,Wallet,Settings,ChartColumn,Globe,LogOut,RotateCcw,UserRound,Volume2,PawPrint} from 'lucide-react'
import {active,responsible,familyBalances,instant,apply,at,day,holds,money,plus,report,stamp,tel,total,uid} from '../../supabase/functions/_shared/diary'
import type {Actor,Command,Diary,Fields,Visit} from '../../supabase/functions/_shared/diary'
import {supabase} from '../lib/supabase'
import {useSheetBack} from './back'
import {acknowledge,beginSave,finishSave,pendingSaves} from './interruption'
import {tour} from './mode'
import {demo,savePractice,people,practiceStaff,guest,cache,fromCache,checkDemoPassword} from './runtime'
import {Booking,Times} from './Booking'
import {fields,nice} from './format'
import Dog from './Dog'
import './styles.css'


const audio={ctx:null as AudioContext|null}
function beep(test=false){
 try{
  if(!test&&!audio.ctx)return
  const ctx=audio.ctx??=new AudioContext()
  void ctx.resume()
  for(const [i,hz] of [770,770].entries()){
   const o=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+i*.55
   o.frequency.value=hz;gain.gain.setValueAtTime(.12,t);gain.gain.exponentialRampToValueAtTime(.001,t+.32)
   o.connect(gain).connect(ctx.destination);o.start(t);o.stop(t+.34)
  }
 }catch{/* visible requests remain available */}
}
function Brand(){return <div className="brand"><img src="/logo-transparent-optimized.png" alt="Groomers Dog Parlour"/></div>}
function careLabel(value:string){
 return ['Unknown','Check with owner','Check with homeowner'].includes(value)?'Confirm medical or handling needs with the customer at drop-off':value
}
function useDiarySwipe(step:(direction:-1|1)=>void){
 const start=useRef<{id:number,x:number,y:number}|null>(null)
 const dragged=useRef(false)
 return {
  onPointerDown(e:React.PointerEvent<HTMLElement>){
   start.current=null
   dragged.current=false
   const target=e.target as Element
   if(!e.isPrimary||e.button!==0||!target.closest('.dayTitle,.journalPage')||target.closest('.tabs'))return
   start.current={id:e.pointerId,x:e.clientX,y:e.clientY}
   // Keep the original control as the tap target even when the pointer moves.
   const control=target.closest('button,input')||target
   control.setPointerCapture(e.pointerId)
  },
  onPointerCancel(){start.current=null},
  onPointerUp(e:React.PointerEvent<HTMLElement>){
   const origin=start.current
   if(!origin||origin.id!==e.pointerId)return
   start.current=null
   const dx=e.clientX-origin.x,dy=e.clientY-origin.y
   dragged.current=Math.hypot(dx,dy)>12
   if(Math.abs(dx)>=52&&Math.abs(dx)>Math.abs(dy)*1.5)step(dx<0?1:-1)
  },
  onClickCapture(e:React.MouseEvent<HTMLElement>){
   // A swipe over Ready or a date must never also activate it.
   if(dragged.current&&e.detail>0){e.preventDefault();e.stopPropagation()}
   dragged.current=false
  }
 }
}

function RequestBell({count,open}:{count:number,open:()=>void}){
 return <button className={'requestBell'+(count?' unread':'')} onClick={open} aria-label={'Booking requests, '+count}>
 <Bell aria-hidden="true"/><b aria-live="polite">{count}</b></button>
}
export function StaffCode({submit}:{submit:(pin:string)=>void}){
 const [hint,setHint]=useState('')
 return <form className="stack" noValidate onSubmit={e=>{
  e.preventDefault()
  const input=e.currentTarget.elements.namedItem('pin') as HTMLInputElement
  if(!/^\d{4}$/.test(input.value)){input.focus();setHint('Incorrect code.');return}
  const value=input.value
  input.value='';input.focus();setHint('');submit(value)
 }}>
 <label>Staff code<input name="pin" autoFocus autoComplete="off" type="password" inputMode="numeric" enterKeyHint="go" maxLength={4} onInput={()=>setHint('')}/></label>
 {hint&&<small className="pinError" role="alert">{hint}</small>}
 <button className="handover">Enter</button></form>
}
function Modal({title,children,close,error,busy,noClose}:{title:string,noClose?:boolean,children:ReactNode,close:()=>void,error:string,busy:boolean}){
 const dialog=useRef<HTMLDialogElement>(null)
 useSheetBack(dialog)
 useEffect(()=>{
  if(error)dialog.current?.scrollTo(0,0)
  if(!busy&&error)dialog.current?.querySelector<HTMLInputElement>('input[type=password]')?.focus()
 },[busy,error])
 useEffect(()=>{const d=dialog.current!;d.showModal();d.querySelector<HTMLInputElement>('input[name="pin"]')?.focus();return ()=>d.close()},[])
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)close()}} aria-label={title} className={'panel'+(title==='Clock in / out'?' timeClock':'')}>
 <div className="between panelTop"><h2>{title}</h2>{!noClose&&<button aria-label="Close" className="bare" disabled={busy} onClick={close}><X/></button>}</div>
 <fieldset className="panelBody" disabled={busy}>
 {error&&<div className={title==='Staff code'||title==='Clock in / out'?'pinError':'bad'} role="alert">{error}</div>}{children}</fieldset>
 </dialog>
}
function Summary({v,s}:{v:Visit,s:Diary}){
 const {price,paid,due}=total(s,v)
 return <><div className="line"><Dog breed={v.breed}/><div><h3>{v.name} · {v.breed||v.size}</h3><p>{v.client} · {v.phone}</p></div></div>
 <div className="block stack"><b>{nice(v.date)} at {v.time} · {v.title}</b>
 {v.breakdown&&v.breakdown.length>1&&<details><summary>Service breakdown</summary>{v.breakdown.map((x,i)=><div key={i} className="between">{x.name}<b>{x.amount?money(x.amount):'Included'}</b></div>)}</details>}
 {(v.note||v.cut&&v.cut!==v.title&&v.cut!=='No cut')&&<p>{[v.cut===v.title||v.cut==='No cut'?'':v.cut,v.note].filter(Boolean).join(' · ')}</p>}
 {v.plan&&<p><b>Grooming plan </b>{v.plan==='-'?'No tasks selected':v.plan.replaceAll('|',', ')}</p>}
 <div className="traits"><Manner value={v.temper||v.behaviour}/>{(v.coat||v.coatReport)&&<span><b>Coat </b>{{Clear:'Tangle-free','Some knots':'Some tangles',Matted:'Matted areas',Unsure:'To check'}[v.coat||v.coatReport||'']||v.coat||v.coatReport}</span>}</div>
 {v.callback==='yes'&&<p className="warning">Customer requested a call about the cut</p>}
 <div className={v.care!=='None reported'?'warning':''}><b>Care notes</b><p>{careLabel(v.care)}</p></div>
 {v.transport!=='None'&&<p>Transport · {v.transport} · {v.address} {v.driver}</p>}
 {v.done&&<p>Completed by {v.groomer} · {[v.done,...(v.workItems||[]),v.products].filter(Boolean).join(' · ')}</p>}
 {v.reason&&<p>{v.status} · {v.reason}</p>}
 {v.collector&&<p>Handed to {v.collector}</p>}
 {v.legacy?<b>Historic price unverified</b>:<div className="between costLine"><b>Cost {money(price)}</b><b>Paid {money(paid)}</b><b>{due<0?'Credit':'Due'} {money(Math.abs(due))}</b></div>}
 </div></>
}
function Work({v,actor,s}:{v:Visit,actor:Actor,s:Diary}){
 return <><label>Work completed<textarea required name="done" defaultValue={[v.title,v.cut].filter(x=>x&&!['Discuss with groomer','Same as last time'].includes(x)).join(' · ')}/></label>
 <label>Groomer<input required name="groomer" defaultValue={actor.name==='Reception'?'':actor.name}/></label>
 <Sheet v={v} s={s}/>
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
const kinds=['Payment','Refund','Extra','Discount','Reopen','Quote']
type AppProps={
 preview?:ReturnType<typeof import('./preview').createPreview>,previewStaff?:(menu:Diary['services'])=>void,
 web?:boolean,paired?:boolean,managementToken?:string,manage?:()=>void,lockApp?:()=>void,firstFloat?:boolean,
 desk?:(body:object)=>ReturnType<typeof import('./device').signedRequest>
}
export default function Parlour({preview,previewStaff,paired=false,managementToken,manage,lockApp,firstFloat,desk,web=false}:AppProps){
 const practice=demo||!!preview
 const [undo,offer]=useState<{id:string,key:string}|null>(null)
 const lastTap=useRef({id:'',at:0})
 const [gate,ask]=useState<{title:string,submit:(pin:string)=>void,cancel:()=>void}|null>(null)
 const access=useRef<{key:string,expiry:number,shift:string,name?:string,signature?:string}|null>(null)
 const [ownerTab,tab]=useState<'diary'|'reports'>('diary')
 const [menuSize,sizeMenu]=useState('Small')
 const [ownerToken,unlock]=useState(managementToken||'')
 const [interrupted,reviewSave]=useState(()=>web||practice?[]:pendingSaves())
 const owner=!!ownerToken
 const actor:Actor=web?guest:owner&&demo?{...people[0],id:'manager',name:(practiceStaff().find(x=>x.id===people[0].id)?.name||people[0].name)+' (management)'}:{id:'desk',role:'staff',name:'Reception'}


 const [s,put]=useState<Diary|null>(()=>preview?.state??(demo?fromCache():null))
 const [date,pick]=useState(day),[page,show]=useState(firstFloat?'Float':web?(location.pathname==='/book'?'Request appointment':'Website'):'')
 const [id,select]=useState(''),[query,search]=useState(''),[error,warn]=useState(''),[offline,down]=useState(false)
 const [toast,say]=useState(''),[filter,filterBy]=useState('All'),[busy,wait]=useState(false),[now,tick]=useState(Date.now)
 const [when,move]=useState(date),[copy,write]=useState(''),[message,choose]=useState('Ready')
 const accessEpoch=useRef(0),businessDay=useRef(day())
 const pending=useRef(false),seen=useRef<Set<string>|null>(null),requestKey=useRef<string>(''),base=useRef(-1)
 const pinFailed=useRef(false)
 const origin=useRef({page:'',query:''})
 const visitReturn=useRef('')
 async function authorize(pin:string){
  const epoch=accessEpoch.current
  const cur=preview?s:demo?fromCache():null
  if(cur){
   const who=localOperator(pin)
   const shift=cur.shifts.find(x=>x.staff===who.id&&!x.end&&stamp(x.start).startsWith(day()))
   if(!shift||cur.retired?.includes(who.id))throw Error('Use the code of a clocked-in employee.')
   access.current={shift:shift.id,key:uid(),expiry:Date.now()+900000,name:who.name}
  }else{
   const {data,error}=await desk!({beginBooking:true,pin})
   if(epoch!==accessEpoch.current)throw Error('Enter your code again.')
   if(error||!data?.bookingPass)throw Error(data?.message||'Could not verify your code.')
   access.current={...data.bookingPass,name:data.name}
  }
 }
 function localOperator(pin:string){
  if(!preview)return operator(pin)
  if(pin!==preview.pin)throw Error('Incorrect code.')
  return preview.staff
 }
 function begin(item:string){
  warn('')
  ask({title:'Add booking',cancel:()=>{ask(null);warn('')},submit:async pin=>{
   wait(true)
   try{await authorize(pin);ask(null);open('Add booking',item,true)}
   catch(e){warn(e instanceof Error?e.message:'Check your code.')}finally{wait(false)}
  }})
 }
 function open(p='',item='',verified=false){
  if(p==='Owner login'&&(!demo||tour)){manage?.();return}
  offer(null);say('')
  if(p==='Add booking'&&!verified&&!owner&&(!access.current||access.current.expiry<Date.now())){begin(item);return}
  if(!['Add booking','Clients','Visit'].includes(p))access.current=null
  if(p==='Visit'&&page!=='Visit'&&!visitReturn.current){
   origin.current=['Clients','Requests'].includes(page)?{page,query}:{page:'',query:''}
  }
  if(page==='Visit'&&p&&p!=='Visit'&&!pending.current)visitReturn.current=id
  if(!p||p==='Owner'){visitReturn.current='';origin.current={page:'',query:''}}
  const target=p==='Move'?s?.visits.find(x=>x.id===item)?.date:undefined
  show(p);select(item);warn('');search('');move(target&&target>=day()?target:date<day()?day():date);requestKey.current=uid();base.current=s?.rev??-1
 }

 function lock(){
  if(!demo||tour){lockApp?.();return}
  accessEpoch.current++
  unlock('')
  if(!demo)put(null)
  open()
 }
 function close(){
  if(page==='Visit'&&origin.current.page){
   const dest=origin.current
   visitReturn.current='';origin.current={page:'',query:''}
   open(dest.page);search(dest.query);return
  }
  if(visitReturn.current&&['Edit','Groom notes','Cancel','No show','Arrive','Payment','Pay family','Dispatch','Move','Notify','Checkout','Add booking','Collect'].includes(page)){
   const visit=visitReturn.current
   open('Visit',visit);visitReturn.current='';return
  }
  if(owner){
   if(managementToken&&['Owner area','Work tablet','Clients','Visit','Requests','Add booking','Notify','On duty'].includes(page))open(ownerTab==='reports'?'Owner':'')
   else if(managementToken&&['Move','Discount','Extra','Refund','Quote','Collect'].includes(page))open('Visit',id)
   else if(page==='Owner area')lock()
   else if(page==='Service'||page==='Preview')open('Services')
   else open('Owner area')
   return
  }
  if(['Receipts','Privacy notice','Price list','Shopping list','Expenses','Cash-up','Pause'].includes(page)){open('More');return}
  if(demo&&page==='Request appointment'){open('Website');return}
  if(page==='Return'){open('Cash-up');return}
  if(page==='Update expense'||page==='Expense'){open('Expenses');return}
  open(web?'Website':'')
 }
 useEffect(()=>{
  if(web||tour)return
  const suspend=()=>{
   document.querySelectorAll<HTMLInputElement>('.gp input[type=password]').forEach(el=>{el.value=''})
   access.current=null
   if(ownerToken)lock()
   else if(!pending.current)accessEpoch.current++
  }
  const visibility=()=>{if(document.hidden)suspend()}
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('pagehide',suspend)
  return()=>{document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',suspend)}
 },[web,ownerToken,preview])
 useEffect(()=>{
  if(!ownerToken||!demo||tour)return
  let timer:number
  const reset=()=>{clearTimeout(timer);timer=window.setTimeout(()=>{accessEpoch.current++;unlock('');if(!demo)put(null);show('');select('')},300000)}
  reset()
  window.addEventListener('pointerdown',reset);window.addEventListener('keydown',reset)
  return ()=>{clearTimeout(timer);window.removeEventListener('pointerdown',reset);window.removeEventListener('keydown',reset)}
 },[ownerToken])
 async function login(f:Fields){
  const epoch=accessEpoch.current
  wait(true)
  try{
   if(demo){
    if(!await checkDemoPassword(f.password)||epoch!==accessEpoch.current)throw Error()
    unlock('practice')
   }else throw Error()
   open('Owner area')
  }catch{warn('Owner sign-in failed. Check your details.')}finally{wait(false)}
 }
 const selectDate=(d:string)=>{pick(d);filterBy('All')}
 const swipe=useDiarySwipe(n=>selectDate(plus(date,n)))
 useEffect(()=>{if(!toast)return;const handle=setTimeout(()=>{say('');offer(null)},undo?10000:3600);return()=>clearTimeout(handle)},[toast,undo])
 useEffect(()=>{
  let live=true
  async function refresh(){
   if(pending.current)return
   try{
    let next:Diary
    if(preview){
     if(businessDay.current!==day())lock()
     else tick(Date.now())
     return
    }
    if(demo)next=fromCache()
    else{
     const {data,error}=desk?await desk({}):await supabase.functions.invoke('parlour',{headers:ownerToken?{Authorization:'Bearer '+ownerToken}:undefined,body:{mode:web?'web':ownerToken?'owner':'staff'}})
     if(!web&&data?.message&&['Please sign in again.','No access.','Only the owner can sign in here.'].includes(data.message)){if(live){put(null);lock();accessEpoch.current++}throw Error()}
     if(error||!data?.state)throw Error()
     if(base.current===-1)base.current=data.state.rev
     next=data.state
    }
    if(!live||pending.current)return
    down(false)
    const rollover=businessDay.current!==day()
    if(rollover){
     if(!demo&&!web){lock();return}
     businessDay.current=day()
     if(!web){access.current=null;ask(null);show('');select('');warn('');selectDate(day());unlock('')}
    }
    put(old=>rollover&&ownerToken&&!demo?null:!old||rollover||(web&&!demo)||next.rev>old.rev?next:old)
   }catch{if(live)down(true)}
   tick(Date.now())
  }
  void refresh()
  const timer=setInterval(refresh,20000)
  const resume=()=>{if(!document.hidden)void refresh()}
  document.addEventListener('visibilitychange',resume)
  window.addEventListener('focus',refresh);window.addEventListener('storage',refresh)
  return()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',resume);window.removeEventListener('focus',refresh);window.removeEventListener('storage',refresh)}
 },[web,ownerToken,preview])
 useEffect(()=>{
  if(!s||web)return
  const keys=new Set(s.visits.filter(x=>holds(x,Date.now())).map(x=>x.group))
  if(seen.current&&[...keys].some(k=>!seen.current!.has(k))){beep();say('New request in the diary')}
  seen.current=keys
 },[s,web])
 if(!s)return <div className="gp center"><Brand/>{offline?'Unable to load the diary. Check the connection and refresh.':'Opening Groomers…'}{offline&&<button onClick={()=>location.reload()}>Retry</button>}</div>
 const visits=s.visits.map(v=>v.status==='Request'&&!holds(v,now)?v.original?{...v,...v.original,status:'Booked' as const,original:undefined,proposed:false}:{...v,status:'Expired' as const}:v)
 const v=visits.find(x=>x.id===id)
 const today=day(now)
 const group=(x:Visit)=>visits.filter(y=>y.group===x.group&&y.status==='Request')
 const requests=visits.filter(x=>x.status==='Request'&&group(x)[0].id===x.id)
 const till=report(s,today)
 const list=visits.filter(x=>((x.left?stamp(x.left).slice(0,10):x.date)===date||(date===today&&active(x)))&&x.status!=='Request').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))
 const filtered=list.filter(x=>filter==='All'?!['Cancelled','Expired','No show','Collected'].includes(x.status):filter==='Here'?x.status==='Here':filter==='History'?['Cancelled','Expired','No show','Collected'].includes(x.status):x.status===filter)
 const count=s.shifts.filter(x=>!x.end&&stamp(x.start).startsWith(today)).length
 const practiceTeam=tour?practiceStaff().filter(p=>!s.retired?.includes(p.id)):[]
 const sampleCode=practiceTeam.find(p=>s.shifts.some(x=>!x.end&&x.staff===p.id))||practiceTeam.find(p=>p.id==='b')||practiceTeam[0]
 const hint=preview?.pin||sampleCode?.code
 const closed=!!till.closed&&!count
 const opening=!till.opening&&s.requiresOpening
 const paused=pausedNow(s,now)
 const balance=v?total(s,v).due:0
 const previous=v?visits.filter(x=>x.id!==id&&x.pet===v.pet&&x.status==='Collected').sort((a,b)=>b.date.localeCompare(a.date)):[]
 const matches=v?visits.filter(x=>x.pet!==v.pet&&x.status==='Collected'&&(tel(x.phone)===tel(v.phone)||x.name.toLowerCase()===v.name.toLowerCase())):[]
 const peopleList=page!=='Clients'?[]:visits.filter(x=>!['Request','Cancelled','Expired','No show'].includes(x.status)&&[x.name,x.phone,x.client,x.breed].join(' ').toLowerCase().replace(/\s/g,'').includes(query.toLowerCase().replace(/\s/g,''))).sort((a,b)=>b.date.localeCompare(a.date))
 const save=async(c:Command,token?:string,verified=false):Promise<boolean>=>{
  if(pending.current||!s)return false
  if(offline&&!demo){warn('Connection lost. Check the diary before trying again.');return false}
  if(!verified&&!owner&&!web&&!instant(c.action)&&!['Clock','Request'].includes(c.action)&&(c.action!=='Book'||!access.current||access.current.expiry<Date.now())){
   warn('')
   const title=c.action==='Pause'?(c.fields?.state==='resume'?'Resume online requests?':'Pause online requests?'):c.action==='Close'?'Cash up':c.action==='Book'?'Verify booking':c.action==='Expense'?'Save expense':c.action==='Update expense'?'Save changes':c.action==='Accept'?'Accept request':c.action==='Move'?'Confirm new time':'Staff approval'
   return new Promise(resolve=>ask({title,cancel:()=>{ask(null);warn('');resolve(false)},submit:async pin=>{
    if(c.action==='Book'){
     wait(true)
     try{await authorize(pin)}catch(e){warn(e instanceof Error?e.message:'Check your code.');return}finally{wait(false)}
    }
    pinFailed.current=false
    const ok=await save({...c,fields:{...c.fields,pin}},token,true)
    if(!ok&&pinFailed.current)return
    ask(null);resolve(ok)
   }}))
  }
  const bookingPass=c.action==='Book'&&!owner?access.current:null
  if(bookingPass)c={...c,key:bookingPass.key}
  if(pending.current||!s)return false
  if(!instant(c.action)&&base.current!==s.rev&&c.action!=='Request'){warn('The diary changed. Close and review the latest details before saving.');return false}
  pending.current=true;wait(true);warn('')
  try{
   let next:Diary
   const epoch=accessEpoch.current
   const dataFields={...c.fields}
   const {pin,photo}=dataFields
   delete dataFields.pin;delete dataFields.photo
   
   c={...c,fields:dataFields}
   if(practice){
    const commit=()=>{
     const cur=preview?s:fromCache()
     if(cur.rev!==s.rev){put(cur);throw Error('The diary changed. Review the latest entries before saving.')}
     const bookedBy=bookingPass?cur.shifts.find(x=>!x.end&&x.id===bookingPass.shift):null
     if(bookingPass&&!bookedBy)throw Error('Clock in and restart this booking.')
     const who:Actor=bookedBy?{id:bookedBy.staff,name:bookedBy.name,role:'staff'}:c.action==='Request'?guest:owner?actor:instant(c.action)?{role:'staff',id:'desk',name:'Work tablet'}:localOperator(pin)
     if(photo&&['Expense','Update expense'].includes(c.action))dataFields.receipt='attached'
     const res=apply(cur,who,c)
     if(photo&&['Expense','Update expense'].includes(c.action))res.entries.find(x=>x.id===(c.action==='Expense'?c.key:c.id))!.receipt='data:image/jpeg;base64,'+photo
     if(!preview)savePractice(res)
     return res
    }
    next=!preview&&!tour&&navigator.locks?await navigator.locks.request(cache,commit):commit()
   }else{
    if(!web)beginSave(c.key)
    const {data,error}=managementToken&&['Collect','Reopen'].includes(c.action)?await signedRequest({command:c,rev:s.rev},managementToken):desk?await desk({command:c,rev:s.rev,pin,photo,bookingPass}):await supabase.functions.invoke('parlour',{headers:ownerToken?{Authorization:'Bearer '+ownerToken}:undefined,body:web?{mode:'web',command:c,token}:{mode:ownerToken?'owner':'staff',command:c,rev:s.rev,pin,photo,bookingPass}})
    if(!web&&!error&&data&&!data.message?.startsWith('Unable to confirm')){
     finishSave(c.key)
     reviewSave(old=>old.filter(id=>id!==c.key))
    }
    if(epoch!==accessEpoch.current){say('Owner area locked. Verify the last change before repeating.');return false}
    if(error)throw Error('Save unconfirmed. Refresh and verify before repeating.')
    if(data.locked){warn('Check the work tablet registration.');return false}
    if(data.conflict){if(data.state)put(data.state);throw Error('The diary changed. Check the latest details before retrying.')}
    if(data.message)throw Error(data.message)
    next=data.state
   }
   put(next);tick(Date.now())
   if(c.action==='Book'){access.current=null;visitReturn.current=''}
   if(c.action==='Book'&&c.fields){selectDate(c.fields.date);tab('diary')}
   if(c.action==='Request')open('Request received')
   else if(c.action==='Move'&&v){
    visitReturn.current='';origin.current={page:'',query:''}
    const proposed=next.visits.find(x=>x.id===v.id)!
    selectDate(proposed.date);notify(proposed,'Proposal',next.visits)
   }
   else if(c.action==='Accept'&&v){visitReturn.current='';origin.current={page:'',query:''};selectDate(v.date);notify(v,'Confirmation')}
   else if(['Checkout','Close','Pause','Float'].includes(c.action))open()
   else if(['Extra','Discount','Payment','Pay family','Refund','Quote','Edit','Link'].includes(c.action))open('Visit',id)
   else if(c.action==='Clock'){
    if(c.fields?.direction==='in'&&!report(next,day()).opening)open('Float')
    else if(report(next,day()).closed&&!next.shifts.some(x=>!x.end&&stamp(x.start).startsWith(day())))close()
    else open('Clock')
   }
   else if(['Expense','Update expense'].includes(c.action))open('Expenses')
   else if(['Block','Unblock'].includes(c.action))open('Closures')
   else if(c.action==='Remove employee')open('Staff codes')
   else if(['Add supply','Edit supply','Bought','Restore supply','Remove supply'].includes(c.action))open('Shopping list')
   else if(c.action==='Return')open('Cash-up')
   else if(['Review month','Reopen month'].includes(c.action))open('Owner')
   else if(c.action==='Option')open('Services')
   else if(c.action==='Service'){if(dataFields.size!=='All')sizeMenu(dataFields.size);open('Services')}
   else if(c.action==='Correct shift'||c.action==='Add missed shift')open('Owner')
   else close()
   base.current=next.rev
   if(instant(c.action)){
    const dog=next.visits.find(x=>x.id===c.id)!
    offer(c.action==='Undo status'?null:{key:c.key,id:dog.id})
    say(dog.name+(c.action==='Hand over'?' handed over':c.action==='Mark ready'?' is ready':' restored'))
   }else if(c.action==='Checkout')say(c.fields?.amount==='0.00'?'Price corrected':'Payment recorded')
   else say(c.action==='Request'?'Request saved':c.action==='Clock'?(c.fields?.direction==='out'?'Clocked out':'Clocked in'):c.action==='Accept'?'Booking accepted':'Saved to the diary')
   return true
  }catch(e){
   if(!practice&&!web)reviewSave(pendingSaves())
   const msg=e instanceof Error?e.message:'Check the diary before retrying.'
   pinFailed.current=/incorrect code|code not recognised|four-digit|clocked-in employee|staff code is inactive/i.test(msg)
   warn(msg);return false
  }
  finally{pending.current=false;wait(false)}
 }
 async function quick(action:string,x:Visit,key=''){
  if(pending.current||action!=='Undo status'&&lastTap.current.id===x.id&&Date.now()-lastTap.current.at<700)return
  lastTap.current={id:x.id,at:Date.now()}
  await save({action,id:x.id,key:uid(),fields:key?{key}:{}})
  lastTap.current={id:x.id,at:Date.now()}
 }
 function act(action:string,f:Fields={},item=id){
  return save({action,fields:f,id:item,key:requestKey.current||uid()})
 }
 function notify(x:Visit,kind='Ready',records=visits){
  open('Notify',x.id);choose(kind)
  const names=['Confirmation','Proposal'].includes(kind)?records.filter(y=>y.group===x.group&&y.status==='Request'&&y.date===x.date&&y.time===x.time).map(y=>y.name).join(' & '):x.name
  const greeting='Hi '+x.client.split(' ')[0]+', '
  const delivery=['Both','Deliver'].includes(x.transport)
  write(greeting+(kind==='Soon'?names+' should be ready in about 20 minutes.':kind==='Proposal'?'could we see '+names+' on '+nice(x.date)+' at '+x.time+' instead? Please reply to confirm if that works for you.':kind==='Confirmation'?'your booking for '+names+' is confirmed for '+nice(x.date)+' at '+x.time+'.':kind==='Ready'?names+(delivery?' is ready for delivery. We’ll confirm the drop-off with you.':' is ready for you to pick up!'): 'we’re getting in touch about '+names+'’s visit on '+nice(x.date)+'. ')+' — Groomers Dog Parlour')
 }
 const form=(action:string,content:ReactNode,label:string)=> <form className="stack" onSubmit={e=>{e.preventDefault();void act(action,fields(e.currentTarget))}}>{content}<button className={action==='Arrive'?'arrival':action==='Ready'?'markReady':action==='Collect'?'handover':'primary'}>{label}</button></form>
 const button=(label:string,view:string,item='',icon:ReactNode=null,style='')=><button key={label} className={style} onClick={()=>open(view,item)}>{icon}{label}</button>
 const markReady=(x:Visit)=>x.checked?<button disabled={busy} className="markReady" onClick={()=>quick('Mark ready',x)}><Check/>Ready</button>:button('Review care','Groom notes',x.id,null,'markReady')
 const release=(x:Visit)=>{
  const due=total(s,x).due
  if(x.legacy||due<0)return page==='Visit'?<p className="notice">{x.legacy?'Ask the owner to verify the price.':'Resolve the credit with the owner before handover.'}</p>:button('Review','Visit',x.id)
  if(due>0)return button('Must pay','Checkout',x.id,null,'handover')
  if(x.status==='With driver')return button('Confirm delivery','Collect',x.id,null,'handover')
  if(['Both','Deliver'].includes(x.transport))return button('Dispatch','Dispatch',x.id,null,'handover')
  return <button disabled={busy} className="handover" onClick={()=>quick('Hand over',x)}>Hand over</button>
 }
 const history=(items:Visit[])=>items.map(x=><button key={x.id} className="record" onClick={()=>open('Visit',x.id)}><Dog breed={x.breed}/><span><b>{x.name} · {x.client}</b><small>{nice(x.date)} {x.date.slice(0,4)} · {x.status} · {x.title}</small></span></button>)
 function renderPanel(){
 if(!s)return null
 if(page==='Request appointment'&&paused)return <p>We’re catching up. Online requests are temporarily paused. Please contact the parlour or try again later.</p>
 if(['Add booking','Request appointment'].includes(page))return <>
 {page==='Add booking'&&!v&&button('Find a returning dog','Clients','',<Search/>)}
 <Booking s={s} web={page==='Request appointment'} date={page==='Request appointment'?today:date} save={save} previous={v}/></>
 if(page==='Request received')return <><div className="block"><h3>Thanks, we’ll review your request.</h3><p>{demo?'This practice request is now in the diary.':'Your time still needs confirmation. We’ll contact you to agree the details.'}</p></div>
 {!demo&&s.wa&&<a className="btn" href={'https://wa.me/'+tel(s.wa)+'?text='+encodeURIComponent('Hi Groomers, I have a question about my booking request.')}>Ask on WhatsApp</a>}
 <button className="primary" onClick={close}>{demo?'Back to diary':'Done'}</button></>
 if(page==='More')return <>
 <div className="two">{button('Cash-up','Cash-up','',<Wallet/>)}{button('Expenses','Expenses','',<Wallet/>)}</div>
 <div className="two">{button('Shopping list','Shopping list','',<ShoppingBasket/>)}{button('Services & prices','Price list','',<Scissors/>)}</div>
 {button('Find a receipt','Receipts','',<Search/>)}
 {s.launchLocked?<p>Online requests paused for setup</p>:button(paused?'Resume online requests':'Pause online requests','Pause','',<CalendarDays/>)}

 {button(preview?'Exit preview':tour?'Owner view':'Owner login','Owner login','',<UserRound/>,'primary')}
 <details><summary>More tools</summary><div className="stack">
 {button('Privacy notice','Privacy notice')}
 <button onClick={()=>beep(true)}><Volume2/>Test double ping</button>
 {!tour&&!preview&&(demo?<>{button('Customer website','Website','',<Globe/>)}{button('Reset sample day','Reset','',<RotateCcw/>)}</>:<button onClick={()=>lockApp?.()}><LogOut/>Lock tablet</button>)}
 </div></details></>
 if(page==='Privacy notice')return <PrivacyNotice/>
 if(page==='Start shift')return <StaffCode submit={pin=>void act('Clock',{direction:'in',pin})}/>
 if(page==='Receipts')return <Receipts s={s} initial={date} practice={practice}/>
 if(page==='Clock')return <ShiftPanel run={act} s={s} closing={!!till.closed}/>
 if(page==='Pause')return <Pause run={act} paused={paused}/>
 if(page==='Shopping list')return <Shopping run={act} s={s}/>
 if(page==='Expenses')return <>
 {!till.closed&&button('Record expense','Expense','',<Plus/>,'handover')}
 <ExpenseList open={open} date={today} s={s}/></>
 if(page==='Expense'||page==='Update expense')return <Expense run={act} s={s} item={s.entries.find(x=>x.id===id)}/>
 if(['Float','Return','Cash-up'].includes(page))return <Cash s={s} page={page} open={open} run={act}/>

 if(page==='Owner login')return <form className="stack" onSubmit={e=>{e.preventDefault();const data=fields(e.currentTarget);e.currentTarget.querySelector<HTMLInputElement>('input[type=password]')!.value='';void login(data)}}>
 {!demo&&<label>Owner email<input name="email" type="email" autoComplete="username" required/></label>}
 <label>Owner password<input type="password" autoFocus={demo} name="password" autoComplete="off" required/></label>
 <button className="primary">Open management</button></form>
 if(page==='Work tablet'&&managementToken&&!tour)return <WorkTablet token={ownerToken} paired={paired} exit={lock}/>
 if(page==='Owner area'&&owner)return <>
 {demo&&!tour&&button('Monthly reports','Owner','',<ChartColumn/>,'primary')}
 {button('Edit services & prices','Services','',<Scissors/>)}
 {button('Staff codes','Staff codes','',<Users/>)}
 {button('Closures','Closures','',<CalendarDays/>)}

 {button('Booking settings','Settings','',<Settings/>)}
 {previewStaff&&<button onClick={()=>previewStaff(s.services)}><Tablet/>Staff preview</button>}
 {till.closed&&(paired||demo)&&button('Reopen till','Reopen')}
 <details><summary>Change a charge or record a refund</summary><p>Choose a visit to apply a discount, add a charge or log money returned to a customer.</p><label>Find a visit<input value={query} onChange={e=>search(e.target.value)}/></label>{history(visits.filter(x=>x.status!=='Request'&&(query.trim()||x.date===today)&&[x.client,x.name,x.phone].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>b.date.localeCompare(a.date)))}</details>
 {demo&&!tour&&<button onClick={lock}><LogOut/>Lock management</button>}</>
 if(owner&&page==='Staff codes')return <>{tour&&<p className="previewHint">Use made-up names and PINs only.</p>}<TeamAdmin token={ownerToken} run={act} s={s}/></>
 if(page==='Reset'&&!tour)return <><p>Replace the fictional data on this device. Choose where to start.</p><button onClick={()=>{localStorage.setItem(cache,JSON.stringify(openingSample()));location.reload()}}>Before opening</button><button onClick={()=>{localStorage.removeItem(cache);location.reload()}}>Busy day</button></>
 if(page==='Clients')return <><label>Search by client, phone, dog or breed<input autoFocus value={query} onChange={e=>search(e.target.value)} /></label>
 {peopleList.length?history(peopleList.filter((x,i,a)=>a.findIndex(y=>x.pet===y.pet)===i)):<p>No matches.</p>}{button('New booking','Add booking','',<Plus/>)}</>
 if(page==='On duty')return count?s.shifts.filter(x=>!x.end&&stamp(x.start).startsWith(today)).map(x=><div className="between block" key={x.id}><b>{x.name}</b><span>Since {stamp(x.start).slice(-5)}</span></div>):<p>No one has clocked in today.</p>
 if(page==='Requests')return requests.length?requests.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).map(x=><button key={x.id} className="record requestLine" onClick={()=>open('Visit',x.id)}><span>{group(x).map(d=>d.name).join(' & ')}<small>{nice(x.date)} at {x.time}</small></span><b>{x.proposed?'Awaiting reply':'Review'}</b></button>):<p>No requests waiting.</p>
 if(page==='Closures'&&owner)return <Closures s={s} run={act}/>
 if(page==='Settings'&&owner)return form('Settings',<>
 <label>Maximum dogs at once<input type="number" min="1" max="50" name="limit" required defaultValue={s.limit}/><small>Requests, scheduled visits and dogs still waiting for collection share this limit.</small></label>
 <label>Minimum notice in minutes<input required type="number" min="30" max="1440" name="notice" defaultValue={s.notice}/></label>
 <label>Minutes between arrival choices<input required type="number" min="5" max="120" name="interval" defaultValue={s.interval}/></label>
 <label>How many days ahead<input required type="number" min="1" max="365" name="advance" defaultValue={s.advance}/></label>
 <p>Staff approve requests. Holds expire after 24 hours or at the requested arrival time. Use the pause control in More for temporary delays.</p></>,'Save settings')
 if(page==='Price list'||page==='Services')return <Menu s={s} edit={owner} open={open} size={menuSize} setSize={sizeMenu}/>
 if(page==='Preview')return <Preview s={s} size={menuSize}/>
 if(page==='Service')return form('Service',<ServiceFields s={s} item={s.services.find(x=>x.id===id)} size={menuSize}/>,'Save service')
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
 const batch=request?group(v):[v]
 const acceptable=!request||fits(s,v.date,v.time,batch.map(x=>x.mins),false,now,batch.map(x=>x.id))
 if(page==='Pay family'){
  const expected=family.reduce((n,x)=>n+total(s,x).due,0)
  return form(page,<>{family.map(x=><div className="between" key={x.id}>{x.name}<b>{money(total(s,x).due)}</b></div>)}
  <input type="hidden" name="expected" value={expected}/>
  <label>Payment method<select name="method"><option>Cash</option><option>Card</option><option>EFT</option></select></label>
  <label className="tick"><input type="checkbox" name="paid" value="yes" required/>I verified the full payment of {money(expected)}.</label></>,'Record family payment')
 }
 if(page==='Visit')return <>
 {v.readyAt&&<p>Ready at {stamp(v.readyAt).slice(-5)}</p>}
 {v.alerted&&<p>Last contact action · {stamp(v.alerted).replace('T',' ')}. Confirm delivery in WhatsApp.</p>}
 <Summary v={v} s={s}/>
 {request&&group(v).filter(x=>x.id!==v.id).map(x=><Summary key={x.id} v={x} s={s}/>)}
 {request&&<>
 {v.proposed&&<div className="notice">Awaiting customer reply · {nice(v.date)} at {v.time}{v.original&&<p>Original appointment held · {nice(v.original.date)} at {v.original.time}</p>}</div>}

 {acceptable?<button className="primary" onClick={()=>act('Accept')}><Check/>{v.proposed?'Customer agreed · confirm booking':batch.length>1?'Accept all '+batch.length+' dogs':'Accept request'}</button>:
 form('Accept',<><p className="notice">Outside current availability</p><input type="hidden" name="override" value="yes"/><label>Reason to override<input name="overrideReason" required/></label></>,'Accept with override')}
 {v.proposed&&<button onClick={()=>notify(v,'Proposal')}>Reopen proposal</button>}
 {v.original&&<button onClick={()=>act('Withdraw proposal')}>Keep original appointment</button>}
 </>}
 {!owner&&booked&&v.date<=today&&button('Check in','Arrive',id,<Check/>,'arrival')}
 {!owner&&v.status==='Here'&&<div className="two">{markReady(v)}<button onClick={()=>notify(v)}><MessageCircle/>Notify</button></div>}
 {!owner&&(ready||v.status==='With driver')&&release(v)}
 {!owner&&(v.status==='Here'&&v.checked||ready&&!v.done)&&button('Record grooming details','Groom notes',id,<Scissors/>)}
 {!owner&&isActive&&delivery&&v.status==='Ready'&&balance>0&&button('Send with driver','Dispatch',id,<Truck/>)}
 {owner&&(paired||demo)&&isActive&&(balance!==0||v.legacy)&&button('Handover exception','Collect',id)}
 {v.legacy&&owner&&v.status!=='Collected'&&button('Verify agreed price','Quote',id)}
 {!owner&&!request&&!ready&&v.status!=='With driver'&&!v.legacy&&balance>0&&button('Take payment · '+money(balance),'Payment',id,<Wallet/>)}
 {!owner&&family.length>1&&family.includes(v)&&button('Pay for '+family.length+' dogs together','Pay family',id)}
 {owner&&!request&&!v.legacy&&<details><summary>Discount, extra or refund</summary><div className="stack">{button('Discount','Discount',id)}{button('Extra charge','Extra',id)}{button('Refund','Refund',id)}</div></details>}
 <div className="two"><button onClick={()=>notify(v,ready?'Ready':'Question')}><MessageCircle/>Contact</button>{practice?<button onClick={()=>say('Phone calls disabled in practice')}><Phone/>Call</button>:<a className="btn" href={'tel:+'+tel(v.phone)}><Phone/>Call</a>}</div>
 {!owner&&(request||booked||isActive)&&button('Edit instructions & details','Edit',id)}
 {(request||booked||v.status==='Expired')&&button('Reschedule','Move',id)}
 {!owner&&<>{booked&&button('Cancel visit','Cancel',id)}
 {booked&&at(v.date,v.time)<=now&&button('Mark no-show','No show',id)}</>}
 {v.status==='Collected'?button('Book again','Add booking',id,<Plus/>):previous[0]&&button('Book another visit','Add booking',previous[0].id,<Plus/>)}
 {previous.length>0&&<details><summary>Previous visits · {previous.length}</summary>{history(previous)}</details>}
 {!owner&&matches.length>0&&(request||booked||v.status==='Here')&&<details><summary>Possible match · check previous records</summary>
 {matches.map(x=><div key={x.id} className="stack"><Summary v={x} s={s}/><button onClick={()=>act('Link',{previous:x.id})}>Confirm same dog</button></div>)}</details>}
 {owner&&v.exception&&<p className="warning">Handover approved by {responsible(v.exception)} · {v.exception.reason}</p>}
 {owner&&<details><summary>Visit record</summary>
 {s.events.filter(e=>e.id===v.id||e.id===v.group||e.visits?.includes(v.id)).map((e,i)=><div className="entry" key={i}><b>{e.action}</b> {stamp(e.at).replace('T',' ')}<small>{responsible(e)}</small>{e.onDuty&&<small>On duty · {e.onDuty.map(x=>x.name).join(', ')}</small>}{e.action==='Checkout'&&<small>{e.details}</small>}{e.work&&<p>{e.work}</p>}{e.reason&&<small>{e.reason}</small>}</div>)}
 </details>}
 <details><summary>Payment history</summary>{s.entries.filter(x=>x.visit===id).map(x=><p key={x.id}>{stamp(x.at).replace('T',' ')} · {x.kind} {money(x.amount)} {x.amendment&&money(x.amendment.from)+' → '+money(x.amendment.to)} {x.method} {x.reason} {owner&&responsible(x)}</p>)}</details></>
 if(page==='Edit')return form(page,<><Questions dog={v}/>{!v.done&&<Plan dog={v} s={s}/>}{(['client','phone','cut','note','care','address','driver'] as const).filter(key=>v.transport!=='None'||!['address','driver'].includes(key)).map((x,i)=><label key={x}>{['Contact','Phone','Cut','Instructions for the groomer','Care alerts','Address and preferred time','Driver'][i]}<input name={x} defaultValue={v[x]}/></label>)}</>,'Save details')
 if(page==='Arrive')return form(page,<><Summary v={v} s={s}/>{previous[0]&&<p>Last groom · {previous[0].done} {previous[0].products}</p>}
 <label className="tick"><input name="checked" type="checkbox" value="yes" required/>I’ve confirmed the instructions and care notes.</label></>,'Check in '+v.name)
 if(page==='Move')return form(page,<><Times date={when} setDate={move} s={s} ids={batch.map(x=>x.service)} move={v}/></>,'Confirm new time')
 if(['Cancel','No show'].includes(page))return form(page,<><Summary v={v} s={s}/><p>Remove this dog from the schedule. Any payment stays on record until refunded separately.</p><Why/></>,'Confirm '+page.toLowerCase())
 if(page==='Checkout')return <Checkout v={v} s={s} run={act}/>
 if(page==='Groom notes')return form('Groom notes',<><Summary v={v} s={s}/><Work v={v} actor={actor} s={s}/></>,ready?'Save details':'Save and mark ready')
 if(page==='Notify'){
  const action=!owner&&v.status==='Here'&&['Ready','Soon'].includes(message)
  return <form className="stack" onSubmit={async e=>{
   e.preventDefault()
   const data=fields(e.currentTarget)
   const send=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='wa'
   const target='https://wa.me/'+tel(v.phone)+'?text='+encodeURIComponent(copy)
   const tab=send&&!practice&&!action?window.open('about:blank','_blank'):null
   if(tab)tab.opener=null
   if(action&&!(await act(message==='Ready'&&v.checked?'Mark ready':message,{...data,contact:send?'draft':'called'}))){tab?.close();return}
   if(!action)close()
   if(send){if(practice)say('Practice only · no WhatsApp sent');else if(tab)tab.location.href=target;else location.assign(target)}
  }}>
  <Summary s={s} v={v}/>
  {!owner&&v.status==='Here'&&<div className="two"><button type="button" className={message==='Ready'?'selected':''} onClick={()=>notify(v)}>Ready now</button><button type="button" className={message==='Soon'?'selected':''} onClick={()=>notify(v,'Soon')}>In 20 minutes</button></div>}
  {action&&message==='Ready'&&!v.checked&&<Work v={v} actor={actor} s={s}/>}
  <label>WhatsApp draft<textarea rows={4} required value={copy} onChange={e=>write(e.target.value)}/></label>
  <p>{practice?'Practice only. No messages leave this page.':'Opening WhatsApp shares the number and draft with WhatsApp. Check the recipient and leave out private details. You still need to send it.'}</p>
  <button value="wa" className="primary"><MessageCircle/>{practice?'Try WhatsApp draft':'Open WhatsApp'}</button>
  {action&&message==='Ready'&&<button value="manual">Already called · save as ready</button>}</form>
 }
 if(page==='Collect'||page==='Dispatch')return form(page,<><Summary s={s} v={v}/>
 {v.status==='Here'&&!v.done&&<Work v={v} actor={actor} s={s}/>}
 {page==='Dispatch'?<label>Driver<input required name="driver" defaultValue={v.driver}/></label>:<>
 {(balance!==0||v.legacy)&&<Settlement balance={balance} owner={owner} canTake={!owner&&balance>0&&!v.legacy&&!till.closed}/>}
 <label>Confirmed recipient<input required name="collector" defaultValue={v.client}/></label>

 </>}</>,page==='Collect'?'Confirm handover':'Confirm dispatch')
 return null
 }

 const website=page==='Website'
 const closedDay=!s.hours[new Date(date+'T12:00Z').getUTCDay()]
 const protectedTimes=visits.filter(x=>x.original?.date===date&&x.proposed)
 const startScreen=!managementToken&&!web&&!website&&(!!till.closed||opening||count===0)
 const big=!gate&&['Price list','Services','Preview','Owner','Add booking'].includes(page)
 const help={Preview:'Customer preview',Service:'Service details',Services:'Services & prices','Start shift':'Staff code',Receipts:'Find a receipt',Checkout:'Take payment','Groom notes':'Grooming details',Requests:'Booking requests','Owner area':'Management',Pause:paused?'Resume requests':'Pause requests',Expense:'Record expense',Arrive:'Check in',Collect:'Hand over',Soon:'Nearly ready',Close:'Close the till',Visit:v?.status==='Request'?'Booking request':'Visit details',Quote:'Verify agreed price',Move:'Reschedule',Dispatch:'Send with driver',Notify:'Contact customer',Float:'Opening float',Owner:'Monthly reports',Clock:'Clock in / out',Return:'Return change',Option:'Cut or extra',Settings:'Booking settings'} as Record<string,string>
 const ownerNav=<>
 <nav aria-label="Owner">
  <button disabled={busy} className={ownerTab==='diary'?'navOn':''} onClick={()=>{tab('diary');open();selectDate(today)}}><BookOpen/>Diary</button>
  <button disabled={busy} className={ownerTab==='reports'?'navOn':''} onClick={()=>{tab('reports');open('Owner')}}><ChartColumn/>Monthly overview</button>
  <button disabled={busy} aria-haspopup="dialog" onClick={()=>open('Owner area')}><MenuIcon/>Manage</button>
 </nav>
 <div className="line ownerActions">
  {!tour&&<button disabled={busy} aria-haspopup="dialog" onClick={()=>open('Work tablet')}><Tablet/>Work tablet</button>}
  {!tour&&<button disabled={busy} className="lockOwner" onClick={lock} aria-label={paired?'Return to staff screen':'Sign out'}><LogOut/>{paired?'Staff screen':'Sign out'}</button>}
 </div></>
 if(managementToken&&ownerTab==='reports')return <>
 <Reports offline={offline} token={ownerToken} s={s} run={act} close={close} busy={busy} error={page==='Owner'?error:''} actions={ownerNav}/>
 {page!=='Owner'&&<div className={'gp ownerOverlay'+(big?' wide':'')}>
 <Modal key={page+id} title={help[page]||page} close={close} busy={busy} error={offline?'Connection lost. Totals may be out of date.':error}>
 {interrupted.length>0&&<p role="alert">Check the last interrupted save before repeating it.</p>}
 {renderPanel()}
 </Modal></div>}
 </>
 if(page==='Owner'&&owner&&!managementToken)return <Reports offline={offline} token={ownerToken} s={s} run={act} close={close} busy={busy} error={error}/>
 return <div className={'gp'+(big?' wide':'')} onPointerDown={()=>{if(!audio.ctx&&!web)try{audio.ctx=new AudioContext()}catch{/* optional */}}}>
 {preview&&<div className="staffPreview"><strong>Staff preview</strong><span>Practice PIN <b>{preview.pin}</b></span><span>Sample data only. Changes are discarded.</span><button onClick={lockApp}>Exit preview</button></div>}
 {interrupted.length>0&&<div role="alert" className="notice between">A save was interrupted. Check the latest records before repeating it.<button onClick={()=>{acknowledge(interrupted);reviewSave([])}}>Dismiss</button></div>}
 {(!startScreen||web||website)&&<header><div className={managementToken?'wrap top reportNav':'wrap top'}>{managementToken?ownerNav:<>{(web||website)&&<Brand/>}
 {!web&&!website&&!closed&&<nav><button className="navOn" onClick={()=>{selectDate(today);close()}}><BookOpen/>Diary</button>
 {button('Clients','Clients','',<Users/>)}

 {button('More','More','',<Ellipsis/>)}</nav>}
 {website&&demo?<button onClick={()=>open()}>Back to diary</button>:!web&&!closed?<button className="teamCount" onClick={()=>open('Clock')}><Clock3/>Clock in / out</button>:null}</>}
 </div></header>}
 {error&&!page&&!gate&&<div role="alert" className="bad between">{error}<button onClick={()=>warn('')}>Dismiss</button></div>}
 {offline&&<div role="alert"  className="bad">Connection lost. Check the latest records before trying again.</div>}
 {web||website?<main className="wrap publicShop">
 <div className="hero"><div className="stack"><b className="eyebrow">Plumstead · Cape Town</b>
 <h1>A fresh cut for your best friend.</h1>
 <p>Tell us how your dog likes to be groomed. Choose a visit for one dog or bring the whole family.</p>
 {paused?<div className="notice">We’re catching up. Online requests are paused {s.pauseUntil?'until '+nice(stamp(s.pauseUntil).slice(0,10))+' at '+stamp(s.pauseUntil).slice(-5):'for now'}. Please contact us or try again later.</div>:button('Request an appointment','Request appointment','',<CalendarDays/>,'primary')}
 {demo&&<p>Practice website · fictional requests only</p>}</div>
 <div className="pack"><Dog breed="terrier"/><Dog breed="golden retriever"/><Dog breed="poodle"/></div></div>
 <div className="shopgrid"><section className="paper stack"><h2>Grooming menu</h2>{s.services.filter(x=>x.active).map(x=><div className="between price" key={x.id}><div><b>{x.name}</b><small>{x.mins} minutes · {x.size||'All'} size</small></div><strong>{money(x.price)}</strong></div>)}<p>We’ll confirm your request and agree on any extras before the groom.</p></section>
 <section className="paper stack"><h2>Plan your visit</h2>{['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((x,i)=><div className="between" key={x}>{x}<b>{s.hours[(i+1)%7]?.join(' – ')||'Closed'}</b></div>)}
 {s.contact?.address&&<p>{s.contact.address}</p>}
 {s.contact?.phone&&<a href={'tel:+'+tel(s.contact.phone)} className="btn"><Phone/>{s.contact.phone}</a>}
 {s.contact?.email&&<a href={'mailto:'+s.contact.email}>{s.contact.email}</a>}
 {s.wa&&!demo&&<a className="btn" href={'https://wa.me/'+tel(s.wa)}>WhatsApp the parlour</a>}</section></div>
 <footer><a href={privacyHref}>Privacy notice</a>{!demo&&<> · <a href="/terms">Terms</a> · <a href="/booking-policy">Booking policy</a></>}</footer></main>:
 startScreen?<main className="startDay">
 <img src="/logo-transparent-optimized.png" alt="Groomers Dog Parlour"/>
 <h1>{closed?'Day closed':till.closed?'Cash-up saved':count?'Opening float':'Start your shift'}</h1>
 {till.closed&&!closed&&button('Clock out','Clock','',<Clock3/>,'handover')}
 {!till.closed&&button(count?'Count float':'Clock in',count?'Float':'Start shift','',<Clock3/>,'handover')}
 {!closed&&!preview&&button(tour?'Owner view':'Owner login','Owner login','',null,'bare')}
 {closed&&demo&&!tour&&button('Start another sample day','Reset')}
 {closed&&!preview&&button(tour?'Owner view':'Owner login','Owner login')}
 {!practice&&<button onClick={()=>lockApp?.()}>Lock tablet</button>}
 <PrivacyLink/>
 </main>:
 <main className="wrap journal" {...swipe}>
 {managementToken&&<div className="ownerStrip"><button onClick={()=>open('On duty')}><Users/>{count} on duty</button>{button('Clients','Clients','',<Search/>)}</div>}
 <div className="between diaryHeading">
 <div className="dayTitle"><button aria-label="Previous day" onClick={()=>selectDate(plus(date,-1))}><ChevronLeft/></button>
 <h1><label>{nice(date,true)}{date.slice(0,4)!==today.slice(0,4)?' '+date.slice(0,4):''}<input aria-label="Diary date" type="date" value={date} onChange={e=>{if(e.target.value)selectDate(e.target.value)}} onClick={e=>{try{e.currentTarget.showPicker()}catch{/* Native date control */}}}/></label></h1>
 <button aria-label="Next day" onClick={()=>selectDate(plus(date,1))}><ChevronRight/></button></div>
 <div className="line controls">
 <RequestBell count={requests.length} open={()=>open('Requests')}/>
 {s.launchLocked||managementToken&&paused?<span className="pausedWarning" role="status" aria-label="Online requests paused"><TriangleAlert aria-hidden/><span>Requests paused</span></span>:paused&&<button className="pausedWarning" aria-label="Online requests paused. Resume" onClick={()=>open('Pause')}><TriangleAlert/><span>Requests paused</span></button>}
 {button('Add booking','Add booking','',<Plus/>,'primary')}</div></div>

 <div className="journalPage">
 <section className="paper diary"><div className="tabs">
 {['All','Here','Ready','History'].map((x,i)=><button className={filter===x?'on':''} key={x} onClick={()=>filterBy(x)}>{['Schedule','In care','Ready','History'][i]}{i<3&&<span>{i===0?list.filter(v=>['Booked','Here','Ready','With driver'].includes(v.status)).length:i===1?list.filter(x=>x.status==='Here').length:list.filter(x=>x.status==='Ready').length}</span>}</button>)}</div>
 {filter==='All'&&closedDay&&<p className="notice">Closed for online bookings</p>}
 {filter==='All'&&protectedTimes.map(x=><button className="record pendingRow" key={'hold'+x.id} onClick={()=>open('Visit',x.id)}><time>{x.original?.time}</time><b>{x.name}</b><span>Original time held</span></button>)}
 {filtered.map(x=>{
 const here=x.status==='Here',booked=x.status==='Booked',ready=x.status==='Ready',warn=x.care!=='None reported'
 return <div className="row" key={x.id}>
 <button className="visit" onClick={()=>open('Visit',x.id)}>
 <time>{x.date===date?x.time:nice(x.date)}</time>
 <div className="identity"><b>{x.name}</b><small>{x.breed||x.size}</small></div>
 <div className="service"><span>{x.title.replace(/^(Small|Medium|Large) dog /i,'').replace(/^full/,'Full')}{x.addOns?' + '+x.addOns.split('|').length:''}</span>
 <Manner compact value={x.temper||x.behaviour}/>{warn&&<small className="care"><TriangleAlert size={14}/>{careLabel(x.care)}</small>}</div>
 <span className={'status '+(here?'here':ready?'ready':booked?'booked':'')}>{ready&&<Check size={15}/>}{here?'In care':x.status}</span></button>
  {managementToken?<button className={total(s,x).due>0?'owing':'viewOnly'} onClick={()=>open('Visit',x.id)}>{total(s,x).due>0?money(total(s,x).due)+' due':total(s,x).due<0?'Credit':'Details'}</button>:here?<div className="hereActions">{markReady(x)}<button className="notify" aria-label={'Notify '+x.name} onClick={()=>notify(x)}><MessageCircle size={17}/></button></div>:ready||x.status==='With driver'?release(x):booked&&x.date<=today?button('Check in','Arrive',x.id,null,'arrival'):button('Details','Visit',x.id)}
 </div>})}
 {!filtered.length&&!(filter==='All'&&protectedTimes.length)&&<div className="empty"><PawPrint/><h3>{filter==='All'?'No visits scheduled':'Nothing here yet'}</h3>{filter==='All'&&<p>Choose another day or add a booking.</p>}</div>}
 </section></div></main>}
 {gate&&<Modal key="pin" title="Staff code" noClose={gate.title==='Add booking'} close={gate.cancel} busy={busy} error={error}>{hint&&<p className="previewHint">Practice PIN {hint}</p>}<StaffCode submit={gate.submit}/></Modal>}
 {page&&!website&&page!=='Owner'&&<Modal key={page+id} title={help[page]||page} close={close} busy={busy} error={gate?'':error}>{hint&&(preview||['Start shift','Clock'].includes(page))&&<p className="previewHint">Practice PIN {hint}</p>}{renderPanel()}</Modal>}
 {toast&&<div role="status" className="toast">{toast}{undo&&<button onClick={()=>{const x=visits.find(d=>d.id===undo.id);if(x)void quick('Undo status',x,undo.key)}} disabled={busy}>Undo</button>}</div>}
 </div>
}
