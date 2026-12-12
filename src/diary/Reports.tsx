import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowDownLeft,ArrowUpRight,ChevronLeft,ChevronRight,Wallet,PawPrint,X,TriangleAlert,Check,Clock3,Pencil,LockKeyhole,ReceiptText} from 'lucide-react'
import {day,money,monthly,stamp,local,plus} from '../../supabase/functions/_shared/diary'
import type {Diary} from '../../supabase/functions/_shared/diary'
import {Ledger,ExpenseList} from './Operations'
import type {Run} from './Operations'
import {fields,nice} from './format'
import {demo} from './sample'
import './reports.css'

type Props={s:Diary,token:string,close:()=>void,busy:boolean,error:string,run:Run}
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

export default function Reports({s,token,close,busy,error,run}:Props){
 const today=day(),thisMonth=today.slice(0,7)
 const [month,setMonth]=useState(thisMonth)
 const data=useMemo(()=>monthly(s,month),[s,month])
 const {days,visits,deliver,received,spent,refunds,expenses,team,tasks}=data
 const [selected,pick]=useState(''),[compare,vs]=useState(''),[panel,view]=useState(''),[staff,who]=useState(''),[edit,correct]=useState(''),[metric,measure]=useState<'received'|'dogs'|'costs'>('received')
 const [notice,announce]=useState(''),[page,move]=useState(0)
 const signed=s.signed?.[month]
 const errors=days.filter(x=>x.difference!==null&&x.difference!==0)
 const unfinished=days.filter(x=>x.date<today&&x.items.length&&!x.closed)
 const missed=team.filter(x=>x.open.some(y=>stamp(y.start).slice(0,10)<today))
 const week=days.slice(Math.max(0,days.length-7*(page+1)),Math.max(0,days.length-7*page))
 const chosen=days.find(x=>x.date===selected)||week.at(-1)
 const other=days.find(x=>x.date===compare&&x!==chosen)||days[days.indexOf(chosen!)-1]||days.find(x=>x!==chosen)
 const employee=team.find(x=>x.id===staff)
 const shift=employee?.rows.find(x=>x.id===edit)
 const sumHours=team.reduce((a,x)=>a+x.minutes,0)
 const max=Math.max(1,...week.map(x=>Math.abs(x[metric])))
 const fmt=(v:number)=>metric==='dogs'?String(v):amount(v)
 const active=team.filter(x=>x.open.length>0).length
 function period(m:string){if(!m||m>thisMonth)return;setMonth(m);pick('');vs('');move(0);announce('')}
 function showDay(d:string){pick(d);move(Math.floor((days.length-1-days.findIndex(x=>x.date===d))/7))}
 function profile(id:string){who(id);correct('');view('staff')}
 function dismiss(){if(edit)correct('');else view('');announce('')}
 const labels={cash:'Cash-up',tasks:'Grooming work',costs:'Expenses',staff:edit==='new'?'Add missed shift':shift?'Correct shift':employee?.name,issues:'Needs attention',sign:'Month sign-off'} as Record<string,string|undefined>
 const table=chosen?[['Dogs',String(chosen.dogs),other&&String(other.dogs)],['Received',amount(chosen.received),other&&amount(other.received)],['Expenses',amount(chosen.costs),other&&amount(other.costs)],['Till',chosen.difference===null?'Open':gap(chosen.difference),other&&(other.difference===null?'Open':gap(other.difference))]]:[]
 useEffect(()=>{window.scrollTo(0,0)},[])
 return <div className="gp reports">
 <header><div className="reportWrap between reportNav">
 <div className="line"><img src="/logo-transparent-optimized.png" alt="Groomers"/><b>Management</b></div>
 <div className="line">{demo&&<span className="demoTag">Sample figures</span>}<button aria-label="Close monthly reports" disabled={busy} onClick={close}><X/></button></div>
 </div></header>
 <main className="reportWrap">
 <div className="between reportTitle"><h1>Monthly overview</h1>
 <div className="monthChoice"><button aria-label="Previous month" onClick={()=>period(plus(month+'-01',-1).slice(0,7))}><ChevronLeft/></button>
 <label>{monthTitle(month)}<input aria-label="Report month" type="month" value={month} max={thisMonth} onChange={e=>period(e.target.value)} onClick={e=>{try{e.currentTarget.showPicker()}catch{/* native fallback */}}}/></label>
 <button aria-label="Next month" disabled={month>=thisMonth} onClick={()=>period(plus(month+'-01',32).slice(0,7))}><ChevronRight/></button></div></div>
 {error&&!panel&&<p role="alert" className="bad">{error}</p>}
 <div className="totals">
 <section className="mint"><div>Money in<ArrowDownLeft/></div><strong>{amount(received)}</strong><small>{refunds?'After '+amount(refunds)+' refunds':days.length+' trading days'}</small></section>
 <button className="peach" onClick={()=>view('costs')}><div>Expenses<ArrowUpRight/></div><strong>{amount(spent)}</strong><small>{expenses.length} purchases <ChevronRight/></small></button>
 <section className="sky"><div>After expenses<Wallet/></div><strong>{amount(received-spent)}</strong><small>Receipts minus expenses</small></section>
 <button className="lilac" onClick={()=>view('tasks')}><div>Dogs finished<PawPrint/></div><strong>{visits.length}</strong><small>{visits.length-deliver} picked up · {deliver} delivered <ChevronRight/></small></button>
 </div>
 {(errors.length+unfinished.length+missed.length>0)&&<button className="attention" onClick={()=>view('issues')}><TriangleAlert/><span>{[errors.length?errors.length+' cash-up '+(errors.length===1?'difference':'differences'):'',unfinished.length?unfinished.length+' days without cash-up':'',missed.length?missed.length+' staff with unfinished shifts':''].filter(Boolean).join(' · ')}</span><ChevronRight/></button>}
 <div className="reportGrid">
 <section className="reportCard compare">
 <div className="between"><h2>Daily comparison</h2><div className="line">
 <button aria-label="Earlier days" disabled={(page+1)*7>=days.length} onClick={()=>{move(page+1);pick('');vs('')}}><ChevronLeft/></button>
 <button aria-label="Later days" disabled={!page} onClick={()=>{move(page-1);pick('');vs('')}}><ChevronRight/></button></div></div>
 <div className="segments">{(['received','dogs','costs'] as const).map((x,i)=><button key={x} aria-pressed={metric===x} onClick={()=>measure(x)}>{['Receipts','Dogs','Expenses'][i]}</button>)}</div>
 {week.length?<div className={'plot '+metric}>{week.map(x=><button key={x.date} aria-label={nice(x.date)+' '+fmt(x[metric])} aria-pressed={x===chosen} onClick={()=>{pick(x.date);vs('')}}>
 <b>{fmt(x[metric])}</b><i style={{height:Math.max(3,Math.abs(x[metric])/max*122)}}/><span>{shortDate(x.date)}</span></button>)}</div>:<p className="block">No trading days recorded.</p>}
 </section>
 <section className="reportCard comparison"><h2>Cash-ups</h2>
 {chosen?<><div className="compareRow pickers"><span>Compare</span>{[chosen,other].map((x,i)=>x?<select key={i} aria-label={i?'Compare with':'Cash-up day'} value={x.date} onChange={e=>i?vs(e.target.value):showDay(e.target.value)}>{days.slice().reverse().filter(y=>!i||y!==chosen).map(y=><option key={y.date} value={y.date}>{nice(y.date)}</option>)}</select>:<span key={i}/>)}</div>
 {table.map(([name,a,b])=><div key={name} className="compareRow"><span>{name}</span><b>{a}</b><span>{b}</span></div>)}
 <button className="openDaily" onClick={()=>view('cash')}><ReceiptText/>View {nice(chosen.date)} cash-up<ChevronRight/></button></>:<p>No cash-ups recorded.</p>}
 </section>
 </div>
 <section className="reportCard peopleTable">
 <div className="between"><h2>Staff attendance</h2><span className="teamMeta">{team.length} staff · {hours(sumHours)} worked{month===thisMonth?' · '+active+' on duty':''}</span></div>
 <div className="staffLine colTitles"><span>Employee</span><span>Days in</span><span>Hours worked</span><span>Monthly plan</span><span/></div>
 {team.map((x,i)=><button key={x.id} className="staffLine" onClick={()=>profile(x.id)}>
 <span className="personName"><i className={'avatar tone'+i%5}>{x.name.split(' ').map(n=>n[0]).slice(0,2).join('')}</i><span>{x.name}{x.open.length>0&&<small>{missed.includes(x)?'Check clock-out':'On duty'}</small>}</span></span>
 <span>{x.days}</span><b>{hours(x.minutes)}</b><span className="planBar">{x.planned!==undefined?hours(x.planned):'Set hours'}{x.planned!==undefined&&x.planned>0&&<span><i style={{width:Math.min(100,100*x.minutes/x.planned)+'%'}}/></span>}</span><ChevronRight/></button>)}
 <small>Hours include finished shifts only. Select a name for times, reasons and corrections.</small>
 </section>
 <div className="endReport"><span>{signed?'Signed off by '+signed.by+' · '+stamp(signed.at).replace('T',' '):month===thisMonth?'This month is still open.':'Month awaiting review'}</span>
 {month<thisMonth&&<button onClick={()=>view('sign')}><LockKeyhole/>{signed?'Reopen month':'Review & sign off'}</button>}</div>
 </main>
 {panel&&<ReportPanel key={panel+edit} title={labels[panel]||'Details'} busy={busy} close={dismiss} error={error}>
 {notice&&<p role="status" className="includedNote">{notice}</p>}
 {panel==='cash'&&chosen&&<><h3>{nice(chosen.date,true)}</h3><Ledger s={s} date={chosen.date} token={token}/></>}
 {panel==='issues'&&<>
 {errors.map(x=><button key={x.date} onClick={()=>{showDay(x.date);view('cash')}}>{nice(x.date)} · {gap(x.difference!)}<ChevronRight/></button>)}
 {unfinished.map(x=><button key={x.date} onClick={()=>{showDay(x.date);view('cash')}}>{nice(x.date)} · Missing cash-up<ChevronRight/></button>)}
 {missed.map(x=><button key={x.id} onClick={()=>profile(x.id)}>{x.name} · Unfinished shift<ChevronRight/></button>)}</>}
 {panel==='costs'&&<><h3>{amount(spent)} spent in {monthTitle(month)}</h3>
 {(['Cash','Card','EFT'] as const).map(m=><div key={m} className="between"><span>{m==='Cash'?'Till cash':m==='Card'?'Company card':'Bank transfer'}</span><b>{amount(expenses.filter(x=>x.method===m).reduce((a,x)=>a+x.amount,0)-(m==='Cash'?days.reduce((n,x)=>n+x.returned,0):0))}</b></div>)}
 {days.filter(x=>x.items.some(e=>e.kind==='Expense')).reverse().map(x=><details key={x.date}><summary>{nice(x.date)} · {amount(x.costs)}</summary><ExpenseList s={s} date={x.date} token={token}/></details>)}</>}
 {panel==='tasks'&&<><p>Recorded on {visits.length} completed visits</p>
 {tasks.map(([task,n])=><div key={task} className="between attendance"><span>{task}</span><b>{n}</b></div>)}
 {!tasks.length&&<p>No grooming tasks recorded.</p>}</>}
 {panel==='staff'&&employee&&!edit&&<>
 <div className="includedNote">{hours(employee.minutes)} worked across {employee.days} days{employee.planned!==undefined?' · '+hours(employee.planned)+' planned':''}</div>
 {!signed&&<details><summary>Set monthly hours</summary><form className="stack" onSubmit={async e=>{e.preventDefault();if(await run('Plan hours',{...fields(e.currentTarget),month},employee.id))announce('Monthly hours saved.')}}>
 <label>Planned hours for {monthTitle(month)}<input type="number" name="hours" min="0" max="744" step=".01" defaultValue={employee.planned===undefined?'':+(employee.planned/60).toFixed(2)} required/></label><button>Save hours</button></form></details>}
 <div className="between"><h3>Shifts</h3>{!signed&&<button onClick={()=>{correct('new');announce('')}}>Add missed shift</button>}</div>
 {employee.rows.map(x=><div key={x.id} className="shiftRow"><div className="between"><b>{nice(stamp(x.start).slice(0,10))}</b><strong>{x.end?hours(Math.round((Date.parse(x.end)-Date.parse(x.start))/60000)):'Open'}</strong></div>
 <div className="between"><div>{stamp(x.start).slice(-5)} – {x.end?stamp(x.end).slice(-5):'No finish time'}<small>{x.reason||'Still clocked in'}</small></div>
 {!signed&&<button aria-label={'Correct shift '+stamp(x.start)} onClick={()=>{correct(x.id);announce('')}}><Pencil/></button>}</div>
 {s.events.filter(y=>y.action==='Correct shift'&&y.id===x.id).map((y,i)=><small key={i}>Corrected by {y.by} · {y.reason}</small>)}</div>)}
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
 <h3>{monthTitle(month)}</h3><p>{days.length} trading days · {errors.length} cash-up differences · {hours(sumHours)} worked</p>
 {signed&&<label>Reason to reopen<input name="reason" required/></label>}<button className="handover"><Check/>{signed?'Reopen month':'Sign off month'}</button></form>}
 </ReportPanel>}
 </div>
}
