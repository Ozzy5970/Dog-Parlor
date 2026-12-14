import {useState,useEffect} from 'react'
import {Camera,Trash2,Download,Check,Plus,Pencil,Undo2,Wallet,Users,ChevronRight} from 'lucide-react'
import {receipts,refOf,closures,day,money,report,stamp,options,preset,staffRef,responsible} from '../../supabase/functions/_shared/diary'
import type {Diary,Entry,Fields} from '../../supabase/functions/_shared/diary'
import {fields,nice} from './format'
import {demo,practiceStaff,savePracticeStaff} from './runtime'
import {supabase} from '../lib/supabase'

export type Run=(action:string,f?:Fields,item?:string)=>Promise<boolean>
type Open=(page:string,id?:string)=>void
export function Pin({focus=false}:{focus?:boolean}){
 return <label>Staff code<input name="pin" autoFocus={focus} autoComplete="off" type="password" inputMode="numeric" enterKeyHint="go" required pattern="[0-9]{4}" maxLength={4}/></label>
}
function Rands({label}:{label:string}){
 return <label>{label}<input type="text" inputMode="decimal" name="amount" pattern="[0-9]+([.,][0-9]{1,2})?" required placeholder="R 0.00"/></label>
}
export function ShiftPanel({run,s,closing=false}:{run:Run,s:Diary,closing?:boolean}){
 const [direction,set]=useState(closing?'out':''),[why,reasonChoice]=useState('End of shift')
 const latest=new Map(s.shifts.filter(x=>stamp(x.start).startsWith(day())||!x.end).sort((a,b)=>a.start.localeCompare(b.start)).map(x=>[x.staff,x]))
 const out=direction==='out'
 const [reason,setReason]=useState('')
 if(!direction)return <>
 <div className="two punches"><button className="handover" onClick={()=>set('in')}>Clock in</button><button onClick={()=>set('out')}>Clock out</button></div>
 {[...latest.values()].map(x=><div key={x.id} className="between attendance"><b>{x.name}</b><strong className={x.end?'absent':'present'}>{x.end?'Clocked out':'Clocked in'}</strong></div>)}
 </>
 if(out&&!reason)return <form className="stack clockReason" onSubmit={e=>{
  e.preventDefault()
  const value=why==='Other'?fields(e.currentTarget).reason.trim():why
  if(value)setReason(value)
 }}>
 <label>Reason<select value={why} onChange={e=>reasonChoice(e.target.value)}>{['End of shift','Leaving early','Work errand','Break','Clocked in by mistake','Other'].map(x=><option key={x}>{x}</option>)}</select></label>
 {why==='Other'&&<label>Short reason<input name="reason" required pattern=".*\S.*" maxLength={120}/></label>}
 <button className="handover">Enter</button></form>
 return <form className="stack" key="code" onSubmit={async e=>{
  e.preventDefault()
  const data=fields(e.currentTarget)
  e.currentTarget.reset()
  if(await run('Clock',{...data,direction,reason:out?reason:''})){set(closing?'out':'');reasonChoice('End of shift');setReason('')}
 }}><Pin focus/><button className="handover">Enter</button></form>
}
export function Pause({run,paused}:{run:Run,paused:boolean}){
 return <><p>{paused?'Resume online booking requests now?':'Are you sure you want to pause online requests? They’ll stay paused until someone resumes them.'}</p>
 <button className="primary" onClick={()=>run('Pause',{state:paused?'resume':'pause'})}>Confirm</button></>
}
export function Shopping({s,run}:{s:Diary,run:Run}){
 const [edit,select]=useState('')
 const [removing,remove]=useState('')
 const all=(s.supplies||[]).filter(x=>!x.removed),item=all.find(x=>x.id===edit)
 const pending=all.filter(x=>!x.bought),done=all.filter(x=>x.bought).reverse()
 return <>
 <form className="stack" key={edit} onSubmit={async e=>{
  e.preventDefault()
  const form=e.currentTarget
  if(await run(item?'Edit supply':'Add supply',fields(form),edit)){form.reset();select('')}
 }}>
 <div className="supplyForm"><label>Quantity<input name="quantity" required maxLength={32} placeholder="2 bottles" defaultValue={item?.quantity}/></label><label>Item<input name="item" required maxLength={100} placeholder="Shampoo" defaultValue={item?.item}/></label></div>
 <button className="handover">{item?<Pencil/>:<Plus/>}{item?'Save changes':'Add to list'}</button>
 {item&&<button type="button" onClick={()=>select('')}>Cancel edit</button>}</form>
 <h3>To buy · {pending.length}</h3>
 {pending.length===0&&<p>Everything is up to date.</p>}
 {pending.map(x=><div key={x.id} className="between supplyRow"><button className="bare" onClick={()=>select(x.id)}><Pencil/><span>{x.item}<small>{x.quantity}</small></span></button><div className="line">{removing===x.id?<><button onClick={async()=>{if(await run('Remove supply',{},x.id)){remove('');if(edit===x.id)select('')}}}>Remove</button><button className="bare" onClick={()=>remove('')}>Cancel</button></>:<><button className="bare removeItem" aria-label={'Remove '+x.item} onClick={()=>remove(x.id)}><Trash2/></button><button onClick={()=>run('Bought',{},x.id)}><Check/>Bought</button></>}</div></div>)}
 {done.length>0&&<details><summary>Purchased · {done.length}</summary>{done.map(x=><div key={x.id} className="between supplyRow"><span>{x.item} · {x.quantity}<small>{nice(stamp(x.bought!).slice(0,10))}</small></span>{x.expense?<small>Expense linked</small>:<button onClick={()=>run('Restore supply',{},x.id)}><Undo2/>Restore</button>}</div>)}</details>}
 </>
}
const methodName=(m:string)=>m==='Cash'?'Till cash':m==='Card'?'Company card':'Bank transfer (EFT)'
export function ExpenseList({s,date,open,token}:{s:Diary,date:string,open?:Open,token?:string}){
 const t=report(s,date),expenses=t.items.filter(e=>e.kind==='Expense').reverse()
 return <div className="stack">
 <div className="between"><h3>{date===day()?'Today’s expenses':'Expenses'} · {expenses.length}</h3><b>{money(t.costs)}</b></div>
 {t.outstanding>0&&<p className="notice">{money(t.outstanding)} out for shopping, excluded from spending until settled.</p>}
 {!expenses.length&&<p>No expenses recorded.</p>}
 {expenses.map(e=>{
  const amount=e.amount-t.items.filter(y=>y.linked===e.id).reduce((a,x)=>a+x.amount,0)
  return <div className="expenseRow" key={e.id}>
   <div className="between"><b>{e.reason}{e.advance&&!e.settled&&<small>Cash advance · awaiting receipt or change</small>}</b><strong>{money(amount)}</strong></div>
   <small>{methodName(e.method)} · {e.category} · #{e.id.slice(0,8)}</small><small>Created by {token?responsible(e):e.by} at {stamp(e.at).slice(-5)}</small>
   {e.updatedBy&&<small>Edited by {e.updatedBy} at {stamp(e.updatedAt!).slice(-5)}</small>}
   {!!e.edits?.length&&<details><summary>Changes ({e.edits.length})</summary>{e.edits.map((x,i)=><div className="entry" key={i}><b>{token?responsible(x):x.by} at {stamp(x.at).slice(-5)}</b>{x.changes.map((c,j)=><p key={j}>{c}</p>)}</div>)}</details>}
   {s.supplies?.filter(x=>x.expense===e.id).map(x=><small key={x.id}>{x.quantity} {x.item}</small>)}
   {amount!==e.amount&&<small>{money(e.amount)} taken · {money(e.amount-amount)} returned</small>}
   {open&&!t.closed&&date===day()?<button onClick={()=>open('Update expense',e.id)}><Camera/>{e.advance&&!e.settled?'Settle advance':e.receipt?'Edit expense · Receipt saved':'Edit or add receipt'}<ChevronRight/></button>:token&&e.receipt?<Receipt entry={e} token={token}/>:<small>{e.receipt?'Receipt saved':'No receipt attached'}</small>}
  </div>
 })}
 </div>
}
async function compress(file:File){
 const image=await createImageBitmap(file)
 const canvas=document.createElement('canvas'),scale=Math.min(1,1280/Math.max(image.width,image.height))
 canvas.width=image.width*scale;canvas.height=image.height*scale
 canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);image.close()
 const jpeg=canvas.toDataURL('image/jpeg',.7)
 if(jpeg.length>660000)throw Error('Please use a smaller photo.')
 return jpeg
}
export function Expense({run,s,item}:{run:Run,s:Diary,item?:Entry}){
 const [method,payFrom]=useState('Cash'),[advance,setAdvance]=useState(false)
 const [photo,setPhoto]=useState(''),[error,warn]=useState(''),[pending,wait]=useState(false)
 const till=report(s,day())
 const left=(x:Entry)=>x.amount-till.items.filter(y=>y.linked===x.id).reduce((a,b)=>a+b.amount,0)

 const shopping=(s.supplies||[]).filter(x=>!x.removed&&!x.expense&&(!x.bought||stamp(x.bought).startsWith(day().slice(0,7))))
 const [amount,set]=useState(item?String(left(item)/100):'')
 return <>
 <form className="stack" onSubmit={e=>{e.preventDefault();void run(item?'Update expense':'Expense',{...fields(e.currentTarget),photo:photo.split(',')[1]||''},item?.id)}}>
 {item?<><p>{item.by} · {item.method} · {money(item.amount)} originally recorded</p>
 <label>Actual amount spent<input name="actual" required type="text" inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?"  readOnly={item.method!=='Cash'||item.settled} max={left(item)/100} value={amount} onChange={e=>set(e.target.value)}/></label>
 {item.method==='Cash'&&amount!==''&&left(item)>Math.round(Number(amount.replace(',','.'))*100)&&<p className="notice">Return {money(left(item)-Math.round(Number(amount.replace(',','.'))*100))} to the till before saving.</p>}
 </>:<><Rands label="Amount taken"/>
 <label>Paid from<select name="method" value={method} onChange={e=>{payFrom(e.target.value);setAdvance(false)}}><option value="Cash">Till cash</option><option value="Card">Company card</option><option value="EFT">Bank transfer (EFT)</option></select></label></>}
 {!item&&method==='Cash'&&<label className="tick"><input type="checkbox" name="advance" value="yes" checked={advance} onChange={e=>{setAdvance(e.target.checked);setPhoto('');warn('')}}/>Taking cash to shop now</label>}
 <label>Category<select name="category" required defaultValue={item?.category||''}><option value="" disabled hidden></option>{['Grooming supplies','Cleaning','Stationery','Equipment & repairs','Fuel & transport','Other'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Purchase details<input required name="reason" maxLength={140} defaultValue={item?.reason}/></label>
 {advance?<p className="notice">When you return, open this expense to add the receipt and confirm the spend.</p>:<>
 {shopping.length>0&&<details><summary>Link shopping items</summary>{shopping.map(x=><label key={x.id} className="tick"><input type="checkbox" name={'supply_'+x.id}/>{x.quantity} {x.item}{x.bought?' (bought)':''}</label>)}</details>}
 <label><span className="line"><Camera size={18}/>{item?.receipt?'Replace receipt photo':'Receipt photo (optional)'}</span>
 <input type="file" accept="image/*" onChange={async e=>{
 const f=e.target.files?.[0];setPhoto('');warn('');if(!f)return
 wait(true);try{setPhoto(await compress(f))}catch{warn('Could not load this photo. Choose another or remove it.')}finally{wait(false)}
 }}/></label>
 {error&&<p role="alert">{error}</p>}{photo&&<img className="proof" alt="Selected receipt" src={photo}/>}
 </>}
 <button disabled={pending||!!error} className="primary">{item?'Save changes':'Save expense'}</button>
 </form></>
}
function Rows({rows}:{rows:[string,number][]}){
 return <div className="ledger">{rows.map(([label,value])=><div key={label} className="between"><span>{label}</span><b>{money(value)}</b></div>)}</div>
}
function Receipt({entry,token}:{entry:Entry,token?:string}){
 const [url,show]=useState(''),[err,set]=useState('')
 if(!entry.receipt)return null
 return <>{url?<img src={url} alt="Expense receipt"/>:<button type="button" onClick={async()=>{
 if(demo){show(entry.receipt!);return}
 const {data}=await supabase.functions.invoke('parlour',{body:{mode:'owner',receipt:entry.receipt},headers:{Authorization:'Bearer '+token}})
 if(data?.link)show(data.link);else set('Receipt could not be retrieved.')
 }}>View receipt</button>}{err}</>
}
export function Ledger({s,date,token,open}:{s:Diary,date:string,token?:string,open?:Open}){
 const t=report(s,date)
 const rows=(entries:Entry[])=>entries.length?entries.map(e=>{
 const visit=s.visits.find(v=>v.id===e.visit)
 const title=visit?visit.title:e.advance&&!e.settled?'Cash advance':e.kind==='Return'?'Change returned':e.category||e.kind
 return <div key={e.id} className="entry"><div className="between"><b>{title}{visit?' — '+visit.name:''}</b><strong>{money(e.amount)}</strong></div>
 <small>{e.kind==='Return'?'Till cash':e.kind+' '+e.method} at {stamp(e.at).slice(-5)} by {token?responsible(e):e.by}</small>
 {['Payment','Refund'].includes(e.kind)&&<small>#{refOf(e).slice(0,10)}{visit?' · '+visit.client:''}</small>}
 {e.amendment&&<small>Price changed from {money(e.amendment.from)} to {money(e.amendment.to)}</small>}
 {e.reason&&!e.reason.startsWith('Family receipt ')&&e.reason!=='Change returned'&&<small>{e.reason}</small>}
 {e.updatedBy&&<small>Edited by {e.updatedBy} at {stamp(e.updatedAt!).slice(-5)}</small>}
 {token&&<Receipt entry={e} token={token}/>}</div>}):<p>No transactions</p>
 return <div className="cashSheet">
 <Rows rows={[[ 'Opening float',t.opening?.amount||0]]}/>
 {(['Cash','Card','EFT'] as const).map((m,i)=>{
 const list=t.items.filter(x=>x.method===m&&['Payment','Refund'].includes(x.kind))
 const refunds=list.filter(x=>x.kind==='Refund').reduce((n,e)=>n+e.amount,0)
 return <details key={m}><summary className="paymentLine"><span>{m} payments{refunds>0&&<small>After {money(refunds)} refunded</small>}</span><b>{money([t.cash,t.card,t.eft][i])}</b></summary>{rows(list)}</details>
 })}
 <Rows rows={[[ 'Cash taken out',t.cashSpent-t.returned],['Cash that should be in the till',t.expected]]}/>
 <details><summary className="paymentLine"><span>Expenses · {t.items.filter(e=>e.kind==='Expense').length}</span><b>{money(t.costs)}</b></summary>
 <Rows rows={(['Cash','Card','EFT'] as const).map(m=>[methodName(m),t.items.filter(e=>e.kind==='Expense'&&e.method===m).reduce((n,e)=>n+e.amount,0)-(m==='Cash'?t.returned+t.outstanding:0)])}/>
 <ExpenseList s={s} date={date} token={token} open={open}/></details>
 {t.closed&&<div className="block"><Rows rows={[[ 'Closing float',t.closed.amount],[t.closed.amount===t.expected?'Difference':t.closed.amount<t.expected?'Cash short':'Cash over',Math.abs(t.closed.amount-t.expected)]]}/><p>Closed by {token?responsible(t.closed):t.closed.by} at {stamp(t.closed.at).slice(-5)} {t.closed.reason}</p></div>}
 <details><summary>All transactions ({t.transactions.length})</summary>{rows(t.transactions)}</details>
 </div>
}
export function Cash({s,page,open,run}:{s:Diary,page:string,open:Open,run:Run}){
 const t=report(s,day())
 const [count,setCount]=useState('')
 const variance=Math.round(Number(count.replace(',','.'))*100)-t.expected
 const taken=t.items.filter(x=>x.kind==='Expense'&&x.method==='Cash'&&!x.settled).map(x=>({...x,left:x.amount-t.items.filter(y=>y.linked===x.id).reduce((n,y)=>n+y.amount,0)})).filter(x=>x.left>0)
 if(page==='Float'||page==='Return')return <form className="stack" onSubmit={e=>{e.preventDefault();const f=fields(e.currentTarget);void run(page,f,f.linked||'')}}>
 {page==='Return'?<label>Original cash withdrawal<select name="linked" required>{taken.filter(x=>!x.advance).map(x=><option key={x.id} value={x.id}>{x.reason} · {money(x.left)} remaining</option>)}</select></label>:null}
 <Rands label={page==='Float'?'Opening cash counted':'Change put back in the till'}/>
 <button className="primary">{page==='Float'?'Open the day':'Record returned change'}</button></form>
 return <>
 <h3>{nice(day(),true)}</h3>
 <Ledger s={s} date={day()} open={open}/>
 {!t.closed&&t.opening&&<>{t.advances.length>0&&<button onClick={()=>open('Expenses')}>Settle shopping cash · {money(t.outstanding)}</button>}{taken.some(x=>!x.advance)&&<button onClick={()=>open('Return')}>Return change</button>}
 <form className="stack block" onSubmit={e=>{e.preventDefault();void run('Close',fields(e.currentTarget))}}>
 <label>Closing float<input type="text" inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" required name="amount" value={count} onChange={e=>setCount(e.target.value)}/></label>
 {count!==''&&Number.isFinite(variance)&&<p className={variance?'notice':'includedNote'}>{variance?money(Math.abs(variance))+(variance>0?' over':' short')+'. Check the count before closing.':'Till balanced'}</p>}<label>Closing note (optional)<input name="reason" placeholder="Any difference is saved automatically"/></label>
 <button className="primary" disabled={!!t.advances.length}><Wallet/>Cash up</button></form></>}
 {!t.opening&&<button onClick={()=>open('Float')}>Opening count</button>}
 </>
}

export function Menu({s,edit,open}:{s:Diary,edit:boolean,open:Open}){
 return <>
 {edit&&<p>New prices apply to new bookings.</p>}
 <div className="cards">{s.services.filter(x=>edit||x.active).map(x=><button disabled={!edit} key={x.id} onClick={()=>open('Service',x.id)}><b>{x.name}</b><strong>{money(x.price)}</strong><small>{x.mins} min {x.active?'':' · hidden'}</small> {!/wash|nail/i.test(x.name)&&<small>{options(s).filter(y=>preset(s,x).includes(y.id)).map(y=>y.name).join(' · ')}</small>}</button>)}</div>
 {edit&&<button onClick={()=>open('Service')}>Add service</button>}
 <h3>Cut choices</h3><div className="block stack"><p><b>Summer cut</b> · Short body clip, feet and hygiene trim.</p><p><b>Trim & tidy</b> · Face, feet and hygiene trim. Keep the body length.</p></div>
 <details><summary>Grooming sheet</summary><div className="stack">
 <b>Trim & tidy</b><p>Body, feet, face, under tail, clean shave face and shave tummy.</p>
 <b>Cut & finish</b><p>Scissor cut all over, puffy legs, typical breed groom, thin out or discuss cut.</p>
 <b>Blade</b><p>#3, 3/4, #4, #5 or #7 (very short, shaved or summer cut).</p>
 <b>Care</b><p>Wash & blow dry, brush, nails, glands, clean ears, dip and special shampoo.</p>
 </div></details>
 </>
}

type Person={id:string,name:string,code?:string}
export function TeamAdmin({token,s,run}:{token:string,s:Diary,run:Run}){
 const [remove,choose]=useState('')
 const [team,update]=useState<Person[]>([]),[msg,show]=useState(''),[loading,wait]=useState(true)
 const [edit,select]=useState<Person|null>(null),[confirm,review]=useState(false)
 useEffect(()=>{
  let live=true
  async function load(){
   try{
    const result=demo?practiceStaff():(await supabase.functions.invoke('parlour',{headers:{Authorization:'Bearer '+token},body:{mode:'owner',employee:{list:true}}})).data?.team
    if(!result)throw Error()
    if(live)update(result)
   }catch{if(live)show('Could not load employees. Reopen Staff codes to retry.')}finally{if(live)wait(false)}
  }
  void load()
  return()=>{live=false}
 },[token])
 function change(x:Person|null){select(x);show('');review(false)}
 async function save(form:HTMLFormElement){
  if(loading||!edit)return
  const f=fields(form),name=f.name.trim()
  if(!name){show('Enter the employee’s name.');return}
  if(!confirm){show('');review(true);return}
  wait(true)
  try{
   const result=demo?savePracticeStaff(edit.id,name,f.pin):(await supabase.functions.invoke('parlour',{headers:{Authorization:'Bearer '+token},body:{mode:'owner',employee:{name,id:edit.id},pin:f.pin}})).data?.team
   if(!result)throw Error()
   update(result);change(null);show('Code saved for '+name+'.')
  }catch{review(false);show('Could not save. Check the connection and use a unique staff code.')}finally{wait(false)}
 }
 return <>
 {msg&&<p role="status">{msg}</p>}
 {edit?<form className="stack" onSubmit={e=>{e.preventDefault();void save(e.currentTarget)}}>
 <label>Employee name<input name="name" required maxLength={60} defaultValue={edit.name} readOnly={confirm||!!edit.id}/></label>
 <label>New staff code<input name="pin" autoComplete="new-password" type="password" inputMode="numeric" pattern="[0-9]{4}" required maxLength={4} readOnly={confirm}/></label>
 {confirm&&<p className="notice">{edit.id?'Replace the current code? The old code will stop working.':'Add this employee with the new code?'}</p>}
 <button className="handover" disabled={loading}>{confirm?'Confirm':edit.id?'Replace code':'Add employee'}</button>
 <button type="button" disabled={loading} onClick={()=>confirm?review(false):change(null)}>{confirm?'Back':'Cancel'}</button></form>:
 <><button className="handover" disabled={loading} onClick={()=>change({id:'',name:''})}><Users/>Add employee</button>
 {team.filter(x=>!s.retired?.includes(x.id)).map(x=><div key={x.id} className="staffManage">
 <div className="between"><span><b>{x.name}</b><small>{demo&&x.id==='a'?'Owner · ':''}{staffRef(x.id)}{demo?' · Code '+x.code:''}</small></span>
 <div className="line"><button onClick={()=>change(x)}>Reset code</button><button className="bare removeItem" aria-label={'Remove '+x.name} onClick={()=>choose(x.id)}><Trash2/></button></div></div>
 {remove===x.id&&<div className="block stack"><p>Remove {x.name}? Their code will stop working. Past shifts and transactions stay on file.</p><div className="two"><button onClick={()=>choose('')}>Cancel</button><button className="primary" onClick={async()=>{if(await run('Remove employee',{name:x.name},x.id)){show(x.name+' removed.');choose('')}}}>Remove employee</button></div></div>}
 </div>)}</>}
 </>
}

export function Closures({s,run}:{s:Diary,run:Run}){
 const [month,choose]=useState(day().slice(0,7))
 const list=closures(s,month)
 return <>
 <label>View month<input type="month" value={month} onChange={e=>{if(e.target.value)choose(e.target.value)}}/></label>
 {list.length===0?<p>No closures this month.</p>:list.map(x=><div key={x.from} className="between entry">
 <span><b>{x.reason||'Closed'}</b><small>{stamp(x.from).replace('T',' ')} – {stamp(x.to).replace('T',' ')}</small></span>
 {Date.parse(x.to)>Date.now()&&<button onClick={()=>run('Unblock',{from:x.from,to:x.to})}>{Date.parse(x.from)<Date.now()?'End now':'Remove'}</button>}</div>)}
 <details><summary>Add closure</summary><form className="stack" onSubmit={async e=>{
 e.preventDefault();const form=e.currentTarget,f=fields(form)
 if(await run('Block',f)){choose(f.from.slice(0,7));form.reset()}
 }}>
 <label>Closed from<input name="from" type="datetime-local" required/></label><label>Reopen at<input name="to" type="datetime-local" required/></label>
 <label>Reason<input name="reason" required maxLength={100}/></label><button className="handover">Save closure</button></form></details></>
}

export function Receipts({s,initial}:{s:Diary,initial:string}){
 const [date,pick]=useState(initial<=day()?initial:day()),[time,setTime]=useState(''),[q,search]=useState(''),[method,setMethod]=useState('')
 const [err,warn]=useState('')
 const results=receipts(s,date,q,time,method)
 async function download(lines:Entry[]){
  warn('')
  try{
   const {paymentSlip}=await import('./exportPDF')
   paymentSlip(s,lines,demo).save('Groomers-'+date+'-'+refOf(lines[0]).slice(0,10)+'.pdf')
  }catch{warn('Could not prepare the receipt. Please try again.')}
 }
 return <>
 <label>Service, dog, client or receipt number<input type="search" value={q} onChange={e=>search(e.target.value.replace(/^#/,''))}/></label>
 <div className="two"><label>Date<input type="date" max={day()} value={date} onChange={e=>{if(e.target.value)pick(e.target.value)}}/></label>
 <label>Time (optional)<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></div>
 <div className="between"><select aria-label="Payment method" value={method} onChange={e=>setMethod(e.target.value)}><option value="">All methods</option><option>Cash</option><option>Card</option><option>EFT</option></select>
 <button onClick={()=>{search('');setTime('');setMethod('')}}>Clear filters</button></div>
 {err&&<p role="alert">{err}</p>}
 <h3>{results.length===0?'No matching receipts':results.length===1?'1 receipt':results.length+' receipts'}</h3>
 {results.map(lines=>{
  const e=lines[0],ref=refOf(e).slice(0,10)
  return <div className="expenseRow" key={refOf(e)}>
  <div className="between"><b>{stamp(e.at).slice(-5)} · {e.method} {e.kind.toLowerCase()}</b><b>{money(lines.reduce((n,l)=>n+l.amount,0))}</b></div>
  {lines.map(l=>{const v=s.visits.find(x=>x.id===l.visit)
   return <p key={l.id}>{v?[v.title,v.name,v.client].join(' · '):l.kind}</p>})}
  <div className="between"><small>#{ref} · {e.by}</small><button onClick={()=>download(lines)}><Download/>Receipt PDF</button></div></div>
 })}</>
}
