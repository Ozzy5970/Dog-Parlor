import {useState} from 'react'
import {Camera,Check,Download,LockKeyhole,Wallet,Users} from 'lucide-react'
import {day,money,report,stamp,options,preset} from '../../supabase/functions/_shared/diary'
import type {Diary,Entry,Fields} from '../../supabase/functions/_shared/diary'
import {fields,nice} from './format'
import {demo,people} from './sample'
import {supabase} from '../lib/supabase'

export type Run=(action:string,f?:Fields,item?:string)=>Promise<boolean>
type Open=(page:string,id?:string)=>void
export function Pin({focus=false}:{focus?:boolean}){
 return <label>Staff code<input name="pin" autoFocus={focus} autoComplete="off" type="password" inputMode="numeric" enterKeyHint="go" required pattern="[0-9]{4}" maxLength={4} placeholder="Four digits"/></label>
}
function Rands({label}:{label:string}){
 return <label>{label}<input type="number" name="amount" step=".01" min="0" required placeholder="R 0.00"/></label>
}
export function ShiftPanel({run,s}:{run:Run,s:Diary}){
 const [direction,set]=useState(''),[why,reason]=useState('End of shift')
 const latest=new Map(s.shifts.filter(x=>stamp(x.start).startsWith(day())||!x.end).sort((a,b)=>a.start.localeCompare(b.start)).map(x=>[x.staff,x]))
 const out=direction==='out'
 if(!direction)return <>
 <div className="two punches"><button className="handover" onClick={()=>set('in')}>Clock in</button><button onClick={()=>set('out')}>Clock out</button></div>
 {[...latest.values()].map(x=><div key={x.id} className="between attendance"><b>{x.name}</b><strong className={x.end?'absent':'present'}>{x.end?'Clocked out':'Clocked in'}</strong></div>)}
 </>
 return <form className="stack" onSubmit={async e=>{
  e.preventDefault()
  const data=fields(e.currentTarget)
  if(await run('Clock',{...data,direction,reason:out?(why==='Other'?data.reason:why):''})){set('');reason('End of shift')}
 }}>
 <h3>{out?'Clock out':'Clock in'}</h3>
 {out&&<><label>Reason<select value={why} onChange={e=>reason(e.target.value)}>{['End of shift','Break','Work errand','Leaving early','Clocked in by mistake','Other'].map(x=><option key={x}>{x}</option>)}</select></label>
 {why==='Other'&&<label>Short reason<input name="reason" required maxLength={120}/></label>}</>}
 <Pin focus/><button className="primary">Enter</button></form>
}
export function Pause({run}:{run:Run}){
 return <form className="stack" onSubmit={e=>{e.preventDefault();void run('Pause',fields(e.currentTarget))}}>
 <p>Hide new online arrival times temporarily. Confirmed visits stay booked and existing requests remain in your inbox.</p>
 <label>Pause for<select name="minutes"><option value="60">1 hour</option><option value="120">2 hours</option><option value="-1">Rest of today</option><option value="0">Resume now</option></select></label>
 <button className="primary">Update availability</button></form>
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
export function Expense({run,s,item,open}:{run:Run,s:Diary,item?:Entry,open:Open}){
 const [photo,setPhoto]=useState(''),[error,warn]=useState(''),[pending,wait]=useState(false)
 const till=report(s,day())
 const left=(x:Entry)=>x.amount-till.items.filter(y=>y.linked===x.id).reduce((a,b)=>a+b.amount,0)
 const recent=till.items.filter(x=>x.kind==='Expense').reverse()
 const [amount,set]=useState(item?String(left(item)/100):'')
 return <>
 {!item&&recent.length>0&&<details><summary>Update expense or add receipt · {recent.length}</summary>
 {recent.map(x=><button className="record" disabled={!!till.closed} key={x.id} onClick={()=>open('Update expense',x.id)}><span>{x.reason} · {money(left(x))}<small>{x.by} · {stamp(x.at).slice(-5)} · {x.method} {x.receipt?'· Receipt saved':''}</small></span></button>)}</details>}
 <form className="stack" onSubmit={e=>{e.preventDefault();void run(item?'Update expense':'Expense',{...fields(e.currentTarget),photo:photo.split(',')[1]||''},item?.id)}}>
 {item?<><p>{item.by} · {item.method} · {money(item.amount)} originally recorded</p>
 <label>Actual amount spent<input name="actual" required type="number" min="0" step=".01" readOnly={item.method!=='Cash'||item.settled} max={left(item)/100} value={amount} onChange={e=>set(e.target.value)}/></label>
 {item.method==='Cash'&&amount!==''&&left(item)>Math.round(+amount*100)&&<p className="notice">Return {money(left(item)-Math.round(+amount*100))} to the till before saving.</p>}
 </>:<><Rands label="Amount taken or spent"/>
 <label>Paid from<select name="method"><option value="Cash">Till cash</option><option value="Card">Company card</option><option value="EFT">Bank transfer (EFT)</option></select></label></>}
 <label>Reason<select name="category" required defaultValue={item?.category||''}><option value="" disabled hidden></option>{['Grooming supplies','Cleaning','Stationery','Equipment & repairs','Fuel & transport','Other'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>What is it for?<input required name="reason" maxLength={140} defaultValue={item?.reason}/></label>
 <label><span className="line"><Camera size={18}/>{item?.receipt?'Replace receipt photo':'Receipt photo (optional)'}</span>
 <input type="file" accept="image/*" onChange={async e=>{
 const f=e.target.files?.[0];setPhoto('');warn('');if(!f)return
 wait(true);try{setPhoto(await compress(f))}catch{warn('Could not load this photo. Choose another or remove it.')}finally{wait(false)}
 }}/></label>
 {error&&<p role="alert">{error}</p>}{photo&&<img className="proof" alt="Selected receipt" src={photo}/>}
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
export function Ledger({s,date,token}:{s:Diary,date:string,token?:string}){
 const t=report(s,date)
 const rows=(entries:Entry[])=>entries.length?entries.map(e=><div key={e.id} className="entry"><div className="between"><b>{e.kind==='Return'?'Change returned':e.kind} {e.method}</b><strong>{money(e.amount)}</strong></div>
 <small>{stamp(e.at).slice(-5)} · {e.by} {s.visits.find(v=>v.id===e.visit)?.name} {e.category} {e.reason}</small>
 {e.updatedBy&&<small>Updated by {e.updatedBy} · {stamp(e.updatedAt!).slice(-5)}</small>}
 {token&&<Receipt entry={e} token={token}/>}</div>):<p>No transactions</p>
 return <>
 <Rows rows={[[ 'Opening float',t.opening?.amount||0]]}/>
 {(['Cash','Card','EFT'] as const).map((m,i)=>{
 const list=t.items.filter(x=>x.method===m&&['Payment','Refund'].includes(x.kind))
 const refunds=list.filter(x=>x.kind==='Refund').reduce((n,e)=>n+e.amount,0)
 return <details key={m}><summary className="paymentLine"><span>{m} payments{refunds>0&&<small>After {money(refunds)} refunded</small>}</span><b>{money([t.cash,t.card,t.eft][i])}</b></summary>{rows(list)}</details>
 })}
 <Rows rows={[[ 'Cash taken out',t.returned-t.cashSpent],['Cash that should be in the till',t.expected]]}/>
 {t.digitalSpent>0&&<Rows rows={[[ 'Card & EFT expenses',t.digitalSpent]]}/>}
 {t.closed&&<div className="block"><Rows rows={[[ 'Closing float',t.closed.amount],['Difference',t.closed.amount-t.expected]]}/><p>Closed by {t.closed.by} · {stamp(t.closed.at).slice(-5)} {t.closed.reason}</p></div>}
 <details><summary>All transactions · {t.items.length}</summary>{rows(t.items)}</details>
 </>
}
export function Cash({s,page,open,run}:{s:Diary,page:string,open:Open,run:Run}){
 const t=report(s,day())
 const taken=t.items.filter(x=>x.kind==='Expense'&&x.method==='Cash'&&!x.settled).map(x=>({...x,left:x.amount-t.items.filter(y=>y.linked===x.id).reduce((n,y)=>n+y.amount,0)})).filter(x=>x.left>0)
 if(page==='Float'||page==='Return')return <form className="stack" onSubmit={e=>{e.preventDefault();const f=fields(e.currentTarget);void run(page,f,f.linked||'')}}>
 {page==='Return'?<label>Original cash withdrawal<select name="linked" required>{taken.map(x=><option key={x.id} value={x.id}>{x.reason} · {money(x.left)} remaining</option>)}</select></label>:<p>Count the till before trading. This opening amount is saved once for the whole team.</p>}
 <Rands label={page==='Float'?'Opening cash counted':'Change put back in the till'}/>
 <button className="primary">{page==='Float'?'Open the day':'Record returned change'}</button></form>
 return <>
 <h3>{nice(day(),true)}</h3>
 <Ledger s={s} date={day()}/>
 {!t.closed&&t.opening&&<>{taken.length>0&&<button onClick={()=>open('Return')}>Return change</button>}
 <form className="stack block" onSubmit={e=>{e.preventDefault();void run('Close',fields(e.currentTarget))}}>
 <Rands label="Closing float"/><label>Closing note (optional)<input name="reason" placeholder="Any difference is saved automatically"/></label>
 <button className="primary"><Wallet/>Cash up</button></form></>}
 {!t.opening&&<button onClick={()=>open('Float')}>Opening count</button>}
 </>
}

export function Menu({s,edit,open}:{s:Diary,edit:boolean,open:Open}){
 return <>
 {edit&&<p>New prices apply to new bookings.</p>}
 <div className="cards">{s.services.filter(x=>edit||x.active).map(x=><button disabled={!edit} key={x.id} onClick={()=>open('Service',x.id)}><b>{x.name}</b><strong>{money(x.price)}</strong><small>{x.mins} min {x.active?'':' · hidden'}</small><small>{options(s).filter(y=>preset(s,x).includes(y.id)).map(y=>y.name).join(' · ')}</small></button>)}</div>
 {edit&&<button onClick={()=>open('Service')}>Add service</button>}
 <h3>Cut choices</h3><div className="block stack"><p><b>Summer cut</b> · Short body clip, feet and hygiene trim.</p><p><b>Trim & tidy</b> · Face, feet and hygiene trim. Keep the body length.</p></div>
 <h3>Individual services & extras</h3>
 <div className="cards">{options(s).filter(x=>edit||x.price!==null&&!x.name.startsWith('Blade')).map(x=><button disabled={!edit} key={x.id} onClick={()=>open('Option',x.id)}><span>{x.name}</span><strong>{x.price===null?'Check price':x.price===0?'Included':money(x.price)}</strong></button>)}</div>
 {edit&&<button onClick={()=>open('Option')}>Add option</button>}
 </>
}

export function TeamAdmin({token}:{token:string}){
 const [team,update]=useState<{id:string,name:string}[]>(demo?people:[])
 const [msg,show]=useState('')
 async function request(f?:Fields){
 if(demo){show('Practice codes are fixed. Real codes are managed by the owner after setup.');return}
 const {data}=await supabase.functions.invoke('parlour',{headers:{Authorization:'Bearer '+token},body:{mode:'owner',employee:f?{name:f.name,id:f.staff}:{list:true},pin:f?.pin}})
 if(data?.team)update(data.team)
 show(data?.team?(f?'Code saved.':'Team loaded.'):data?.message||'Could not load team.')
 }
 return <><button onClick={()=>request()}><Users/>Load employee list</button>
 {demo?null:<form className="stack" onSubmit={e=>{e.preventDefault();const f=fields(e.currentTarget);e.currentTarget.reset();void request(f)}}>
 <label>Employee<select name="staff"><option value="">New employee</option>{team.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
 <label>Employee name<input name="name" required/></label><Pin/><button>Save or replace code</button></form>}
 <p>{msg}</p></>
}
function download(lines:(number|string)[][],name:string){
 const text=lines.map(row=>row.map(val=>{
 const safe=typeof val==='string'&&/^\s*[=+@-]/.test(val)?"'"+val:val
 return '"'+String(safe).replaceAll('"','""')+'"'
 }).join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/csv;charset=utf-8'}));a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
export function Month({s,run,token,open}:{s:Diary,run:Run,token:string,open:Open}){
 const [period,set]=useState(day().slice(0,7))
 const shifts=s.shifts.filter(x=>stamp(x.start).startsWith(period))
 const entries=s.entries.filter(x=>stamp(x.at).startsWith(period))
 const dates=[...new Set(entries.map(x=>stamp(x.at).slice(0,10)))].sort()
 const days=dates.map(d=>report(s,d))
 const closed=s.signed?.[period]
 const gross=days.reduce((a,d)=>a+d.received,0),spent=days.reduce((a,d)=>a+d.costs,0)
 const max=Math.max(1,...days.map(d=>d.received))
 const done=s.visits.filter(v=>v.left&&stamp(v.left).startsWith(period))
 const hrs=(st:typeof shifts[number])=>st.end?(Date.parse(st.end)-Date.parse(st.start))/3600000:0
 return <>
 <label>Month<input type="month" max={day().slice(0,7)} value={period} onChange={e=>set(e.target.value||day().slice(0,7))}/></label>
 <div className="block stack"><h2>{money(gross-spent)} net movement</h2><p>{money(gross)} received after refunds · {money(spent)} spent</p>
 <p>{done.length} dogs collected · {new Set(shifts.map(x=>x.staff)).size} people · {shifts.reduce((n,x)=>n+hrs(x),0).toFixed(1)} hours</p></div>
 <h3>Daily receipts</h3>
 <div className="bars">{days.map((d,i)=><div key={i} title={dates[i]+' · '+money(d.received)}><i style={{height:Math.max(3,d.received/max*70)+'px'}}/>{dates[i].slice(-2)}</div>)}</div>
 <h3>Daily cash-ups</h3>{dates.length===0&&<p>No transactions this month.</p>}
 {dates.map((d,i)=>{const item=days[i];return <details key={d}><summary>{nice(d)} · {money(item.received)} · {item.closed?item.closed.amount===item.expected?'Balanced':'Difference '+money(item.closed.amount-item.expected):'Open'}</summary><div className="stack"><Ledger s={s} date={d} token={token}/></div></details>})}
 <h3>Daily attendance</h3>
 {[...new Set(shifts.map(x=>stamp(x.start).slice(0,10)))].sort().reverse().map(d=>{
 const list=shifts.filter(x=>stamp(x.start).startsWith(d))
 const here=list.filter(x=>!x.end).length
 return <details key={d}><summary>{nice(d)} · {new Set(list.map(x=>x.staff)).size} staff · {here?here+' open':'All clocked out'}</summary>
 {list.map(x=><p key={x.id}>{x.name} · {stamp(x.start).slice(-5)} – {x.end?stamp(x.end).slice(-5):'Open'} · {x.reason} · {x.end?Math.round(hrs(x)*60)+' min':'Check finish time'}</p>)}</details>
 })}
 <h3>Hours by employee</h3>
 {[...new Set(shifts.map(x=>x.staff))].map(id=>{
 const rows=shifts.filter(x=>x.staff===id)
 return <details key={id}><summary>{rows[0].name} · {new Set(rows.map(x=>stamp(x.start).slice(0,10))).size} days · {rows.reduce((n,x)=>n+hrs(x),0).toFixed(1)} h</summary>
 {rows.map(x=><button className="record" disabled={!!closed} key={x.id} onClick={()=>open('Correct shift',x.id)}>{stamp(x.start).replace('T',' ')} – {x.end?stamp(x.end).replace('T',' '):'On shift'} · {x.reason||''}</button>)}</details>
 })}
 <small>Hours use completed shifts and the month each shift began.</small>
 <details><summary>Expenses & receipts</summary>{entries.filter(e=>['Expense','Return'].includes(e.kind)).map(e=><div key={e.id}><b>{e.kind} · {money(e.amount)} · {e.method}</b><p>{stamp(e.at).replace('T',' ')} · {e.by} · {e.category} {e.reason}</p><Receipt entry={e} token={token}/></div>)}</details>
 <details><summary>Activity log</summary>
 <button onClick={()=>download([['Time','Employee','Employee ID','Action','Details','Note','Record'],...s.events.filter(x=>stamp(x.at).startsWith(period)).map(x=>[stamp(x.at),x.by,x.staff||'',x.action,x.details||'',x.reason,x.id])],period+'-activity')}><Download/>Activity CSV</button>{s.events.filter(x=>stamp(x.at).startsWith(period)).reverse().map((x,i)=><p key={i}>{stamp(x.at).replace('T',' ')} · {x.by} · {x.action} {x.details} {x.reason}</p>)}</details>
 <div className="two"><button onClick={()=>download([['Time','Type','Method','Rand','By','Category','Note','Entry','Related entry','Visit'],...entries.map(x=>[stamp(x.at),x.kind,x.method,x.amount/100,x.by,x.category||'',x.reason,x.id,x.linked||'',x.visit])],period+'-entries')}><Download/>Money CSV</button>
 <button onClick={()=>download([['Employee','In','Out','Hours','Reason'],...shifts.map(x=>[x.name,stamp(x.start),x.end?stamp(x.end):'',+hrs(x).toFixed(2),x.reason||''])],period+'-shifts')}><Download/>Staff CSV</button></div>
 {closed?<form className="stack" onSubmit={e=>{e.preventDefault();void run('Reopen month',{month:period,...fields(e.currentTarget)})}}><b>Signed off by {closed.by} · {stamp(closed.at)}</b><label>Reason to reopen<input name="reason" required/></label><button><LockKeyhole/>Reopen month</button></form>:period<day().slice(0,7)?<button className="primary" onClick={()=>run('Review month',{month:period})}><Check/>Sign off {period}</button>:<p>Entries are saved as they happen. Sign-off opens next month and can be done later.</p>}
 </>
}


