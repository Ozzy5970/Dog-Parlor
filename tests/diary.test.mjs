import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply,day,at,uid,report,total,staffView,slots,holds,active,cents,changes,monthly } from '../supabase/functions/_shared/diary.ts'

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
 assert.equal(moved.visits[0].status,'Request')
 assert.equal(moved.visits[0].proposed,true)
 assert.equal(run(moved,'Accept').visits[0].status,'Booked')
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

const desk={...base,requiresOpening:true}
const punch=(s,who=staff)=>run(s,'Clock',{direction:'in'},who)
const float=(s,who=staff)=>run(s,'Float',{amount:'300'},who)
const opened=float(punch(desk))
const out={direction:'out',reason:'End of shift'}
const expense={amount:'100',reason:'Shampoo',category:'Grooming supplies',method:'Cash'}
test('Shared opening requires a clocked-in worker and cannot be repeated',()=>{
 assert.throws(()=>float(desk),/Clock in/)
 assert.throws(()=>float(punch(desk),owner),/Clock in/)
 assert.throws(()=>float(punch(opened,owner),owner),/already recorded/)
 assert.throws(()=>run(opened,'Clock',out,staff),/Cash up/)
 const early=run(punch(opened,owner),'Clock',{...out,reason:'Leaving early'},staff)
 assert.equal(early.shifts[0].reason,'Leaving early')
 assert.throws(()=>run(early,'Expense',expense,staff),/clocked-in/)
})
test('Only cash withdrawals affect the drawer and change cannot exceed the original amount',()=>{
 assert.throws(()=>run(opened,'Expense',{...expense,category:''},staff),/reason/)
 const taken=run(opened,'Expense',expense,staff)
 const id=taken.entries.at(-1).id
 const change=run(taken,'Return',{amount:'25'},staff,now,id)
 assert.equal(report(change,date).expected,22500)
 assert.throws(()=>run(change,'Return',{amount:'75.01'},staff,now,id),/exceeds/)
 const card=run(change,'Expense',{...expense,method:'Card'},staff)
 const eft=run(card,'Expense',{...expense,method:'EFT'},staff)
 assert.throws(()=>run(eft,'Return',{amount:'1'},staff,now,eft.entries.at(-1).id),/withdrawal/)
 assert.equal(report(eft,date).expected,22500)
 assert.equal(report(eft,date).costs,27500)
})
test('Closing saves the actual shortage, blocks new trades and permits the final clock-out',()=>{
 const close=run(opened,'Close',{amount:'295'},staff)
 const t=report(close,date)
 assert.equal(t.closed.amount-t.expected,-500)
 assert.throws(()=>run(close,'Expense',expense,staff),/closed/)
 assert.throws(()=>run(run(book(opened),'Arrive',{checked:'yes'},staff),'Close',{amount:'300'},staff),/handovers/)
 const ended=run(close,'Clock',out,staff,now+60000)
 assert.ok(ended.shifts[0].end)
 assert.throws(()=>punch(ended),/closed/)
})
test('Staff pause lasts until explicitly resumed and leaves manual booking available',()=>{
 const paused=run(opened,'Pause',{state:'pause'},staff)
 assert.deepEqual(slots(paused,date,[90],true,now),[])
 assert.ok(slots(paused,date,[90],false,now).length)
 assert.deepEqual(slots(paused,date,[90],true,now+7200000),[])
 assert.ok(slots(run(paused,'Pause',{state:'resume'},staff),date,[90],true,now+7200000).length)
})
test('Only an owner can sign a finished, reconciled month and reopen it with a reason',()=>{
 const f={month:'2026-12'},later=at('2027-01-02','10:00')
 const close=run(opened,'Close',{amount:'300'},staff)
 const done=run(close,'Clock',out,staff,now+3600000)
 assert.throws(()=>run(close,'Review month',f,owner,later),/unfinished/)
 assert.throws(()=>run(done,'Review month',f,staff,later),/owner/)
 assert.throws(()=>run(done,'Review month',f,owner),/finished/)
 const signed=run(done,'Review month',f,owner,later)
 assert.equal(signed.signed[f.month].by,owner.name)
 assert.throws(()=>run(signed,'Reopen month',f,owner,later),/reason/)
 assert.equal(run(signed,'Reopen month',{...f,reason:'Check time'},owner,later).signed[f.month],undefined)
})

test('Quarter hours are available to staff only, with reasoned overrides for closed days',()=>{
 assert.ok(slots(base,date,[90],false,now).includes('08:15'))
 assert.ok(!slots(base,date,[90],true,now).includes('08:15'))
 const closed={...f,date:'2026-12-15',override:'yes',overrideReason:'Exceptional opening'}
 assert.throws(()=>book(base,true,closed))
 assert.throws(()=>book(base,false,{...closed,overrideReason:''}))
 assert.match(book(base,false,closed).events.at(-1).details,/Exceptional opening/)
})
test('A rescheduled family request remains pending until staff confirm the reply',()=>{
 const family=book(base,true,f,[dog,{...dog,name:'Pip'}])
 const proposal=run(family,'Move',{date,time:'10:15'})
 assert.ok(proposal.visits.every(x=>x.time==='10:15'&&x.status==='Request'&&x.proposed))
 assert.ok(run(proposal,'Accept').visits.every(x=>x.status==='Booked'&&!x.proposed&&x.time==='10:15'))
})
test('A proposed change to a confirmed visit protects both times without double counting overlap',()=>{
 const proposed=run({...v,limit:1},'Move',{date,time:'11:00'})
 const after=slots(proposed,date,[30],true,now)
 assert.ok(!after.includes('08:00')&&!after.includes('11:00'))
 assert.equal(run(proposed,'Withdraw proposal').visits[0].time,'08:00')
 assert.ok(slots(run(proposed,'Accept'),date,[30],true,now).includes('08:00'))
 assert.ok(slots(run(v,'Move',{date,time:'08:15'}),date,[30],true,now).includes('08:30'))
})
test('Settling a shopping trip records exactly one return with a preserved original and matching audit',()=>{
 const taken=run(opened,'Expense',{...expense,reason:'Pencils'},staff)
 const id=taken.entries.at(-1).id
 const details={category:'Stationery',actual:'65',reason:'Pens',receipt:'sample'}
 const settled=run(taken,'Update expense',details,staff,now,id)
 assert.equal(report(settled,date).expected,23500)
 assert.equal(settled.entries.at(-1).amount,3500)
 assert.equal(settled.entries.at(-2).receipt,'sample')
 assert.equal(settled.entries.at(-2).amount,10000)
 assert.equal(settled.events.at(-1).staff,staff.id)
 assert.match(settled.events.at(-1).details,/Pencils/)
 assert.throws(()=>run(settled,'Return',{amount:'35'},staff,now,id))
 assert.throws(()=>run(settled,'Update expense',{...details,actual:'30'},staff,now,id))
 assert.equal(report(run(settled,'Update expense',details,staff,now,id),date).expected,23500)
})
test('The service fee covers the whole groom and stale individual extras are rejected',()=>{
 const shop={...base,services:[{...base.services[0],name:'Large dog full groom',size:'Large'}],options:[
 {id:'n',name:'Nails',price:8000},{id:'b',name:'Body clip',price:10000},{id:'e',name:'Clean ears',price:4000},{id:'t',name:'Teeth brushing',price:5000}]}
 const choice={...dog,cut:'Summer cut'}
 const order=book(shop,false,{...f,estimate:'35000'},[choice])
 assert.equal(order.visits[0].price,35000)
 assert.equal(order.visits[0].breakdown.find(x=>x.name==='Body clip').amount,0)
 assert.throws(()=>book(shop,true,f,[{...choice,extras:'n,e'}]))
 assert.throws(()=>book(shop,false,{...f,estimate:'44000'},[choice]))
 assert.equal(book(shop,true,f,[{...dog,cut:'Summer cut'}]).visits[0].price,35000)
})
test('Immediate clock-out remains visible and staff cannot mutate records after leaving',()=>{
 const ended=run(opened,'Clock',{direction:'out',reason:'Clocked in by mistake'},staff)
 assert.ok(staffView(ended,staff,now).shifts[0].end)
 assert.equal(ended.shifts[0].start,ended.shifts[0].end)
 assert.throws(()=>book(ended),/clocked-in/)
 assert.equal(punch(ended).shifts.length,2)
})


test('Shared shopping list changes never post a purchase or leak to public data',()=>{
 const added=run(opened,'Add supply',{quantity:'2 bottles',item:'Shampoo'},staff)
 const id=added.supplies[0].id
 assert.throws(()=>run(added,'Add supply',{quantity:'1',item:'shampoo'},staff))
 const edited=run(added,'Edit supply',{quantity:'3 bottles',item:'Shampoo'},staff,now,id)
 const bought=run(edited,'Bought',{},staff,now,id)
 assert.equal(bought.supplies[0].completedBy,staff.name)
 assert.equal(bought.entries.length,opened.entries.length)
 assert.equal(staffView(bought,guest).supplies,undefined)
 assert.equal(run(bought,'Restore supply',{},staff,now,id).supplies[0].bought,undefined)
})
test('Worksheet captures actual work, coat and handling separately from customer preferences',()=>{
 const order=book(base,true,f,[{...dog,cut:'Trim & tidy',callback:'yes',behaviour:'Nervous',coatReport:'Some knots'}])
 const visit=run(run(order,'Accept'),'Arrive',{checked:'yes'})
 const current=run(visit,'Ready',{...done,temper:'Caution',coat:'Matted',finish_blade:'Blade #7',clipFinish:'Shaved',finish_n:'Nails'})
 assert.equal(current.visits[0].callback,'yes')
 assert.equal(current.visits[0].behaviour,'Nervous')
 assert.equal(current.visits[0].temper,'Caution')
 assert.equal(current.visits[0].price,35000)
 assert.deepEqual(current.visits[0].workItems,['Blade #7','Nails','Shaved'])
})
test('Management totals reconcile with the till, ignore float and count finished shifts only',()=>{
 const taken=run(opened,'Expense',expense,staff)
 const returned=run(taken,'Return',{amount:'25'},staff,now,taken.entries.at(-1).id)
 const charges=run(run(book(returned),'Payment',pay,staff),'Refund',{amount:'25',reason:'Correction',method:'Card'})
 const ongoing=monthly(charges,'2026-12')
 assert.equal(ongoing.received,32500)
 assert.equal(ongoing.spent,7500)
 assert.equal(ongoing.team[0].minutes,0)
 assert.equal(ongoing.days[0].expected,22500)
 const counted=run(charges,'Close',{amount:'220'},staff)
 const end=run(counted,'Clock',out,staff,now+3600000)
 const fields={month:'2026-12',hours:'160'}
 assert.throws(()=>run(end,'Plan hours',fields,staff,now,staff.id))
 const plan=run(end,'Plan hours',fields,owner,now,staff.id)
 const overview=monthly(plan,fields.month)
 assert.equal(overview.days[0].difference,-500)
 assert.equal(overview.team[0].minutes,60)
 assert.equal(overview.team[0].planned,9600)
 assert.equal(staffView(plan,staff).planned,undefined)
})
test('Wash and dry includes brushing at the package price',()=>{
 const wash={...base,services:[{...base.services[0],name:'Wash & blow dry'}]}
 const visit=book(wash,true,f,[{...dog,cut:'No cut'}]).visits[0]
 assert.deepEqual(visit.breakdown.slice(1),[{name:'Wash & blow dry',amount:0},{name:'Brush',amount:0}])
 assert.equal(visit.price,35000)
})
test('Owners can restore a missed shift with a reason, without overlap or changing a signed month',()=>{
 const missed={start:'2026-12-10T08:00',end:'2026-12-10T16:00',month:'2026-12',reason:'Missed both punches'}
 const add=(s,fields=missed,a=owner)=>run(s,'Add missed shift',fields,a,now,staff.id)
 assert.throws(()=>add(opened,missed,staff),/owner/)
 assert.throws(()=>add(opened,{...missed,reason:''}),/reason/)
 assert.throws(()=>add(opened,{...missed,month:'2026-11'}),/month/)
 assert.throws(()=>add({...opened,signed:{'2026-12':{by:owner.name}}}),/Reopen/)
 const restored=add(opened)
 assert.throws(()=>add(restored),/overlapping/)
 assert.equal(monthly(restored,missed.month).team[0].minutes,480)
 assert.match(restored.shifts.at(-1).reason,/Owner.*Missed both/)
})
