import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply,day,at,uid,report,total,staffView,slots,holds,active,cents,changes } from '../supabase/functions/_shared/diary.ts'

const owner={role:'owner',name:'Owner',id:'a'},staff={role:'staff',name:'Groomer',id:'b'},guest={role:'public',name:'Web',id:''}
const date='2026-12-14',now=at(date,'07:30')
const base={rev:0,limit:2,hours:{1:['08:00','17:00']},notice:30,interval:30,advance:60,paused:false,blocks:[],entries:[],events:[],shifts:[],visits:[],
 services:[{id:'a',name:'Wash',active:true,price:35000,mins:90,size:'All'}]}
const dog={name:'Zach',size:'Large',breed:'Lab',service:'a',pet:'',cut:'',note:'',care:'None reported'}
const f={date,time:'08:00',client:'Practice Test',phone:'0000000000',transport:'None'}
const book=(s=base,web=false,fields=f,dogs=[dog])=>apply(s,web?guest:staff,{action:web?'Request':'Book',fields,dogs,key:uid()},now)
const run=(s,action,fields={},actor=owner,t=now,id=s.visits[0]?.id)=>apply(s,actor,{action,id,fields,key:uid()},t)
const v=book(),here=run(v,'Arrive',{checked:'yes'}),done={checked:'yes',groomer:'Sam',done:'Tidy'}
const pay={amount:'350',method:'Card'}
const paid=run(here,'Payment',pay,staff)
const soon=run(here,'Soon')
const ready=run(paid,'Ready',done)
const left=run(ready,'Collect',{collector:'Kelly'})
test('notice boundary, closing and closed days',()=>{
 assert.equal(slots(base,date,[90],true,now)[0],'08:00')
 assert.equal(slots(base,date,[90],true,now+1)[0],'08:30')
 assert.equal(slots(base,date,[90],true,now).at(-1),'15:30')
 assert.deepEqual(slots(base,'2026-12-13',[90],true,now),[])
 assert.equal(day(at(date)),date)
})
test('cannot submit before public notice or without date',()=>{
 assert.throws(()=>book(base,true,{...f,date:undefined}))
 assert.throws(()=>apply(base,guest,{key:uid(),action:'Request',fields:f,dogs:[dog]},now+1))
})
test('overlap across middle, endpoint touching and blocked slots',()=>{
 const full=book({...base,limit:1},false,{...f,time:'09:00'})
 const available=slots(full,date,[90],true,now)
 assert.ok(!available.includes('08:00')&&available.includes('10:30'))
 assert.throws(()=>book({...base,blocks:[{from:'2026-12-14T06:30Z',to:'2026-12-14T07:30Z'}]}))
})
test('two dogs accepted atomically and third blocked',()=>{
 const group=book(base,true,f,[dog,{...dog,name:'Toby'}])
 assert.ok(group.visits.every(x=>holds(x,now)))
 assert.throws(()=>book(group,false,f,[{...dog,name:'Lou'}]))
 assert.throws(()=>book(v,true,f,[{...dog,name:'A'},{...dog,name:'B'}]))
 assert.equal(v.visits.length,1)
 const accepted=run(group,'Accept')
 assert.ok(accepted.visits.every(x=>x.status==='Booked'))
 assert.throws(()=>run(accepted,'Accept'))
 assert.throws(()=>run(group,'Accept',{},owner,at(date,'08:00')))
})
test('duplicate, size, inactive service and delivery checks',()=>{
 assert.throws(()=>book(v))
 assert.throws(()=>book({...base,services:[{...base.services[0],size:'Small'}]}))
 assert.throws(()=>book({...base,services:[{...base.services[0],active:false}]}))
 assert.throws(()=>book(base,true,{...f,transport:'Both'}))
 assert.throws(()=>book({...base,paused:true},true))
})
test('no start step, reminder keeps custody, prepayment leaves status unchanged',()=>{
 assert.ok(active(soon.visits[0]))
 assert.equal(soon.visits[0].status,'Here')
 assert.equal(paid.visits[0].status,'Here')
 assert.equal(run(v,'Payment',pay).visits[0].status,'Booked')
 assert.equal(active(ready.visits[0]),true)
 assert.equal(active(left.visits[0]),false)
 assert.throws(()=>run(left,'Collect',{collector:'Kelly'}))
})
test('care confirmation and groom review required, direct pickup possible',()=>{
 assert.throws(()=>run(v,'Arrive'))
 assert.throws(()=>run(here,'Ready',{...done,checked:''}))
 assert.equal(run(paid,'Collect',{...done,collector:'Kelly'},staff).visits[0].status,'Collected')
 assert.throws(()=>run(here,'Collect',{...done,collector:'Kelly',reason:'credit'},staff))
})
test('payments, change of price, split settlement and refund limits',()=>{
 assert.throws(()=>run(paid,'Payment',pay))
 assert.throws(()=>run(paid,'Refund',{...pay,amount:'351',reason:'Error'}))
 const priced=run(v,'Service',{name:'Wash',price:'410',mins:'90',active:'yes',size:'All'},owner,now,'a')
 assert.equal(total(priced,priced.visits[0]).price,35000)
 const deposit=run(v,'Payment',{...pay,amount:'100'})
 const cancelled=run(deposit,'Cancel',{reason:'Called'})
 assert.equal(total(cancelled,cancelled.visits[0]).due,-10000)
 assert.equal(total(run(cancelled,'Refund',{...pay,amount:'100',reason:'Agreed'}),cancelled.visits[0]).due,0)
 for(const amount of ['-1','1.123','Infinity','0.001',''])assert.throws(()=>cents(amount))
})
test('cash-up reconciles changes, refunds, split tenders and variances',()=>{
 let s=run(v,'Float',{amount:'300'})
 s=run(s,'Extra',{amount:'50',reason:'coat'})
 s=run(s,'Discount',{amount:'40',reason:'voucher'})
 for(const [method,amount] of [['Cash','160'],['Card','100'],['EFT','100']])s=run(s,'Payment',{method,amount})
 s=run(s,'Expense',{amount:'20',method:'Cash',reason:'supplies'})
 assert.equal(report(s,date).expected,44000)
 assert.equal(report(s,date).received,36000)
 assert.throws(()=>run(s,'Close',{amount:'430'}))
 s=run(s,'Close',{amount:'430',reason:'short'})
 assert.throws(()=>run(s,'Expense',{amount:'20',method:'Cash',reason:'more'}))
 assert.ok(report(s,date).closed)
 assert.equal(report(run(s,'Reopen',{reason:'check'}),date).closed,null)
})
test('privileges, visibility, private shifts and immutable inputs',()=>{
 for(const op of ['Service','Settings','Discount','Extra','Refund','Reopen','Correct shift'])assert.throws(()=>run(v,op,{},staff),/owner/)
 assert.throws(()=>run(v,'Payment',pay,guest))
 const inWork=run(v,'Clock',{direction:'in'},staff)
 assert.throws(()=>run(inWork,'Clock',{direction:'in'},staff))
 assert.equal(staffView(inWork,guest).visits.length,0)
 assert.equal(staffView(inWork,guest).shifts.length,0)
 assert.equal(staffView(inWork,staff).events.length,0)
 assert.equal(v.shifts.length,0)
 assert.equal(changes(v,inWork).length,1)
 assert.ok(run(inWork,'Clock',{direction:'out'},staff).shifts[0].end)
})
test('pay at pickup uses outstanding amount only and never records a partial handover',()=>{
 const deposit=run(here,'Payment',{amount:'100',method:'EFT'})
 const handover={...done,collector:'Kelly',settle:'Cash',paid:'yes'}
 assert.throws(()=>run(deposit,'Collect',{...handover,paid:''},staff))
 const next=run(deposit,'Collect',handover,staff)
 assert.equal(report(next,date).cash,25000)
 assert.equal(total(next,next.visits[0]).due,0)
 assert.equal(next.visits[0].status,'Collected')
 assert.equal(deposit.entries.length,1)
 assert.throws(()=>run(next,'Collect',handover,staff))
})
test('changed prices and stale requests fail before mutation',()=>{
 assert.throws(()=>book(base,true,{...f,estimate:'1000'}))
 const requested=book(base,true)
 const moved=run(requested,'Move',{date,time:'11:00'})
 assert.equal(moved.visits[0].status,'Booked')
 assert.equal(moved.visits[0].time,'11:00')
 assert.equal(requested.visits[0].time,'08:00')
})
test('family settlement preserves independent balances and custody',()=>{
 const two=book(base,false,f,[dog,{...dog,name:'Pip'}])
 const deposit=run(two,'Payment',{...pay,amount:'100'})
 const payment={expected:'60000',paid:'yes',method:'Card'}
 const full=run(deposit,'Pay family',payment,staff)
 assert.equal(report(full,date).received,70000)
 assert.ok(full.visits.every(x=>x.status==='Booked'&&total(full,x).due===0))
 assert.throws(()=>run(full,'Pay family',payment,staff))
})
test('owner closures respect existing appointments and can be removed',()=>{
 const block={from:date+'T08:00',to:date+'T10:00',reason:'Maintenance'}
 assert.throws(()=>run(v,'Block',block))
 assert.throws(()=>run(base,'Block',block,staff))
 const closed=run(base,'Block',block)
 assert.throws(()=>book(closed,true))
 assert.equal(book(run(closed,'Unblock',closed.blocks[0]),true).visits.length,1)
})
