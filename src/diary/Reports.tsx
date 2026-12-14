import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowDownLeft,ArrowUpRight,ChevronLeft,ChevronRight,Download,Wallet,PawPrint,X,TriangleAlert,Check,Clock3,Pencil,LockKeyhole} from 'lucide-react'
import {day,money,monthly,stamp,local,plus,staffRef,responsible} from '../../supabase/functions/_shared/diary'
import type {Diary} from '../../supabase/functions/_shared/diary'
import {Ledger,ExpenseList} from './Operations'
import type {Run} from './Operations'
import {fields,nice} from './format'
import {demo} from './sample'
import './reports.css'

type Props={offline:boolean,s:Diary,token:string,close:()=>void,busy:boolean,error:string,run:Run}
const hours=(min:number)=>Math.floor(min/60)+'h'+(min%60?' '+min%60+'m':'')
const amount=(c:number)=>money(c).replace(/\s/g,' ')
const monthTitle=(m:string)=>new Date(m+'-01T12:00Z').toLocaleDateString('en-GB',{month:'long',year:'numeric'})
const gap=(v:number)=>v===0?'Balanced':amount(Math.abs(v))+(v>0?' over':' short')
const shortDate=(d:string)=>nice(d).split(' ').slice(0,2).join(' ')
function ReportPanel({title,children,close,busy,error}:{title:string,children:React.ReactNode,close:()=>void,busy:boolean,error:string}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=ref.current!;el.showModal();return()=>el.close()},[])
 return <dialog ref={ref} aria-label={title} className="panel reportPanel" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
 <div className="between panelTop"><h2>{title}</h2><button className="bare" aria-label="Close details" disabled={busy} onClick={close}><X/></button></div>
 <fieldset className="panelBody" disabled={busy}>{error&&<p role="alert" className="bad">{error}</p>}{children}</fieldset></dialog>
}

export default function Reports({offline,s,token,close,busy,error,run}:Props){
 const today=day(),thisMonth=today.slice(0,7)
 const [pickedMonth,setMonth]=useState('')
 const month=pickedMonth||thisMonth
 const data=useMemo(()=>monthly(s,month),[s,month])
 const {days,visits,exceptions,pickups,deliver,received,spent,refunds,expenses,team,tasks}=data
 const [selected,pick]=useState(''),[panel,view]=useState(''),[staff,who]=useState(''),[edit,correct]=useState(''),[metric,measure]=useState<'received'|'dogs'|'costs'>('received')
 const [notice,announce]=useState('')
 const [exporting,progress]=useState(false),[problem,fail]=useState('')
 const chart=useRef<HTMLDivElement>(null)
 const [drag,setDrag]=useState(false)
 const anchor=useRef({x:0,left:0})
 async function download(kind:'month'|'day'|'attendance',date=''){
  progress(true);fail('')
  try{
   if(offline)throw Error()
   const {exportPDF}=await import('./exportPDF')
   const pdf=exportPDF(s,month,kind,date,demo)
   pdf.save('Groomers-'+(kind==='day'?'cash-up':kind==='month'?'monthly-report':'attendance')+'-'+(date||month)+'.pdf')
  }catch{fail('Could not prepare the PDF. Check your connection and try again.')}finally{progress(false)}
 }
 const signed=s.signed?.[month]
 const errors=days.filter(x=>x.difference!==null&&x.difference!==0)
 const unfinished=days.filter(x=>x.date<today&&x.items.length&&!x.closed)
 const missed=team.filter(x=>x.open.some(y=>stamp(y.start).slice(0,10)<today))
 const chosen=days.find(x=>x.date===selected)
 const chartDays=useMemo(()=>{
  const end=month===thisMonth?today:days.at(-1)?.date
  if(!end)return []
  const first=month+'-01',result=[]
  for(let d=first;d<=end;d=plus(d,1)){
   const item=days.find(x=>x.date===d)
   if(item||d===today)result.push({date:d,item})
  }
  return result
 },[today,month,thisMonth,days])
 useEffect(()=>{const el=chart.current;if(el)el.scrollLeft=el.scrollWidth},[month,chartDays.length])
 const employee=team.find(x=>x.id===staff)
 const shift=employee?.rows.find(x=>x.id===edit)
 const max=Math.max(1,...days.map(x=>Math.abs(x[metric])))
 const fmt=(v:number)=>metric==='dogs'?String(v):amount(v)
 function period(m:string){if(!m||m>thisMonth)return;setMonth(m===thisMonth?'':m);pick('');announce('');fail('')}
 function showDay(d:string){pick(d);view('cash')}
 function profile(id:string){who(id);correct('');view('staff')}
 function dismiss(){if(edit)correct('');else view('');announce('');fail('')}
 const labels={cash:'Cash-up',tasks:'Grooming work',costs:'Expenses',staff:edit==='new'?'Add missed shift':shift?'Correct shift':employee?.name,issues:'Needs attention',sign:'Month sign-off'} as Record<string,string|undefined>
 useEffect(()=>{window.scrollTo(0,0)},[])
 return <div className="gp reports">
 <header><div className="reportWrap between reportNav">
 <div className="line"><b>Management</b></div>
 <div className="line">{demo&&<span className="demoTag">Sample figures</span>}<button aria-label="Close monthly reports" disabled={busy} onClick={close}><X/></button></div>
 </div></header>
 <main className="reportWrap">
 <div className="between reportTitle"><h1>Monthly overview</h1>
 <div className="monthChoice"><button aria-label="Previous month" onClick={()=>period(plus(month+'-01',-1).slice(0,7))}><ChevronLeft/></button>
 <label>{monthTitle(month)}<input aria-label="Report month" type="month" value={month} max={thisMonth} onChange={e=>period(e.target.value)} onClick={e=>{try{e.currentTarget.showPicker()}catch{/* native fallback */}}}/></label>
 <button aria-label="Next month" disabled={month>=thisMonth} onClick={()=>period(plus(month+'-01',32).slice(0,7))}><ChevronRight/></button></div></div>
 {offline&&<p className="bad">Connection lost. Showing the last saved figures.</p>}
 {problem&&!panel&&<p className="bad" role="alert">{problem}</p>}
 {error&&!panel&&<p role="alert" className="bad">{error}</p>}
 <div className="totals">
 <section className="mint"><div>Money in<ArrowDownLeft/></div><strong>{amount(received)}</strong><small>{days.length} trading days{refunds?' · '+amount(refunds)+' refunded':''}</small></section>
 <button className="peach" onClick={()=>view('costs')}><div>Expenses<ArrowUpRight/></div><strong>{amount(spent)}</strong><small>{expenses.length} {expenses.length===1?'expense':'expenses'}{data.missing.length?' · '+data.missing.length+' without photos':''} <ChevronRight/></small></button>
 <section className="sky"><div>After expenses<Wallet/></div><strong>{amount(received-spent)}</strong><small>Receipts minus expenses</small></section>
 <button className="lilac" onClick={()=>view('tasks')}><div>Dogs groomed<PawPrint/></div><strong>{visits.length}</strong><small>{pickups} picked up · {deliver} delivered <ChevronRight/></small></button>
 </div>
 {(errors.length+unfinished.length+missed.length+exceptions.length>0)&&<button className="attention" onClick={()=>view('issues')}><TriangleAlert/><span>{[exceptions.length?exceptions.length+' handover'+(exceptions.length===1?'':'s')+' to check':'',errors.length?errors.length+' cash-up '+(errors.length===1?'difference':'differences'):'',unfinished.length?unfinished.length+' days without cash-up':'',missed.length?missed.length+' staff with unfinished shifts':''].filter(Boolean).join(' · ')}</span><ChevronRight/></button>}
 <div className="reportGrid">
 <section className="reportCard compare">
 <h2>Daily comparison</h2>
 <div className="segments">{(['received','dogs','costs'] as const).map((x,i)=><button key={x} aria-pressed={metric===x} onClick={()=>measure(x)}>{['Receipts','Dogs','Expenses'][i]}</button>)}</div>
 {chartDays.length?<div tabIndex={0} ref={chart} aria-label="Daily figures, scroll for earlier days" className={'plot sliding '+metric+(drag?' dragging':'')}
 onPointerDown={e=>{if(e.pointerType!=='mouse')return;e.currentTarget.setPointerCapture(e.pointerId);anchor.current={x:e.clientX,left:e.currentTarget.scrollLeft};setDrag(true)}}
 onPointerMove={e=>{if(drag)e.currentTarget.scrollLeft=anchor.current.left+anchor.current.x-e.clientX}}
 onLostPointerCapture={()=>setDrag(false)}>
 {chartDays.map(({date,item})=><div key={date} className="barDay" aria-current={date===today?'date':undefined}>
 <b>{item?fmt(item[metric]):'—'}</b><i style={{height:item?Math.max(3,Math.abs(item[metric])/max*130):0}}/><span>{date===today?'Today':shortDate(date)}</span></div>)}
 {month===thisMonth&&<div className="barDay nextDay"><span>{shortDate(plus(today,1))}</span></div>}</div>:<p className="block">No trading days recorded.</p>}
 </section>
 <section className="reportCard dailyBook"><h2>Cash-ups</h2>
 {days.length?<div className="cashScroll"><div className="cashRow cashLabels"><span>Date</span><span>Money in</span><span>Expenses</span><span>After expenses</span><span/></div>
 {days.map(x=><button key={x.date} className="cashRow" onClick={()=>showDay(x.date)}>
 <span>{shortDate(x.date)}{x.difference!==0&&<small>{x.difference===null?x.date===today?'Open':'Missing':gap(x.difference)}</small>}</span>
 <span>{amount(x.received)}</span><span>{amount(x.costs)}</span><b>{amount(x.received-x.costs)}</b><ChevronRight/></button>)}</div>:<p>No cash-ups recorded.</p>}
 </section>
 </div>
 {days.some(d=>d.outstanding>0)&&<button className="attention" onClick={()=>view('costs')}><TriangleAlert/>Shopping cash to settle · {amount(days.reduce((n,d)=>n+d.outstanding,0))}<ChevronRight/></button>}
 <section className="reportCard monthDetails">
 <details><summary>Shopping list purchases ({data.purchases.length})</summary>
 {data.purchases.map(x=><div className="between entry" key={x.id}><span><b>{x.item}</b> · {x.quantity}<small>{nice(stamp(x.bought!).slice(0,10))} · {x.completedBy}</small></span>
 {x.expense?<button onClick={()=>{const e=expenses.find(t=>t.id===x.expense);if(e)showDay(stamp(e.at).slice(0,10))}}>View cash-up</button>:<small>Check expense</small>}</div>)}
 {!data.purchases.length&&<p>No items marked bought.</p>}</details>
 <details><summary>Closures ({data.closures.length})</summary>
 {data.closures.map(x=><div className="entry" key={x.from}><b>{x.reason||'Closed'}</b><small>{stamp(x.from).replace('T',' ')} – {stamp(x.to).replace('T',' ')} {x.by&&' · '+x.by}</small></div>)}
 {!data.closures.length&&<p>No recorded closures.</p>}</details>
 </section>
 <section className="reportCard peopleTable">
 <div className="between"><h2>Staff attendance</h2><button disabled={!team.length||exporting||offline} onClick={()=>download('attendance')}><Download/>Attendance PDF</button></div>
 <div className="staffLine colTitles"><span>Employee</span><span>Days in</span><span>Hours worked</span><span>Projected hours</span><span/></div>
 {team.map((x,i)=><button key={x.id} className="staffLine" onClick={()=>profile(x.id)}>
 <span className="personName"><i className={'avatar tone'+i%5}>{x.name.split(' ').map(n=>n[0]).slice(0,2).join('')}</i><span>{x.name}{x.open.length>0&&<small>{missed.includes(x)?'Check clock-out':'On duty'}</small>}</span></span>
 <span>{x.days}</span><b>{hours(x.minutes)}</b><span className="planBar">{x.planned!==undefined?hours(x.planned):'Set hours'}{x.planned!==undefined&&x.planned>0&&<span><i style={{width:Math.min(100,100*x.minutes/x.planned)+'%'}}/></span>}</span><ChevronRight/></button>)}
 </section>
 {month<thisMonth&&<div className="endReport"><span>{signed?'Signed off by '+signed.by+' · '+stamp(signed.at).replace('T',' '):'Month awaiting review'}</span>
 {signed&&<button disabled={exporting||offline} className="handover" onClick={()=>download('month')}><Download/>Download monthly report</button>}
 <button onClick={()=>view('sign')}><LockKeyhole/>{signed?'Reopen month':'Review & sign off'}</button></div>}
 </main>
 {panel&&<ReportPanel key={panel+edit} title={labels[panel]||'Details'} busy={busy} close={dismiss} error={problem||error}>
 {notice&&<p role="status" className="includedNote">{notice}</p>}
 {panel==='cash'&&chosen&&<><h3>{nice(chosen.date,true)}</h3>{chosen.exceptions.map(v=><div key={v.id} className="warning"><b>{v.name} at handover</b><p>{v.legacy?'Unverified price':amount(Math.abs(v.exception!.balance))+(v.exception!.balance>0?' unpaid':' credit')}</p><p>{responsible(v.exception!)} · {v.exception!.reason}</p></div>)}<Ledger s={s} date={chosen.date} token={token}/><button className="handover" disabled={exporting||offline} onClick={()=>download('day',chosen.date)}><Download/>Download cash-up PDF</button></>}
 {panel==='issues'&&<>
 {exceptions.map(v=><button key={v.id} onClick={()=>showDay(stamp(v.left!).slice(0,10))}>{nice(stamp(v.left!).slice(0,10))} · {v.name} · Check handover<ChevronRight/></button>)}
 {errors.map(x=><button key={x.date} onClick={()=>{showDay(x.date);view('cash')}}>{nice(x.date)} · {gap(x.difference!)}<ChevronRight/></button>)}
 {unfinished.map(x=><button key={x.date} onClick={()=>{showDay(x.date);view('cash')}}>{nice(x.date)} · Missing cash-up<ChevronRight/></button>)}
 {missed.map(x=><button key={x.id} onClick={()=>profile(x.id)}>{x.name} · Unfinished shift<ChevronRight/></button>)}</>}
 {panel==='costs'&&<><h3>{amount(spent)} spent in {monthTitle(month)}</h3>
 {(['Cash','Card','EFT'] as const).map(m=><div key={m} className="between"><span>{m==='Cash'?'Till cash':m==='Card'?'Company card':'Bank transfer'}</span><b>{amount(expenses.filter(x=>x.method===m).reduce((a,x)=>a+x.amount,0)-(m==='Cash'?days.reduce((n,x)=>n+x.returned,0):0))}</b></div>)}
 {days.filter(x=>x.items.some(e=>e.kind==='Expense')).reverse().map(x=><details key={x.date}><summary>{nice(x.date)} · {amount(x.costs)}</summary><ExpenseList s={s} date={x.date} token={token}/></details>)}</>}
 {panel==='tasks'&&<><p>Recorded on {visits.length} grooms</p>{visits.filter(v=>!v.left).map(v=><p key={v.id}>{v.name} — {v.status==='With driver'?'With driver':'Awaiting handover'}</p>)}
 {tasks.map(([task,n])=><div key={task} className="between attendance"><span>{task}</span><b>{n}</b></div>)}
 {!tasks.length&&<p>No grooming tasks recorded.</p>}</>}
 {panel==='staff'&&employee&&!edit&&<>
 <div className="includedNote"><b>{staffRef(employee.id)}</b>{hours(employee.minutes)} worked across {employee.days} days{employee.planned!==undefined?' · '+hours(employee.planned)+' projected':''}</div>
 {!signed&&<details><summary>Set projected hours</summary><form className="stack" onSubmit={async e=>{e.preventDefault();if(await run('Plan hours',{...fields(e.currentTarget),month},employee.id))announce('Projected hours saved.')}}>
 <label>Projected hours for {monthTitle(month)}<input type="number" name="hours" min="0" max="744" step=".01" defaultValue={employee.planned===undefined?'':+(employee.planned/60).toFixed(2)} required/></label><button>Save hours</button></form></details>}
 <div className="between"><h3>Shifts</h3>{!signed&&<button onClick={()=>{correct('new');announce('')}}>Add missed shift</button>}</div>
 {employee.rows.map(x=><div key={x.id} className="shiftRow"><div className="between"><b>{nice(stamp(x.start).slice(0,10))}</b><strong>{x.end?hours(Math.round((Date.parse(x.end)-Date.parse(x.start))/60000)):'Open'}</strong></div>
 <div className="between"><div>{stamp(x.start).slice(-5)} – {x.end?stamp(x.end).slice(-5):'No finish time'}<small>{x.reason||'Still clocked in'}</small></div>
 {!signed&&<button aria-label={'Correct shift '+stamp(x.start)} onClick={()=>{correct(x.id);announce('')}}><Pencil/></button>}</div>
 {s.events.filter(y=>y.action==='Correct shift'&&y.id===x.id).map((y,i)=><small key={i}>Corrected by {responsible(y)} on {stamp(y.at).replace('T',' ')} · {y.reason} {y.details}</small>)}</div>)}
 <details><summary>Work recorded this month</summary>
 {s.events.filter(e=>e.staff===employee.id&&stamp(e.at).startsWith(month)&&e.action!=='Clock').reverse().map((e,i)=><div className="attendance" key={i}><b>{stamp(e.at).replace('T',' ')} · {e.action}</b><p>{e.details} {e.reason}</p></div>)}</details></>}
 {edit==='new'&&employee&&<form className="stack" onSubmit={async e=>{e.preventDefault();if(await run('Add missed shift',{...fields(e.currentTarget),month},employee.id)){correct('');announce('Missed shift added.')}}}>
 <b>{employee.name} · {monthTitle(month)}</b>
 <label>Start<input name="start" type="datetime-local" min={month+'-01T00:00'} max={local()} required/></label>
 <label>Finish<input name="end" type="datetime-local" min={month+'-01T00:00'} max={local()} required/></label>
 <label>Reason<input name="reason" required/></label><button className="handover">Save shift</button></form>}
 {shift&&<form className="stack" onSubmit={async e=>{e.preventDefault();if(await run('Correct shift',fields(e.currentTarget),shift.id)){correct('');announce('Shift corrected.')}}}>
 <b>{shift.name}</b><label>Start<input name="start" required type="datetime-local" defaultValue={stamp(shift.start)}/></label>
 <label>Finish<input name="end" required type="datetime-local" max={local()} defaultValue={shift.end?stamp(shift.end):''}/></label><label>Reason for correction<input name="reason" required/></label><button className="handover"><Clock3/>Save correction</button></form>}
 {panel==='sign'&&<form className="stack" onSubmit={async e=>{e.preventDefault();if(await run(signed?'Reopen month':'Review month',{month,...fields(e.currentTarget)},''))dismiss()}}>
 <h3>{monthTitle(month)}</h3>
 {!signed&&data.missing.length>0&&<p>{data.missing.length} expenses without photos. Check the slips.</p>}
 {!signed&&data.unlinked.length>0&&<p>{data.unlinked.length} shopping items without linked expenses.</p>}
 {signed&&<label>Reason to reopen<input name="reason" required/></label>}<button className="handover"><Check/>{signed?'Reopen month':'Sign off month'}</button></form>}
 </ReportPanel>}
 </div>
}
