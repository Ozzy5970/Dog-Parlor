import {useState} from 'react'
import {Pencil, Check} from 'lucide-react'
import {money,total} from '../../supabase/functions/_shared/diary'
import type {Diary,Visit} from '../../supabase/functions/_shared/diary'
import type {Run} from './Operations'

const parse=(value:string)=>/^\d{1,7}([.,]\d{1,2})?$/.test(value)?Math.round(Number(value.replace(',','.'))*100):null
export function Checkout({s,v,run}:{s:Diary,v:Visit,run:Run}){
 const {price,paid,due}=total(s,v)
 const [initial]=useState({price,paid})
 const [editing,edit]=useState(false),[raw,change]=useState(''),[reason,explain]=useState('')
 const [method,choose]=useState(''),[part,split]=useState(false),[partial,enter]=useState('')
 const revised=editing?parse(raw):price
 const revisedDue=revised===null?null:revised-paid
 const changed=revised!==price
 const amount=part?parse(partial):revisedDue
 const noPayment=revisedDue===0
 const issue=revised===null?'Enter a valid price.':revised<paid?'Already paid more than this. Ask the owner to record the refund.':
  revisedDue!==null&&part&&(amount===null||amount<=0||amount>revisedDue)?'Check the amount received.':''
 if(v.legacy||due<=0||!['Ready','With driver'].includes(v.status)||initial.paid!==paid||initial.price!==price)return <p role="alert">This balance has changed. Reopen the visit before taking payment.</p>
 const corrections=s.entries.filter(e=>e.visit===v.id&&['Discount','Extra'].includes(e.kind))
 return <form className="stack checkout" onSubmit={e=>{
  e.preventDefault()
  if(issue||amount===null||revised===null||changed&&!reason.trim()||!noPayment&&!method)return
  void run('Checkout',{expected:String(price),prepaid:String(paid),total:(revised/100).toFixed(2),amount:(amount/100).toFixed(2),reason:changed?reason.trim():'',method:noPayment?'':method},v.id)
 }}>
 <section className="bill">
 <div className="between"><h3>{v.name}</h3><span>{v.client}</span></div>
 <div className="between"><b>{v.title}{v.addOns?' + extras':''}</b><b>{money(v.price)}</b></div>
 {v.cut&&v.cut!=='No cut'&&v.cut!==v.title&&<p>{v.cut}</p>}
 {v.breakdown&&v.breakdown.length>1&&<details><summary>Service breakdown</summary>{v.breakdown.map((x,i)=><div key={i} className="between">{x.name}<span>{x.amount?money(x.amount):'Included'}</span></div>)}</details>}
 {v.done?<p>Work recorded · {[v.done,...(v.workItems||[])].join(', ')}</p>:v.plan&&v.plan!=='-'?<p>Planned · {v.plan.replaceAll('|',', ')}</p>:null}
 {corrections.map(e=><div key={e.id} className="between"><span>{e.reason}</span><b>{e.kind==='Discount'?'−':'+'}{money(e.amount)}</b></div>)}
 <div className="between billTotal"><b>Cost {money(price)}</b><button type="button" className="bare" onClick={()=>{edit(!editing);change((price/100).toFixed(2));explain('');split(false)}}><Pencil/>{editing?'Keep original':'Change price'}</button></div>
 {editing&&<div className="stack correction">
 <label>New total (R)<input autoFocus inputMode="decimal" value={raw} required onFocus={e=>e.target.select()} onChange={e=>{change(e.target.value);split(false)}}/></label>
 {changed&&<label>Reason for change<input required maxLength={160} value={reason} onChange={e=>explain(e.target.value)}/></label>}
 {changed&&revised!==null&&<b>{money(price)} → {money(revised)}</b>}
 </div>}
 <div className="between"><span>Already paid</span><strong>{money(paid)}</strong></div>
 <div className="between balance"><strong>Due</strong><strong>{revisedDue===null||revisedDue<0?'—':money(revisedDue)}</strong></div>
 </section>
 {!noPayment&&<>
 <div className="tenders">{['Cash','Card','EFT'].map(m=><button key={m} type="button" aria-pressed={method===m} onClick={()=>choose(m)}>{m}</button>)}</div>
 <button type="button" className="bare" onClick={()=>{split(!part);enter('')}}>{part?'Pay full balance':'Part payment'}</button>
 {part&&<label>Amount received (R)<input inputMode="decimal" required autoFocus value={partial} onChange={e=>enter(e.target.value)}/></label>}
 </>}
 {issue&&<p role="alert" className="notice">{issue}</p>}
 <button className="handover" disabled={!!issue||changed&&!reason.trim()||!noPayment&&!method}><Check/>{noPayment?'Save corrected price':'Record payment'+(amount!==null&&amount>0?' · '+money(amount):'')}</button>
 </form>
}
