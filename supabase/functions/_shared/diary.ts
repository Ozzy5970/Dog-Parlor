// Canonical rules for the private rehearsal and the authenticated Edge handler.
// Store integer cents, local appointment dates and UTC audit timestamps.
export type Actor={id:string,name:string,role:'owner'|'staff'|'public'}
export type Service={id:string,name:string,price:number,mins:number,active:boolean,size:string}
export type Dog={name:string,breed:string,size:string,cut:string,note:string,care:string,service:string,pet:string}
export type Visit=Dog & {
 id:string,group:string,client:string,phone:string,email:string,address:string,transport:string,
 date:string,time:string,mins:number,title:string,price:number,status:'Request'|'Booked'|'Here'|'Ready'|'Collected'|'Cancelled'|'No show'|'Expired'|'With driver',
 created:string,arrival?:string,left?:string,alerted?:string,done?:string,groomer?:string,products?:string,
 coat?:string,temper?:string,reason?:string,collector?:string,driver?:string,legacy?:boolean,checked?:boolean,reviewed?:string
}
export type Option={id:string,name:string,price:number|null}
export type Entry={linked?:string,receipt?:string,category?:string,staff?:string,id:string,visit:string,kind:'Payment'|'Refund'|'Extra'|'Discount'|'Expense'|'Return'|'Float'|'Close'|'Reopen',amount:number,method:string,reason:string,by:string,at:string}
export type Shift={id:string,staff:string,name:string,start:string,end?:string,reason?:string}
export type Diary={pauseUntil?:string,options?:Option[],signed?:Record<string,{by:string,at:string}>,onDuty?:number,requiresOpening?:boolean,rev:number,services:Service[],visits:Visit[],entries:Entry[],shifts:Shift[],limit:number,notice:number,interval:number,advance:number,paused:boolean,wa:string,
 contact?:{address:string,phone:string,email:string},hours:Record<string,string[]>,blocks:{from:string,to:string}[],
 events:{at:string,by:string,action:string,id:string,reason:string}[]}
export type Fields=Record<string,string>
export type Command={action:string,id?:string,fields?:Fields,dogs?:Dog[],key:string}
export const uid=()=>crypto.randomUUID()
export const local=(ms=Date.now())=>new Date(ms+7200000).toISOString().slice(0,16)
export const day=(ms=Date.now())=>local(ms).slice(0,10)
export const at=(d:string,t='00:00')=>Date.parse(d+'T'+t+':00+02:00')
export const plus=(d:string,n:number)=>day(at(d)+n*86400000)
export const stamp=(iso:string)=>local(Date.parse(iso))
export const money=(c:number)=>'R'+((c===0?0:c)/100).toLocaleString('en-ZA',{minimumFractionDigits:c%100?2:0,maximumFractionDigits:2})
export const tel=(v:string)=>v.replace(/\D/g,'').replace(/^0/,'27')
export const active=(v:Visit)=>['Ready','Here','With driver'].includes(v.status)
export const holds=(v:Visit,now:number)=>v.status==='Request'&&(v.legacy||Date.parse(v.created)+86400000>now)&&at(v.date,v.time)>now
export function total(s:Diary,v:Visit){
 const list=s.entries.filter(e=>e.visit===v.id)
 let price=['Cancelled','No show','Expired'].includes(v.status)?0:v.price,paid=0
 for(const e of list){
  if(e.kind==='Payment')paid+=e.amount
  if(e.kind==='Refund')paid-=e.amount
  if(price||!['Cancelled','No show','Expired'].includes(v.status)){
   if(e.kind==='Extra')price+=e.amount
   if(e.kind==='Discount')price-=e.amount
  }
 }
 return {price,paid,due:price-paid}
}
export function familyBalances(s:Diary,v:Visit){
 return s.visits.filter(x=>x.group===v.group&&x.date===v.date&&tel(x.phone)===tel(v.phone)&&
 !x.legacy&&['Booked','Here','Ready','With driver','Collected'].includes(x.status)&&total(s,x).due>0)
}
export const pausedNow=(s:Diary,now=Date.now())=>s.paused&&(!s.pauseUntil||Date.parse(s.pauseUntil)>now)
export function options(s:Diary):Option[]{
 return s.options??['Trim & tidy','Body trim','Trim feet','Trim face','Clean under tail','Clean shave face','Shave tummy','Scissor cut all over','Blade #3','Blade 3/4','Blade #4','Blade #5','Blade #7','Summer cut','Puffy legs','Breed groom','Thin out','Wash & blow dry','Brush','Dip','Special shampoo','Nails','Glands','Clean ears','Discuss cut'].map((name,i)=>({name,id:'opt'+i,price:null}))
}
export function report(s:Diary,date:string){
 const items=s.entries.filter(e=>stamp(e.at).startsWith(date))
 const net=(m:string)=>items.filter(e=>e.method===m).reduce((a,b)=>a+(b.kind==='Payment'?b.amount:b.kind==='Refund'?-b.amount:0),0)
 const expense=items.filter(e=>e.kind==='Expense')
 const cash=net('Cash'),card=net('Card'),eft=net('EFT'),opening=items.find(e=>e.kind==='Float')
 const returned=items.filter(e=>e.kind==='Return').reduce((n,e)=>n+e.amount,0)
 const costs=expense.reduce((a,b)=>a+b.amount,0)-returned
 const cashSpent=expense.filter(e=>e.method==='Cash').reduce((a,b)=>a+b.amount,0)
 const digitalSpent=costs-cashSpent+returned
 const expected=(opening?.amount||0)+cash-cashSpent+returned
 const last=items.filter(e=>['Close','Reopen'].includes(e.kind)).at(-1)
 return {items,returned,cashSpent,digitalSpent,cash,card,eft,costs,expected,opening,received:cash+card+eft,closed:last?.kind==='Close'?last:null}
}
export function fits(s:Diary,date:string,time:string,lengths:number[],web:boolean,now:number,skip:string[]=[]) {
 const t=at(date,time),end=t+Math.max(...lengths)*60000
 const hours=s.hours[new Date(date+'T12:00Z').getUTCDay()]
 if(!hours||!Number.isFinite(end)||local(t)!==date+'T'+time||t<at(date,hours[0])||end>at(date,hours[1])||date<day(now)||date>plus(day(now),s.advance))return false
 if(web&&(pausedNow(s,now)||t<now+s.notice*60000||(t-at(date,hours[0]))%(s.interval*60000)!==0))return false
 if(s.blocks.some(b=>Date.parse(b.from)<end&&Date.parse(b.to)>t))return false
 const edges:number[][]=[]
 function span(a:number,b:number){if(a<end&&b>t)edges.push([Math.max(t,a),1],[b,-1])}
 for(const l of lengths)span(t,t+l*60000)
 for(const v of s.visits){
  if(skip.includes(v.id)||(!active(v)&&v.status!=='Booked'&&!holds(v,now)))continue
  const start=at(v.date,v.time)
  // Overdue dogs still on site use a rolling 30 minute buffer.
  span(v.arrival?Math.min(start,Date.parse(v.arrival)):start,Math.max(start+60000*v.mins,active(v)?now+1800000:0))
 }
 let n=0
 return edges.sort((a,b)=>a[0]-b[0]||a[1]-b[1]).every(e=>(n+=e[1])<=s.limit)
}
export function slots(s:Diary,d:string,lens:number[],web:boolean,now:number,skip:string[]=[]){
 const hrs=s.hours[new Date(d+'T12:00Z').getUTCDay()]
 const times:string[]=[]
 if(!hrs||!lens.length)return times
 for(let t=at(d,hrs[0]);t<at(d,hrs[1]);t+=Math.max(s.interval,5)*60000){
  const clock=local(t).slice(-5)
  if(fits(s,d,clock,lens,web,now,skip)&&(web||t>=now-s.interval*60000))times.push(clock)
 }
 return times
}
export function demand(ok:unknown,msg:string):asserts ok{if(!ok)throw new Error(msg)}
export function cents(x:string){
 demand(/^\d{1,7}([.,]\d{1,2})?$/.test(x),'Enter a valid rand amount with at most two decimal places.')
 return Math.round(Number(x.replace(',','.'))*100)
}
export function apply(before:Diary,a:Actor,c:Command,now=Date.now()){
 const s=structuredClone(before),f=c.fields||{},id=c.id||'',op=c.action
 const owner=a.role==='owner',web=a.role==='public',iso=new Date(now).toISOString(),today=day(now)
 demand(c&&typeof c.action==='string'&&typeof c.key==='string'&&typeof id==='string','Invalid request.')
 demand(!web||op==='Request','Sign in to continue.')
 demand(!web||!id,'Invalid request.')
 demand(!web||(!f.reason&&!f.driver),'Invalid request.')
 demand(Object.values(f).every(x=>typeof x==='string'&&x.length<=1200),'Please shorten your notes.')
 for(const v of s.visits)if(v.status==='Request'&&!holds(v,now))v.status='Expired'
 const v=s.visits.find(x=>x.id===id),reason=f.reason?.trim()||''
 const till=report(s,today)
 const requireOwner=()=>demand(owner,'Only the owner can approve this.')
 const why=()=>demand(reason,'Please record a reason.')
 const month=today.slice(0,7)
 const shift=s.shifts.find(x=>!x.end&&x.staff===a.id)
 const working=s.shifts.some(x=>!x.end&&stamp(x.start).startsWith(today))
 if(s.requiresOpening&&!web){
  if(op==='Float')demand(shift&&stamp(shift.start).startsWith(today),'Clock in before opening the till.')
  if(['Expense','Return','Close','Pause'].includes(op))demand(shift&&stamp(shift.start).startsWith(today),'Use the code of a clocked-in employee.')
  if(['Arrive','Payment','Collect','Pay family','Expense','Return','Close','Refund','Dispatch'].includes(op)){
   demand(working&&till.opening,'Clock in and count the opening float first.')
   demand(!till.closed,'The till is closed. Ask the owner to reopen it.')
  }
 }
 const space='That time is unavailable. Choose a different time or day.'
 const findService=(code:string)=>{const x=s.services.find(k=>k.id===code&&k.active);demand(x,'Choose an available service.');return x}
 function checkCare(d:Visit){if(!d.checked){demand(f.checked==='yes','Confirm the care instructions first.');d.checked=true}}
 function signOff(d:Visit){
  checkCare(d)
  demand(f.checked==='yes','Check the completed work first.')
  demand(f.done?.trim()&&f.groomer?.trim(),'Confirm the work done and groomer.')
  Object.assign(d,{done:f.done.trim(),groomer:f.groomer,products:f.products||'',coat:f.coat||'',temper:f.temper||'',reviewed:a.name})
 }
 if(op==='Book'||op==='Request'){
  demand(web||op==='Book','Use the verified online request form.')
  const dogs=c.dogs
  demand(Array.isArray(dogs)&&dogs.length>0&&dogs.length<=5,'Choose one to five dogs.')
  demand(f.client?.trim()&&f.client.length<=100&&/^\+?[0-9 ()-]{9,22}$/.test(f.phone)&&/^\d{10,15}$/.test(tel(f.phone)),'Enter a name and valid phone number.')
  demand(['None','Collect','Deliver','Both'].includes(f.transport)&& (f.transport==='None'||f.address?.trim()),'Enter the transport address and preferred time.')
  const services=dogs.map(d=>findService(d.service))
  if(f.estimate!==undefined)demand(+f.estimate===services.reduce((n,x)=>n+x.price,0),'Prices changed. Review the new estimate.')
  demand(fits(s,f.date,f.time,services.map(x=>x.mins),web,now),space)
  for(const [i,d] of dogs.entries()){
   demand(Object.values(d).every(x=>typeof x==='string'&&x.length<=650)&&d.name?.trim()&&d.name.length<=60&&d.care?.trim(),'Check each dog’s name and care information.')
   demand(['Small','Medium','Large'].includes(d.size)&&typeof d.cut==='string'&&typeof d.breed==='string'&&typeof d.note==='string','Check the dog details.')
   const sv=services[i]
   demand(!sv.size||sv.size==='All'||sv.size===d.size,'Check the dog size and service.')
   const previous=!web&&d.pet?s.visits.filter(x=>x.pet===d.pet&&x.status==='Collected').sort((a,b)=>b.date.localeCompare(a.date))[0]:null
   demand(!d.pet||previous,'Select a known pet.')
   demand(!previous||!s.visits.some(x=>x.pet===d.pet&&(active(x)||x.status==='Booked')&&x.date===f.date&&x.time===f.time),'This dog is already booked.')
   demand(!s.visits.some(x=>tel(x.phone)===tel(f.phone)&&x.name.toLowerCase()===d.name.trim().toLowerCase()&&x.date===f.date&&x.time===f.time&&['Request','Booked','Here','Ready'].includes(x.status)),'Check for a duplicate request.')
   s.visits.push({id:uid(),group:c.key,pet:previous?.pet||uid(),name:d.name.trim(),breed:d.breed||'',size:d.size,cut:d.cut||'',note:d.note||'',care:d.care,service:sv.id,title:sv.name,mins:sv.mins,price:sv.price,
    client:f.client.trim(),phone:f.phone,email:f.email||'',address:f.transport==='None'?'':f.address,transport:f.transport,date:f.date,time:f.time,status:web?'Request':'Booked',created:iso})
  }
 }else if(op==='Clock'){
  const open=s.shifts.find(x=>x.staff===a.id&&!x.end)
  if(!open&&s.requiresOpening)demand(!till.closed,'Today is closed. Ask the owner to reopen the till.')
  demand((f.direction==='out')===!!open,'Check the current clock status.')
  if(open){
   if(s.requiresOpening&&till.opening&&!till.closed&&s.shifts.filter(x=>!x.end).length===1)demand(false,'Cash up before the last person clocks out.')
   if(s.requiresOpening)why()
   demand(!s.signed?.[stamp(open.start).slice(0,7)],'Reopen that month first.')
   open.end=iso;open.reason=reason||'End of shift'
  }
  else s.shifts.push({id:c.key,name:a.name,staff:a.id,start:iso})
 }else if(op==='Correct shift'){
  requireOwner();why()
  const shift=s.shifts.find(x=>x.id===id)
  demand(shift,'Shift missing.')
  const start=Date.parse(f.start+':00+02:00'),end=Date.parse(f.end+':00+02:00')
  demand(start<end&&end<=now&&!s.shifts.some(x=>x.staff===shift.staff&&x!==shift&&Date.parse(x.start)<end&&(!x.end||Date.parse(x.end)>start)),'Check the times and other shifts.')
  demand(!s.signed?.[stamp(shift.start).slice(0,7)]&&!s.signed?.[day(start).slice(0,7)],'Reopen the affected month first.')
  Object.assign(shift,{start:new Date(start).toISOString(),end:new Date(end).toISOString()})
 }else if(op==='Review month'||op==='Reopen month'){
  requireOwner()
  const m=f.month
  demand(/^\d{4}-(0[1-9]|1[012])$/.test(m)&&m<month,'Only finished months can be signed off.')
  s.signed??={}
  if(op==='Review month'){
   demand(!s.signed[m],'Already reviewed.')
   const days=new Set(s.entries.map(e=>stamp(e.at).slice(0,10)).filter(d=>d.startsWith(m)))
   demand(days.size&&[...days].every(d=>report(s,d).closed),'Each trading day must have a cash-up.')
   demand(!s.shifts.some(x=>stamp(x.start).startsWith(m)&&!x.end),'Resolve unfinished shifts first.')
   s.signed[m]={at:iso,by:a.name}
  }else{why();demand(s.signed[m],'Month is open.');delete s.signed[m]}
 }else if(op==='Pause'){
  const minutes=Number(f.minutes)
  demand([0,60,120,-1].includes(minutes),'Choose a pause length.')
  s.paused=minutes!==0
  s.pauseUntil=minutes===-1?new Date(at(plus(today,1))).toISOString():minutes?new Date(now+minutes*60000).toISOString():undefined
 }else if(op==='Option'){
  requireOwner()
  const items=options(s)
  const entry=items.find(x=>x.id===id)
  demand(f.name?.trim()&&f.name.length<65,'Give the option a short name.')
  const item={name:f.name.trim(),price:f.price?cents(f.price):null}
  if(entry)Object.assign(entry,item)
  else items.push({id:uid(),...item})
  s.options=items
 }else if(op==='Settings'){
  requireOwner()
  demand(/^([1-9]|[1-4]\d|50)$/.test(f.limit)&&Number(f.limit)>=s.visits.filter(active).length,'Check the capacity against dogs present.')
  s.limit=Number(f.limit)
  if(f.paused!==undefined){s.paused=f.paused==='yes';delete s.pauseUntil}
  for(const field of ['interval','notice','advance'] as const)if(f[field]){
   const n=Number(f[field])
   demand(Number.isInteger(n)&&n>=(field==='notice'?30:field==='interval'?5:1)&&n<=(field==='advance'?365:field==='interval'?120:1440),'Check booking intervals and notice.')
   s[field]=n
  }
 }else if(op==='Pay family'){
  demand(v&&!till.closed,'Verify the group and open till.')
  const family=familyBalances(s,v)
  demand(family.length>1&&family.includes(v)&&['Cash','Card','EFT'].includes(f.method),'Select the family and tender.')
  demand(f.paid==='yes'&&+f.expected===family.reduce((n,x)=>n+total(s,x).due,0),'Verify the full amount received.')
  for(const item of family)s.entries.push({id:uid(),visit:item.id,kind:'Payment',amount:total(s,item).due,method:f.method,reason:'Family receipt '+c.key,at:iso,by:a.name})
 }else if(op==='Block'){
  requireOwner();why()
  const start=Date.parse(f.from+':00+02:00'),end=Date.parse(f.to+':00+02:00')
  demand(start<end&&end>now,'Check the closure dates.')
  demand(!s.visits.some(x=>(active(x)||x.status==='Booked'||holds(x,now))&&at(x.date,x.time)<end&&at(x.date,x.time)+x.mins*60000>start),'Move affected visits before blocking the time.')
  s.blocks.push({from:new Date(start).toISOString(),to:new Date(end).toISOString()})
 }else if(op==='Unblock'){
  requireOwner()
  const index=s.blocks.findIndex(x=>x.from===f.from&&x.to===f.to)
  demand(index>=0,'Closure no longer exists.')
  s.blocks.splice(index,1)
 }else if(op==='Service'){
  requireOwner()
  const service=s.services.find(x=>x.id===id)
  demand(f.name?.trim()&&Number.isInteger(+f.mins)&&+f.mins>=5&&+f.mins<=480,'Check the name and minutes.')
  demand(['All','Small','Medium','Large'].includes(f.size),'Choose a size.')
  const update={price:cents(f.price),mins:+f.mins,name:f.name.trim(),active:f.active==='yes',size:f.size}
  if(service)Object.assign(service,update)
  else s.services.push({id:uid(),...update})
 }else if(['Payment','Refund','Extra','Discount','Expense','Return','Float','Close','Reopen'].includes(op)){
  if(['Refund','Extra','Discount','Reopen'].includes(op))requireOwner()
  const amount=op==='Reopen'?0:cents(f.amount),method=op==='Return'?'Cash':f.method||''
  demand(!till.closed||op==='Reopen','The till is closed. Ask the owner to reopen it.')
  if(['Payment','Refund','Expense'].includes(op))demand(['Cash','Card','EFT'].includes(method),'Select a payment method.')
  if(['Refund','Extra','Discount','Expense','Reopen'].includes(op))why()
  if(!['Float','Close','Reopen'].includes(op))demand(amount>0,'Enter an amount greater than zero.')
  if(op==='Return'){
   const out=till.items.find(e=>e.kind==='Expense'&&e.method==='Cash'&&e.id===id)
   demand(out,'Select today’s cash withdrawal.')
   const already=till.items.filter(e=>e.kind==='Return'&&e.linked===id).reduce((n,x)=>n+x.amount,0)
   demand(amount<=out.amount-already,'Change exceeds the cash taken.')
  }
  if(op==='Expense'&&s.requiresOpening)demand(f.category&&f.verified==='yes','Choose a category and verify the expense.')
  if(op==='Float')demand(!till.opening,'Opening float already recorded.')
  if(op==='Reopen')demand(till.closed,'Till is open.')
  if(op==='Close'){demand(till.opening,'Record the opening float first.');if(s.requiresOpening)demand(!s.visits.some(active),'Finish handovers before cash-up.');if(amount!==till.expected&&!s.requiresOpening)why()}
  if(!['Expense','Return','Float','Close','Reopen'].includes(op)){
   demand(v&&!v.legacy&&v.status!=='Request','Check the booking and agreed price.')
   const {price,paid,due}=total(s,v)
   demand(op==='Refund'||!['Cancelled','No show','Expired'].includes(v.status),'This visit is closed.')
   if(op==='Refund')demand(amount<=paid,'Refund exceeds payments.')
   if(op==='Payment')demand(amount<=due,'Payment exceeds the outstanding balance.')
   if(op==='Discount')demand(amount<=price,'Discount exceeds the charge.')
  }
  s.entries.push({id:c.key,staff:a.id,category:op==='Expense'?f.category:undefined,receipt:op==='Expense'?f.receipt:undefined,linked:op==='Return'?id:undefined,visit:['Expense','Return','Float','Close','Reopen'].includes(op)?'':id,kind:op as Entry['kind'],amount,method,reason,at:iso,by:a.name})
 }else{
  demand(v,'Visit missing. Refresh the diary.')
  if(op==='Accept'){
   demand(v.status==='Request','This request has expired or changed.')
   const group=s.visits.filter(x=>x.group===v.group&&x.status==='Request')
   demand(fits(s,v.date,v.time,group.map(x=>x.mins),false,now,group.map(x=>x.id)),space)
   for(const item of group)item.status='Booked'
  }else if(op==='Move'){
   demand(['Booked','Request','Expired'].includes(v.status),'This visit cannot be moved.')
   demand(fits(s,f.date,f.time,[v.mins],false,now,[id]),space)
   v.date=f.date;v.time=f.time;v.status='Booked'
  }else if(op==='Cancel'||op==='No show'){
   why();demand(['Booked','Request','Expired'].includes(v.status),'Check the visit status.')
   if(op==='No show')demand(v.status==='Booked'&&at(v.date,v.time)<=now,'The dog is not overdue.')
   v.status=op==='Cancel'?'Cancelled':'No show';v.reason=reason
  }else if(op==='Edit'){
   demand(['Here','Booked','Ready','Request','With driver'].includes(v.status),'This record is closed.')
   if(f.care!==v.care||v.cut!==f.cut||v.note!==f.note){v.checked=false;if(v.status==='Ready'){v.status='Here';v.done=undefined}}
   demand(f.care?.trim()&&f.client?.trim()&&/^\d{10,15}$/.test(tel(f.phone)),'Check the contact and care details.')
   Object.assign(v,{cut:f.cut,care:f.care,note:f.note,client:f.client,phone:f.phone,address:f.address||'',driver:f.driver||''})
  }else if(op==='Link'){
   const prior=s.visits.find(x=>x.id===f.previous&&x.status==='Collected')
   demand(prior&&['Here','Booked','Request'].includes(v.status),'Choose a previous groom.')
   v.pet=prior.pet;v.checked=false
   if(prior.care!==v.care)v.care+=' • Previous record: '+prior.care
  }else if(op==='Quote'){
   requireOwner();why();demand(v.legacy&&v.status!=='Collected','Only unresolved legacy visits need a quote.')
   v.price=cents(f.amount);v.legacy=false
  }else if(op==='Arrive'){
   demand(v.status==='Booked'&&v.date<=today,'Check the date and booking status.')
   demand(s.visits.filter(active).length<s.limit,'At capacity. Check outstanding handovers.')
   checkCare(v);v.status='Here';v.arrival=iso
  }else if(op==='Soon'||op==='Ready'){
   demand(v.status==='Here','Check the current status.')
   if(op==='Ready'){signOff(v);v.status='Ready'}
   v.alerted=iso
  }else if(op==='Dispatch'||op==='Collect'){
   demand(active(v),'This dog is not checked in.')
   if(!v.done)signOff(v)
   if(op==='Dispatch'){
    demand(v.status!=='With driver'&&['Both','Deliver'].includes(v.transport)&&f.driver?.trim(),'Confirm the driver.')
    v.status='With driver';v.driver=f.driver
   }else{
    demand(f.collector?.trim(),'Confirm who received the dog.')
    if(f.settle&&f.settle!=='Exception'){
     const remaining=total(s,v).due
     demand(!v.legacy&&remaining>0&&!till.closed,'Check the amount and till before handover.')
     demand(['Cash','Card','EFT'].includes(f.settle)&&f.paid==='yes','Verify the payment before handover.')
     s.entries.push({id:c.key,visit:id,kind:'Payment',amount:remaining,method:f.settle,reason:'At handover',at:iso,by:a.name})
    }
    if(v.legacy||total(s,v).due!==0){requireOwner();why()}
    v.status='Collected';v.left=iso;v.collector=f.collector
   }
  }else throw Error('Unknown action.')
 }
 s.rev++
 s.events.push({action:op,id:id||f.month||c.key,by:a.name,at:iso,reason})
 return s
}
export function publicView(s:Diary){
 const {contact,rev,notice,interval,advance,wa,hours,paused}=s
 return {pauseUntil:s.pauseUntil,contact,rev,notice,interval,advance,wa,hours,paused,services:s.services.filter(x=>x.active),limit:0,blocks:[],visits:[],shifts:[],events:[],entries:[]}
}
export function staffView(s:Diary,a:Actor,now=Date.now()):Diary{
 if(a.role==='owner')return s
 if(a.role==='public')return publicView(s)
 return {...s,signed:undefined,onDuty:s.shifts.filter(x=>!x.end).length,events:[],shifts:s.shifts.filter(x=>!x.end),
 entries:s.entries.filter(x=>x.visit||stamp(x.at).startsWith(day(now)))}
}
export function changes(old:Diary,next:Diary){
 // Record changed objects with their old values for corrections and reviews.
 return (['visits','entries','shifts','services'] as const).flatMap(table=>{
  const map=new Map<string,unknown>(old[table].map(x=>[x.id,x]))
  return next[table].filter(x=>JSON.stringify(x)!==JSON.stringify(map.get(x.id))).map(x=>({table,before:map.get(x.id),after:x}))
 })
}
