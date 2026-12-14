// Canonical rules for the private rehearsal and the authenticated Edge handler.
// Store integer cents, local appointment dates and UTC audit timestamps.
export type Actor={id:string,name:string,role:'owner'|'staff'|'public'}
export type Service={code?:string,description?:string,includes?:string[],archived?:boolean,included?:string[],id:string,name:string,price:number,mins:number,active:boolean,size:string}
export type Dog={addOns?:string,plan?:string,coatReport?:string,behaviour?:string,callback?:string,extras?:string,name:string,breed:string,size:string,cut:string,note:string,care:string,service:string,pet:string}
export type Visit=Dog & {
 quick?:{key:string,action:string,at:string},
 breakdown?:{name:string,amount:number}[],proposed?:boolean,original?:{date:string,time:string},id:string,group:string,client:string,phone:string,email:string,address:string,transport:string,
 date:string,time:string,mins:number,title:string,price:number,status:'Request'|'Booked'|'Here'|'Ready'|'Collected'|'Cancelled'|'No show'|'Expired'|'With driver',
 created:string,arrival?:string,left?:string,alerted?:string,done?:string,groomer?:string,products?:string,
 exception?:{balance:number,by:string,staff:string,reason:string},readyAt?:string,workItems?:string[],coat?:string,temper?:string,reason?:string,collector?:string,driver?:string,legacy?:boolean,checked?:boolean,reviewed?:string
}
export type Option={id:string,name:string,price:number|null}
export type ExpenseEdit={at:string,by:string,staff:string,changes:string[]}
export type Entry={amendment?:{from:number,to:number},advance?:boolean,edits?:ExpenseEdit[],settled?:boolean,updatedBy?:string,updatedAt?:string,linked?:string,receipt?:string,category?:string,staff?:string,id:string,visit:string,kind:'Payment'|'Refund'|'Extra'|'Discount'|'Expense'|'Return'|'Float'|'Close'|'Reopen',amount:number,method:string,reason:string,by:string,at:string}
export type Shift={id:string,staff:string,name:string,start:string,end?:string,reason?:string}
export type Supply={id:string,item:string,quantity:string,by:string,at:string,bought?:string,completedBy?:string,completedStaff?:string,expense?:string,removed?:string}
export type Diary={launchLocked?:boolean,retired?:string[],supplies?:Supply[],planned?:Record<string,Record<string,number>>,pauseUntil?:string,options?:Option[],signed?:Record<string,{by:string,at:string,staff?:string}>,onDuty?:number,requiresOpening?:boolean,rev:number,services:Service[],visits:Visit[],entries:Entry[],shifts:Shift[],limit:number,notice:number,interval:number,advance:number,paused:boolean,wa:string,
 contact?:{address:string,phone:string,email:string},hours:Record<string,string[]>,blocks:{from:string,to:string,reason?:string,by?:string,staff?:string}[],
 events:{onDuty?:{id:string,name:string}[],visits?:string[],work?:string,staff?:string,details?:string,at:string,by:string,action:string,id:string,reason:string}[]}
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
export const staffRef=(id?:string)=>id?('GP-'+id.replaceAll('-','').slice(0,8).toUpperCase().padStart(3,'0')):''
export const responsible=(x:{by:string,staff?:string})=>[x.by,staffRef(x.staff)].filter(Boolean).join('  ')
export const onSite=(v:Visit)=>['Here','Ready'].includes(v.status)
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
export const pausedNow=(s:Diary,now=Date.now())=>!!s.launchLocked||s.paused&&(!s.pauseUntil||Date.parse(s.pauseUntil)>now)
export function options(s:Diary):Option[]{
 return s.options??['Trim & tidy','Body clip','Trim feet','Trim face','Clean under tail','Clean shave face','Shave tummy','Scissor cut all over','Blade #3','Blade 3/4','Blade #4','Blade #5','Blade #7','Summer cut','Puffy legs','Breed groom','Thin out','Wash & blow dry','Brush','Dip','Special shampoo','Nails','Glands','Clean ears','Discuss cut'].map((name,i)=>({name,id:'opt'+i,price:null}))
}
// Codes are stable across sizes and display-name edits. Prices are in cents.
export const styles=['summer','tidy','trim','breed']
export const styleLabel=['Short coat','Medium length','Keep length','Breed specific']
export const sizes=['Small','Medium','Large']
export function starterMenu():Service[]{
 const rows:Service[]=[]
 function add(code:string,name:string,description:string,prices:number[],minutes:number[],includes:string[]=[]){
  prices.forEach((price,i)=>{
   const size=prices.length===1?'All':sizes[i]
   rows.push({code,id:code+'-'+size.toLowerCase(),name,size,description,price:price*100,mins:minutes[i],active:true,includes})
  })
 }
 const full=['hair','wash','brush','nails','ears']
 add('summer','Summer cut','A short, even clip all over with tidy feet and a hygiene trim.',[350,450,550],[90,120,150],full)
 add('tidy','Neat & tidy','Take some length off the body and shape the face and feet for a softer finish.',[320,410,500],[85,110,140],full)
 add('trim','Light trim','Keep the length. Scissor the ends and tidy the face, feet and under the tail.',[290,370,460],[75,95,120],full)
 add('breed','Breed style','Follow your dog’s breed shape and agree on the finish with the groomer.',[400,510,640],[105,135,165],full)
 add('hair','Haircut only','Cut and shape only. Tell us the length you prefer in the notes.',[210,285,350],[50,70,95])
 add('wash','Wash & blow dry','A bath, blow dry and brush.',[180,230,290],[45,60,75],['brush'])
 add('brush','Brush out','A gentle brush through the coat.',[80,110,140],[15,25,35])
 add('nails','Nail trim','Trim the nails.',[80],[15])
 add('ears','Ear cleaning','Clean the outer ears.',[50],[10])
 add('glands','Gland care','By request, subject to the groomer’s assessment.',[90],[15])
 return rows
}
export const isPackage=(service:Service)=>styles.includes(service.code||'')
export function menuFor(services:Service[],size:string,hidden=false){
 return services.filter(x=>(hidden||x.active)&&(!x.size||x.size==='All'||x.size===size)&&!x.archived)
}
export function serviceSet(services:Service[],ids:string[]){
 demand(ids.length>=1&&ids.length<=12&&new Set(ids).size===ids.length,'Check your service selection.')
 const used=new Set<string>()
 const items=ids.map((id,i)=>{
  const x=services.find(y=>y.active&&!y.archived&&y.id===id)
  demand(x&&(!i||!isPackage(x)),'Choose an available service.')
  for(const key of [x.code||x.id,...x.includes||[]]){
   demand(!used.has(key),'This service is already included.')
   used.add(key)
  }
  return x
 })
 demand(items.length===1||items.every(x=>x.code),'Choose one service.')
 demand(new Set(items.map(x=>x.size).filter(x=>x&&x!=='All')).size<=1,'Check the dog size and service.')
 const mins=items.reduce((n,x)=>n+x.mins,0)
 const price=items.reduce((n,x)=>n+x.price,0)
 return {items,used,mins,price}
}
export function serviceIds(d:Pick<Dog,'service'|'addOns'>){
 return d.service?[d.service,...(d.addOns?d.addOns.split('|'):[])]:[]
}
export function planIds(s:Diary,d:Dog){
 return [...new Set(serviceIds(d).flatMap(id=>{
  const item=s.services.find(x=>x.id===id)
  return item?preset(s,item,d.cut):[]
 }))]
}
function taskNames(sv:Service){
 const tasks:Record<string,string[]>={
  summer:['Summer cut','Body clip','Trim feet','Clean under tail'],
  tidy:['Trim & tidy','Body clip','Trim face','Trim feet','Clean under tail'],
  trim:['Trim & tidy','Trim face','Trim feet','Clean under tail'],
  breed:['Breed groom'],hair:['Discuss cut'],wash:['Wash & blow dry'],brush:['Brush'],nails:['Nails'],ears:['Clean ears'],glands:['Glands']
 }
 return [sv.code!,...sv.includes||[]].filter(k=>k!=='hair'||!isPackage(sv)).flatMap(k=>tasks[k]||[])
}

export function preset(s:Diary,sv:Service,cut=''){
 if(sv.code){
  const names=taskNames(sv)
  return [...new Set([...(sv.included||[]),...options(s).filter(x=>names.includes(x.name)).map(x=>x.id)])]
 }
 const cutItems=/full groom/i.test(sv.name)?cut==='Summer cut'?['Body clip','Trim feet','Clean under tail']:cut==='Trim & tidy'?['Trim face','Trim feet','Clean under tail']:[]:[]
 const extras=options(s).filter(x=>cutItems.includes(x.name)).map(x=>x.id)
 if(sv.included)return [...new Set([...sv.included,...extras])]
 const names=/full groom/i.test(sv.name)?['Wash & blow dry','Brush','Nails']:/wash.*(dry|brush)/i.test(sv.name)?['Wash & blow dry','Brush']:/nail/i.test(sv.name)?['Nails']:[]
 return options(s).filter(x=>names.includes(x.name)||cutItems.includes(x.name)).map(x=>x.id)
}
function validatePlan(s:Diary,value:string|undefined,web=false){
 if(!value||(!web&&value==='-'))return
 const selected=value.split('|')
 demand(!web&&value.length<=650&&new Set(selected).size===selected.length&&selected.filter(x=>x.startsWith('Blade')).length<=1&&selected.every(x=>options(s).some(y=>y.name===x)),'Check the grooming plan.')
}
export function quote(s:Diary,sv:Service,d:Dog){
 demand(!d.extras,'Choose an overall service price. Reopen this booking to review the menu.')
 const {items,mins,price}=serviceSet(s.services,[sv.id,...(d.addOns?d.addOns.split('|'):[])])
 const lines=items.map(x=>({name:x.name,amount:x.price}))
 const all=options(s)
 for(const id of new Set(items.flatMap(x=>preset(s,x,d.cut)))){
  const x=all.find(item=>item.id===id)
  demand(x,'Review the selected services.')
  if(!sv.code||!lines.some(y=>y.name===x.name))lines.push({name:x.name,amount:0})
 }
 return {lines,price,mins}
}
export function report(s:Diary,date:string){
 const items=s.entries.filter(e=>stamp(e.at).startsWith(date)).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at))
 const net=(m:string)=>items.filter(e=>e.method===m).reduce((a,b)=>a+(b.kind==='Payment'?b.amount:b.kind==='Refund'?-b.amount:0),0)
 const expense=items.filter(e=>e.kind==='Expense')
 const cash=net('Cash'),card=net('Card'),eft=net('EFT'),opening=items.find(e=>e.kind==='Float')
 const returned=items.filter(e=>e.kind==='Return').reduce((n,e)=>n+e.amount,0)
 const advances=expense.filter(e=>e.advance&&!e.settled)
 const outstanding=advances.reduce((n,x)=>n+x.amount,0)
 const costs=expense.reduce((a,b)=>a+b.amount,0)-returned-outstanding
 const cashSpent=expense.filter(e=>e.method==='Cash').reduce((a,b)=>a+b.amount,0)
 const digitalSpent=costs-cashSpent+returned+outstanding
 const expected=(opening?.amount||0)+cash-cashSpent+returned
 const last=items.filter(e=>['Close','Reopen'].includes(e.kind)).at(-1)
 return {advances,outstanding,transactions:items.filter(x=>!['Float','Close','Reopen'].includes(x.kind)),items,returned,cashSpent,digitalSpent,cash,card,eft,costs,expected,opening,received:cash+card+eft,closed:last?.kind==='Close'?last:null}
}
export function fits(s:Diary,date:string,time:string,lengths:number[],web:boolean,now:number,skip:string[]=[]) {
 const t=at(date,time),end=t+Math.max(...lengths)*60000
 const hours=s.hours[new Date(date+'T12:00Z').getUTCDay()]
 if(!hours||!Number.isFinite(end)||local(t)!==date+'T'+time||t<at(date,hours[0])||end>at(date,hours[1])||date<day(now)||date>plus(day(now),s.advance))return false
 if(!web&&t<now-900000)return false
 if(web&&(pausedNow(s,now)||t<now+s.notice*60000||(t-at(date,hours[0]))%(s.interval*60000)!==0))return false
 if(s.blocks.some(b=>Date.parse(b.from)<end&&Date.parse(b.to)>t))return false
 const edges:number[][]=[]
 function span(a:number,b:number){if(a<end&&b>t)edges.push([Math.max(t,a),1],[b,-1])}
 for(const l of lengths)span(t,t+l*60000)
 for(const v of s.visits){
  if(skip.includes(v.id))continue
  if(v.original){
   const a=at(v.original.date,v.original.time),b=a+v.mins*60000
   const alt=at(v.date,v.time)
   if(!holds(v,now)){span(a,b);continue}
   if(alt<=b&&alt+v.mins*60000>=a){span(Math.min(a,alt),Math.max(b,alt+v.mins*60000));continue}
   span(a,b)
  }
  if(!onSite(v)&&v.status!=='Booked'&&!holds(v,now))continue
  const start=at(v.date,v.time)
  // Overdue dogs still on site use a rolling 30 minute buffer.
  span(v.arrival?Math.min(start,Date.parse(v.arrival)):start,v.status==='Ready'?now+1800000:Math.max(start+60000*v.mins,onSite(v)?now+1800000:0))
 }
 let n=0
 return edges.sort((a,b)=>a[0]-b[0]||a[1]-b[1]).every(e=>(n+=e[1])<=s.limit)
}
export function slots(s:Diary,d:string,lens:number[],web:boolean,now:number,skip:string[]=[]){
 const hrs=s.hours[new Date(d+'T12:00Z').getUTCDay()]
 const times:string[]=[]
 if(!hrs||!lens.length)return times
 for(let t=at(d,hrs[0]);t<at(d,hrs[1]);t+=(web?Math.max(s.interval,5):15)*60000){
  const clock=local(t).slice(-5)
  if(fits(s,d,clock,lens,web,now,skip)&&(web||t>=now-15*60000))times.push(clock)
 }
 return times
}
export function demand(ok:unknown,msg:string):asserts ok{if(!ok)throw new Error(msg)}
export function cents(x:string){
 demand(/^\d{1,7}([.,]\d{1,2})?$/.test(x),'Enter a valid rand amount with at most two decimal places.')
 return Math.round(Number(x.replace(',','.'))*100)
}
export function instant(action:string){
 return action==='Mark ready'||action==='Hand over'||action==='Undo status'
}
export function apply(before:Diary,a:Actor,c:Command,now=Date.now()){
 const s=structuredClone(before),f=c.fields||{},id=c.id||'',op=c.action
 const owner=a.role==='owner',web=a.role==='public',iso=new Date(now).toISOString(),today=day(now)
 demand(c&&typeof c.action==='string'&&typeof c.key==='string'&&typeof id==='string','Invalid request.')
 demand(!web||op==='Request','Sign in to continue.')
 demand(!web||!id,'Invalid request.')
 demand(!web||(!f.reason&&!f.driver&&!f.override&&!f.overrideReason),'Invalid request.')
 demand(Object.values(f).every(x=>typeof x==='string'&&x.length<=1200),'Please shorten your notes.')
 for(const v of s.visits)if(v.status==='Request'&&!holds(v,now)){
  if(v.original){Object.assign(v,v.original);v.status='Booked';delete v.original;delete v.proposed}
  else v.status='Expired'
 }
 const v=s.visits.find(x=>x.id===id),reason=f.reason?.trim()||''
 const till=report(s,today)
 const requireOwner=()=>demand(owner,'Only the owner can approve this.')
 const why=()=>demand(reason,'Please record a reason.')
 const month=today.slice(0,7)
 const shift=s.shifts.find(x=>!x.end&&x.staff===a.id)
 const working=s.shifts.some(x=>!x.end&&stamp(x.start).startsWith(today))
 if(a.role==='staff')demand(!s.retired?.includes(a.id),'This staff code is inactive.')
 const quick=instant(op)
 const onDuty=s.shifts.filter(x=>!x.end&&stamp(x.start).startsWith(today)&&!s.retired?.includes(x.staff)).map(x=>({id:x.staff,name:x.name}))
 if(quick)demand(!web&&onDuty.length&&till.opening&&!till.closed,'Clock in and open the till first.')
 if(s.requiresOpening&&!web&&!quick){
  if(a.role==='staff'&&till.closed)demand(op==='Clock','The till is closed. Ask the owner to reopen it.')
  if(a.role==='staff'&&!['Clock','Float','Review month','Reopen month'].includes(op))demand(shift&&stamp(shift.start).startsWith(today),'Use the code of a clocked-in employee.')
  if(a.role==='staff'&&!['Clock','Float','Review month','Reopen month'].includes(op))demand(till.opening,'Count the opening float first.')
  if(op==='Float')demand(shift&&stamp(shift.start).startsWith(today),'Clock in before opening the till.')
  if(['Expense','Return','Close','Pause'].includes(op))demand(shift&&stamp(shift.start).startsWith(today),'Use the code of a clocked-in employee.')
  if(['Checkout','Mark ready','Arrive','Payment','Collect','Pay family','Expense','Update expense','Return','Close','Refund','Dispatch'].includes(op)){
   demand(working&&till.opening,'Clock in and count the opening float first.')
   demand(!till.closed,'The till is closed. Ask the owner to reopen it.')
  }
 }
 const space='That time is unavailable. Choose a different time or day.'
 function linkShopping(entry:string,spent:number){
  const added:string[]=[]
  for(const key of Object.keys(f).filter(k=>k.startsWith('supply_'))){
   const item=s.supplies?.find(x=>x.id===key.slice(7))
   demand(spent>0&&item&&!item.removed&&!item.expense&&(!item.bought||stamp(item.bought).startsWith(month)),'Check the shopping items before saving.')
   if(!item.bought)Object.assign(item,{bought:iso,completedBy:a.name,completedStaff:a.id})
   item.expense=entry
   added.push('Linked '+item.quantity+' '+item.item)
  }
  return added
 }
 function checkSpace(lens:number[],skip:string[]=[]){
  if(fits(s,f.date,f.time,lens,web,now,skip))return
  demand(!web&&f.override==='yes'&&f.overrideReason?.trim()&&Number.isFinite(at(f.date,f.time))&&local(at(f.date,f.time))===f.date+'T'+f.time&&f.date>=today&&f.date<=plus(today,365)&&at(f.date,f.time)>now-900000,space)
 }
 const findService=(code:string)=>{const x=s.services.find(k=>k.id===code&&k.active);demand(x,'Choose an available service.');return x}
 function checkCare(d:Visit){if(!d.checked){demand(f.checked==='yes','Confirm the care instructions first.');d.checked=true}}
 function signOff(d:Visit){
  checkCare(d)
  demand(f.checked==='yes','Check the completed work first.')
  demand(f.done?.trim()&&f.groomer?.trim(),'Confirm the work done and groomer.')
  const workItems=[...new Set(Object.entries(f).filter(([k,v])=>k.startsWith('finish_')&&v).map(([,name])=>name))]
  if(f.clipFinish){
   demand(f.finish_blade==='Blade #7'&&['Very short','Shaved','Summer cut'].includes(f.clipFinish),'Check blade finish.')
   if(!workItems.includes(f.clipFinish))workItems.push(f.clipFinish)
  }
  demand(workItems.every(x=>options(s).some(y=>y.name===x)||['Very short','Shaved'].includes(x)),'Check the selected work.')
  Object.assign(d,{readyAt:iso,done:f.done.trim(),groomer:f.groomer,products:f.products||'',workItems,coat:f.coat||d.coatReport||'',temper:f.temper||d.behaviour||'',reviewed:a.name})
 }
 if(op==='Book'||op==='Request'){
  demand(web||op==='Book','Use the verified online request form.')
  const dogs=c.dogs
  demand(Array.isArray(dogs)&&dogs.length>0&&dogs.length<=5,'Choose one to five dogs.')
  demand(f.client?.trim()&&f.client.length<=100&&/^\+?[0-9 ()-]{9,22}$/.test(f.phone)&&/^\d{10,15}$/.test(tel(f.phone)),'Enter a name and valid phone number.')
  demand(['None','Collect','Deliver','Both'].includes(f.transport)&& (f.transport==='None'||f.address?.trim()),'Enter the transport address and preferred time.')
  demand(!f.email||f.email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()),'Check the email address.')
  demand(f.transport==='None'||f.address.length<=320,'Please shorten the transport details.')
  const services=dogs.map(d=>findService(d.service))
  demand(dogs.every(d=>typeof (d.extras??'')==='string'&&(!web||!d.extras)),'Check the selected extras.')
  const prices=dogs.map((d,i)=>quote(s,services[i],d))
  if(f.estimate!==undefined)demand(+f.estimate===prices.reduce((n,x)=>n+x.price,0),'Prices changed. Review the new estimate.')
  checkSpace(prices.map(x=>x.mins))
  for(const [i,d] of dogs.entries()){
   demand(Object.values(d).every(x=>typeof x==='string'&&x.length<=650)&&d.name?.trim()&&d.name.length<=60&&d.care?.trim(),'Check each dog’s name and care information.')
   demand(['Small','Medium','Large'].includes(d.size)&&typeof d.cut==='string'&&typeof d.breed==='string'&&typeof d.note==='string','Check the dog details.')
   demand(!d.callback||d.callback==='yes','Check the call request.')
   demand(!d.behaviour||['Friendly','Nervous','Caution','Unsure'].includes(d.behaviour),'Check the handling details.')
   demand(!d.coatReport||['Clear','Some knots','Matted','Unsure'].includes(d.coatReport),'Check the coat details.')
   validatePlan(s,d.plan,web)
   const sv=services[i]
   demand(!sv.size||sv.size==='All'||sv.size===d.size,'Check the dog size and service.')
   if(sv.code){
    demand(d.breed?.trim()&&d.coatReport&&d.behaviour&&f.estimate!==undefined,'Complete the dog and service details.')
    const selected=serviceSet(s.services,serviceIds(d))
    demand(selected.items.every(x=>x.size==='All'||x.size===d.size),'Check the dog size and service.')
    demand(d.cut===(isPackage(sv)?sv.name:selected.used.has('hair')?'Discuss with groomer':'No cut'),'Review the selected cut.')
   }
   const previous=!web&&d.pet?s.visits.filter(x=>x.pet===d.pet&&x.status==='Collected').sort((a,b)=>b.date.localeCompare(a.date))[0]:null
   demand(!d.pet||previous,'Select a known pet.')
   demand(!previous||!s.visits.some(x=>x.pet===d.pet&&(active(x)||x.status==='Booked')&&x.date===f.date&&x.time===f.time),'This dog is already booked.')
   demand(!s.visits.some(x=>tel(x.phone)===tel(f.phone)&&x.name.toLowerCase()===d.name.trim().toLowerCase()&&x.date===f.date&&x.time===f.time&&['Request','Booked','Here','Ready'].includes(x.status)),'Check for a duplicate request.')
   s.visits.push({id:uid(),group:c.key,pet:previous?.pet||uid(),name:d.name.trim(),breed:d.breed||'',plan:d.plan,size:d.size,cut:d.cut||'',note:d.note||'',care:d.care,coatReport:d.coatReport,behaviour:d.behaviour,callback:d.callback,service:sv.id,addOns:d.addOns,title:sv.name,mins:prices[i].mins,price:prices[i].price,breakdown:prices[i].lines,extras:d.extras,
    client:f.client.trim(),phone:f.phone,email:f.email?.trim()||'',address:f.transport==='None'?'':f.address,transport:f.transport,date:f.date,time:f.time,status:web?'Request':'Booked',created:iso})
  }
 }else if(op==='Remove employee'){
  requireOwner()
  demand(id&&!s.retired?.includes(id),'Select an active employee.')
  demand(!s.shifts.some(x=>x.staff===id&&!x.end),'Close or correct the open shift before removing this employee.')
  s.retired??=[]
  s.retired.push(id)
 }else if(op==='Remove supply'||op==='Add supply'||op==='Edit supply'||op==='Bought'||op==='Restore supply'){
  s.supplies??=[]
  const row=s.supplies.find(x=>x.id===id&&!x.removed)
  if(op==='Add supply'||op==='Edit supply'){
   const item=f.item?.trim(),quantity=f.quantity?.trim()
   demand(item&&item.length<=100&&quantity&&quantity.length<=32,'Enter the item and quantity.')
   demand(!s.supplies.some(x=>!x.removed&&!x.bought&&x.id!==id&&x.item.toLowerCase()===item.toLowerCase()),'Already listed. Edit the existing quantity.')
   if(op==='Add supply')s.supplies.push({id:c.key,item,quantity,by:a.name,at:iso})
   else{demand(row&&!row.bought,'This item has changed.');Object.assign(row,{item,quantity,by:a.name,at:iso})}
  }else{
   demand(row&&!!row.bought===(op==='Restore supply'),'This item has changed.')
   if(op==='Remove supply')row.removed=iso
   else if(op==='Bought'){row.bought=iso;row.completedBy=a.name;row.completedStaff=a.id}
   else{demand(!row.expense&&!s.signed?.[stamp(row.bought!).slice(0,7)],'This purchase is linked to an expense or a signed month.');delete row.completedStaff;demand(!s.supplies.some(x=>!x.removed&&!x.bought&&x.item.toLowerCase()===row.item.toLowerCase()),'Already on the list.');delete row.bought;delete row.completedBy}
  }
 }else if(op==='Clock'){
  demand(['in','out'].includes(f.direction),'Choose clock in or clock out.')
  const open=s.shifts.find(x=>x.staff===a.id&&!x.end)
  if(!open&&s.requiresOpening)demand(!till.closed,'Today is closed. Ask the owner to reopen the till.')
  demand((f.direction==='out')===!!open,'Check the current clock status.')
  if(open){
   demand(stamp(open.start).startsWith(today),'Ask the owner to correct the earlier shift before clocking in today.')
   if(s.requiresOpening&&till.opening&&!till.closed&&s.shifts.filter(x=>!x.end&&stamp(x.start).startsWith(today)).length===1&&reason==='End of shift')demand(false,'Cash up before the last person clocks out.')
   if(s.requiresOpening)why()
   demand(!s.signed?.[stamp(open.start).slice(0,7)],'Reopen that month first.')
   open.end=iso;open.reason=reason||'End of shift'
  }
  else s.shifts.push({id:c.key,name:a.name,staff:a.id,start:iso})
 }else if(op==='Add missed shift'){
  requireOwner();why()
  const person=s.shifts.find(x=>x.staff===id)
  const start=Date.parse(f.start+':00+02:00'),end=Date.parse(f.end+':00+02:00')
  demand(person&&start<end&&end<=now&&local(start)===f.start&&local(end)===f.end&&day(start)===day(end)&&day(start).slice(0,7)===f.month,'Check the employee, reporting month and times.')
  demand(!s.signed?.[f.month],'Reopen the affected month first.')
  demand(!s.shifts.some(x=>x.staff===id&&Date.parse(x.start)<end&&(!x.end||Date.parse(x.end)>start)),'Check for overlapping shifts.')
  s.shifts.push({id:c.key,staff:id,name:person.name,start:new Date(start).toISOString(),end:new Date(end).toISOString(),reason:'Added by '+a.name+' · '+reason})
 }else if(op==='Correct shift'){
  requireOwner();why()
  const shift=s.shifts.find(x=>x.id===id)
  demand(shift,'Shift missing.')
  const start=Date.parse(f.start+':00+02:00'),end=Date.parse(f.end+':00+02:00')
  demand(start<end&&end<=now&&day(start)===day(end)&&local(start)===f.start&&local(end)===f.end&&!s.shifts.some(x=>x.staff===shift.staff&&x!==shift&&Date.parse(x.start)<end&&(!x.end||Date.parse(x.end)>start)),'Check the times and other shifts.')
  demand(!s.signed?.[stamp(shift.start).slice(0,7)]&&!s.signed?.[day(start).slice(0,7)],'Reopen the affected month first.')
  Object.assign(shift,{start:new Date(start).toISOString(),end:new Date(end).toISOString(),reason:shift.reason||'Corrected finish time'})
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
   s.signed[m]={at:iso,by:a.name,staff:a.id}
  }else{why();demand(s.signed[m],'Month is open.');delete s.signed[m]}
 }else if(op==='Pause'){
  demand(!s.launchLocked,'Online requests are paused for setup.')
  demand(f.state==='pause'||f.state==='resume','Choose pause or resume.')
  s.paused=f.state==='pause'
  delete s.pauseUntil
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
  demand(/^([1-9]|[1-4]\d|50)$/.test(f.limit)&&Number(f.limit)>=s.visits.filter(onSite).length,'Check the capacity against dogs present.')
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
  for(const item of family)s.entries.push({id:uid(),visit:item.id,kind:'Payment',amount:total(s,item).due,method:f.method,staff:a.id,reason:'Family receipt '+c.key,at:iso,by:a.name})
 }else if(op==='Block'){
  requireOwner();why()
  const start=Date.parse(f.from+':00+02:00'),end=Date.parse(f.to+':00+02:00')
  demand(start<end&&end>now&&day(start)>=today&&local(start)===f.from&&local(end)===f.to,'Check the closure dates.')
  demand(!s.blocks.some(x=>Date.parse(x.from)<end&&Date.parse(x.to)>start),'These dates overlap an existing closure.')
  demand(!s.visits.some(x=>(active(x)||x.status==='Booked'||holds(x,now))&&at(x.date,x.time)<end&&at(x.date,x.time)+x.mins*60000>start||x.original&&at(x.original.date,x.original.time)<end&&at(x.original.date,x.original.time)+x.mins*60000>start),'Move affected visits before blocking the time.')
  s.blocks.push({reason,by:a.name,staff:a.id,from:new Date(start).toISOString(),to:new Date(end).toISOString()})
 }else if(op==='Unblock'){
  requireOwner()
  const index=s.blocks.findIndex(x=>x.from===f.from&&x.to===f.to)
  demand(index>=0,'Closure no longer exists.')
  demand(Date.parse(f.to)>now,'Past closures are kept in the report.')
  if(Date.parse(f.from)<now)s.blocks[index].to=iso
  else s.blocks.splice(index,1)
 }else if(op==='Service'){
  requireOwner()
  const service=s.services.find(x=>x.id===id)
  demand(f.name?.trim()&&Number.isInteger(+f.mins)&&+f.mins>=5&&+f.mins<=480,'Check the name and minutes.')
  demand(['All','Small','Medium','Large'].includes(f.size),'Choose a size.')
  demand(!id||service&&!service.archived,'Reopen the price list.')
  demand(f.name.trim().length<=65&&(f.description||'').length<=220,'Shorten the service name or description.')
  demand(!s.services.some(x=>x.id!==id&&!x.archived&&x.name.toLowerCase()===f.name.trim().toLowerCase()&&
    (x.size===f.size||x.size==='All'||f.size==='All')),'That service name is already used for this size.')
  if(service?.code){
   demand(f.size===service.size,'Keep the original service size.')
   if(isPackage(service)){
    const includes=(f.includes||'').split(',').filter(Boolean)
    demand(includes.includes('hair')&&new Set(includes).size===includes.length&&includes.every(k=>['hair','wash','brush','nails','ears','glands'].includes(k))&&(!includes.includes('wash')||includes.includes('brush')),'A groom needs a haircut. Washing includes brushing.')
    service.includes=includes
   }
  }
  const included=service?.code||f.included===undefined?service?.included:f.included.split(',').filter(Boolean)
  demand(!included||included.every(id=>options(s).some(x=>x.id===id)),'Invalid package contents.')
  if(service?.code||!service)demand(cents(f.price)>0,'Enter a price above zero, or hide this service.')
  const update={description:f.description?.trim()||'',included,price:cents(f.price),mins:+f.mins,name:f.name.trim(),active:f.active==='yes',size:f.size}
  if(service)Object.assign(service,update)
  else {
   const code=uid()
   s.services.push({id:code,code,...update})
  }
 }else if(quick){
  demand(v,'Visit missing. Refresh the diary.')
  if(op==='Undo status'){
   const last=v.quick
   demand(last&&last.key===f.key&&now>=Date.parse(last.at)&&now-Date.parse(last.at)<=15000&&stamp(last.at).startsWith(today),'This action can no longer be undone.')
   if(last.action==='Hand over'){
    demand(v.status==='Collected'&&s.visits.filter(onSite).length<s.limit,'Check the current status and available space.')
    v.status='Ready';delete v.left
   }else{
    demand(v.status==='Ready'&&!v.done,'Check the current status.')
    v.status='Here';delete v.readyAt
   }
   delete v.quick
  }else{
   if(op==='Mark ready'){
    demand(v.status==='Here','This dog is no longer in care.')
    demand(v.checked,'Review the changed care instructions first.')
    v.status='Ready';v.readyAt=iso
    if(f.contact==='called'||f.contact==='draft')v.alerted=iso
   }else{
    demand(v.status==='Ready'&&!['Both','Deliver'].includes(v.transport),'Check the handover or delivery status.')
    demand(!v.legacy&&total(s,v).due===0,'Resolve the balance before handover.')
    v.status='Collected';v.left=iso
   }
   v.quick={key:c.key,action:op,at:iso}
  }
 }else if(op==='Checkout'){
  demand(v&&!v.legacy&&['Ready','With driver'].includes(v.status)&&!till.closed,'Review this visit and the till before taking payment.')
  const {price,paid,due}=total(s,v)
  demand(due>0&&f.expected===String(price)&&f.prepaid===String(paid),'Balance changed. Check the visit before taking payment.')
  const revised=cents(f.total),amount=cents(f.amount)
  demand(revised>=paid,'The new price is less than the amount already paid. Ask the owner about a refund.')
  if(revised!==price){
   why()
   demand(reason.length<=160,'Please shorten the reason.')
   s.entries.push({id:uid(),visit:id,kind:revised<price?'Discount':'Extra',amount:Math.abs(revised-price),method:'',reason,amendment:{from:price,to:revised},by:a.name,staff:a.id,at:iso})
  }
  demand(amount<=revised-paid&&(amount>0||revised===paid),'Check the payment against the balance.')
  if(amount){
   demand(['Cash','Card','EFT'].includes(f.method),'Select the payment method.')
   s.entries.push({id:c.key,visit:id,kind:'Payment',amount,method:f.method,reason:'',by:a.name,staff:a.id,at:iso})
  }
 }else if(op==='Update expense'){
  const original=till.items.find(x=>x.kind==='Expense'&&x.id===id)
  demand(original&&!till.closed,'Select an expense from the open till.')
  why();demand(f.category?.trim(),'Select a reason.')
  const left=original.amount-till.items.filter(x=>x.linked===id).reduce((n,x)=>n+x.amount,0)
  const actual=cents(f.actual)
  demand(actual<=left&&(!original.settled&&original.method==='Cash'||actual===left),'Check the amount. Record any additional spending separately.')
  if(left>actual)s.entries.push({id:c.key,staff:a.id,linked:id,visit:'',kind:'Return',amount:left-actual,method:'Cash',reason:'Change returned',at:iso,by:a.name})
  demand(actual>0||!s.supplies?.some(x=>x.expense===id),'Check linked purchases before returning the full amount.')
  const edits=linkShopping(id,actual)
  if(original.advance&&!original.settled)edits.push('Cash advance settled at '+money(actual))
  if(left!==actual)edits.push('Spend '+money(left)+' → '+money(actual)+' ('+money(left-actual)+' returned)')
  if(original.category!==f.category)edits.push('Category '+original.category+' → '+f.category)
  if(original.reason!==reason)edits.push('Details '+original.reason+' → '+reason)
  if(f.receipt)edits.push(original.receipt?'Receipt replaced':'Receipt added')
  original.edits??=[]
  original.edits.push({at:iso,by:a.name,staff:a.id,changes:edits.length?edits:['Amount confirmed '+money(actual)]})
  Object.assign(original,{settled:true,reason,category:f.category,updatedBy:a.name,updatedAt:iso})
  if(f.receipt)original.receipt=f.receipt
 }else if(['Payment','Refund','Extra','Discount','Expense','Return','Float','Close','Reopen'].includes(op)){
  if(['Refund','Extra','Discount','Reopen'].includes(op))requireOwner()
  const amount=op==='Reopen'?0:cents(f.amount),method=op==='Return'?'Cash':f.method||''
  demand(!till.closed||op==='Reopen','The till is closed. Ask the owner to reopen it.')
  if(['Payment','Refund','Expense'].includes(op))demand(['Cash','Card','EFT'].includes(method),'Select a payment method.')
  if(['Refund','Extra','Discount','Expense','Reopen'].includes(op))why()
  if(!['Float','Close','Reopen'].includes(op))demand(amount>0,'Enter an amount greater than zero.')
  if(op==='Payment')demand(!reason.startsWith('Family receipt '),'Invalid reference.')
  if(op==='Return'){
   const out=till.items.find(e=>e.kind==='Expense'&&e.method==='Cash'&&e.id===id)
   demand(out,'Select an outstanding cash withdrawal.')
   demand(!out.advance,'Use Settle advance to record the actual purchase.')
   const already=till.items.filter(e=>e.kind==='Return'&&e.linked===id).reduce((n,x)=>n+x.amount,0)
   demand(amount<=out.amount-already,'Change exceeds the cash taken.')
   demand(amount<out.amount-already||!s.supplies?.some(x=>x.expense===id),'Check linked purchases before returning the full amount.')
   demand(!out.settled,'Change has already been returned.')
   out.settled=true
   out.edits??=[]
   out.edits.push({at:iso,by:a.name,staff:a.id,changes:['Returned '+money(amount)+' to the till, spent '+money(out.amount-already-amount)]})
   out.updatedBy=a.name;out.updatedAt=iso
  }
  if(op==='Expense'){
   if(f.advance==='yes')demand(method==='Cash'&&!f.receipt&&!Object.keys(f).some(x=>x.startsWith('supply_')),'Link items and add the receipt when you return.')
   else linkShopping(c.key,amount)
  }
  if(op==='Expense'&&s.requiresOpening)demand(f.category?.trim(),'Choose a reason for the expense.')
  if(op==='Float')demand(!till.opening,'Opening float already recorded.')
  if(op==='Reopen')demand(till.closed,'Till is open.')
  if(op==='Close'){demand(!till.advances.length,'Settle each cash advance in Expenses before cash-up.');demand(till.opening,'Record the opening float first.');if(s.requiresOpening)demand(!s.visits.some(active),'Finish handovers before cash-up.');if(amount!==till.expected&&!s.requiresOpening)why()}
  if(!['Expense','Return','Float','Close','Reopen'].includes(op)){
   demand(v&&!v.legacy&&v.status!=='Request','Check the booking and agreed price.')
   const {price,paid,due}=total(s,v)
   demand(op==='Refund'||!['Cancelled','No show','Expired'].includes(v.status),'This visit is closed.')
   if(op==='Refund')demand(amount<=paid,'Refund exceeds payments.')
   if(op==='Payment')demand(amount<=due,'Payment exceeds the outstanding balance.')
   if(op==='Discount')demand(amount<=price,'Discount exceeds the charge.')
  }
  s.entries.push({id:c.key,staff:a.id,advance:op==='Expense'&&f.advance==='yes'||undefined,category:op==='Expense'?f.category:undefined,receipt:op==='Expense'?f.receipt:undefined,linked:op==='Return'?id:undefined,visit:['Expense','Return','Float','Close','Reopen'].includes(op)?'':id,kind:op as Entry['kind'],amount,method,reason,at:iso,by:a.name})
 }else{
  demand(v,'Visit missing. Refresh the diary.')
  if(op==='Groom notes'){
   demand(v.status==='Here'||v.status==='Ready','Check the visit status.')
   const original=v.readyAt
   signOff(v)
   if(original)v.readyAt=original
   v.status='Ready';delete v.quick
  }else if(op==='Accept'){
   demand(v.status==='Request','This request has expired or changed.')
   const group=s.visits.filter(x=>x.group===v.group&&x.status==='Request')
   demand(fits(s,v.date,v.time,group.map(x=>x.mins),false,now,group.map(x=>x.id))||f.override==='yes'&&f.overrideReason?.trim()&&at(v.date,v.time)>now-900000,space)
   for(const item of group){item.status='Booked';delete item.proposed;delete item.original}
  }else if(op==='Withdraw proposal'){
   demand(v.proposed&&v.original,'No confirmed visit to restore.')
   Object.assign(v,v.original);v.status='Booked';delete v.original;delete v.proposed
  }else if(op==='Move'){
   demand(['Booked','Request','Expired'].includes(v.status),'This visit cannot be moved.')
   const moving=v.status==='Request'?s.visits.filter(x=>x.group===v.group&&x.status==='Request'):[v]
   demand(f.date!==v.date||f.time!==v.time,'Choose a different time.')
   demand(at(f.date,f.time)>now,'Choose a future time.')
   checkSpace(moving.map(x=>x.mins),moving.map(x=>x.id))
   for(const item of moving){
    if(item.status==='Booked'){item.original={date:item.date,time:item.time};item.group=c.key}
    if(item.status==='Expired')item.group=c.key
    Object.assign(item,{date:f.date,time:f.time,status:'Request',created:iso,proposed:true})
   }
  }else if(op==='Cancel'||op==='No show'){
   why();demand(['Booked','Request','Expired'].includes(v.status),'Check the visit status.')
   if(op==='No show')demand(v.status==='Booked'&&at(v.date,v.time)<=now,'The dog is not overdue.')
   v.status=op==='Cancel'?'Cancelled':'No show';v.reason=reason
  }else if(op==='Edit'){
   demand(['Here','Booked','Ready','Request','With driver'].includes(v.status),'This record is closed.')
   demand(!f.coatReport||['Clear','Some knots','Matted','Unsure'].includes(f.coatReport),'Check the coat details.')
   demand(!f.callback||f.callback==='yes','Check the call request.')
   validatePlan(s,f.plan)
   if(f.care!==v.care||(f.plan!==undefined&&f.plan!==v.plan)||v.cut!==f.cut||v.note!==f.note||(f.behaviour??v.behaviour)!==v.behaviour||(f.coatReport??v.coatReport)!==v.coatReport){v.checked=false;if(v.status==='Ready'){v.status='Here';delete v.quick;delete v.workItems;delete v.products;delete v.groomer;v.done=undefined;v.readyAt=undefined;v.temper=undefined;v.coat=undefined}}
   demand(!f.behaviour||['Friendly','Nervous','Caution','Unsure'].includes(f.behaviour),'Check the handling details.')
   demand(f.care?.trim()&&f.client?.trim()&&/^\d{10,15}$/.test(tel(f.phone)),'Check the contact and care details.')
   demand(v.transport==='None'||f.address?.trim()&&f.address.length<=320,'Confirm the transport address.')
   Object.assign(v,{plan:f.plan??v.plan,behaviour:f.behaviour??v.behaviour,coatReport:f.coatReport??v.coatReport,callback:f.callback??v.callback,cut:f.cut,care:f.care,note:f.note,client:f.client,phone:f.phone,address:v.transport==='None'?'':f.address||'',driver:v.transport==='None'?'':f.driver||''})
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
   demand(s.visits.filter(onSite).length<s.limit,'At capacity. Check outstanding handovers.')
   checkCare(v);v.status='Here';v.arrival=iso
  }else if(op==='Soon'||op==='Ready'){
   demand(v.status==='Here','Check the current status.')
   if(op==='Ready'){signOff(v);v.status='Ready';delete v.quick}
   if(op==='Soon'||f.contact==='called'||f.contact==='draft')v.alerted=iso
  }else if(op==='Dispatch'||op==='Collect'){
   demand(active(v),'This dog is not checked in.')
   if(!v.done&&v.status==='Here')signOff(v)
   if(op==='Dispatch'){
    demand(v.status!=='With driver'&&['Both','Deliver'].includes(v.transport)&&f.driver?.trim(),'Confirm the driver.')
    v.status='With driver';v.driver=f.driver;delete v.quick
   }else{
    demand(f.collector?.trim(),'Confirm who received the dog.')
    if(f.settle&&f.settle!=='Exception'){
     const remaining=total(s,v).due
     demand(!v.legacy&&remaining>0&&!till.closed,'Check the amount and till before handover.')
     demand(['Cash','Card','EFT'].includes(f.settle)&&f.paid==='yes','Verify the payment before handover.')
     s.entries.push({id:c.key,visit:id,kind:'Payment',amount:remaining,method:f.settle,staff:a.id,reason:'At handover',at:iso,by:a.name})
    }
    if(v.legacy||total(s,v).due!==0){
     requireOwner();why()
     v.exception={balance:total(s,v).due,by:a.name,staff:a.id,reason}
    }
    v.status='Collected';v.left=iso;v.collector=f.collector;delete v.quick
   }
  }else throw Error('Unknown action.')
 }
 s.rev++
 const affected=v?[v]:s.visits.filter(x=>x.group===c.key)
 const detail=affected.map(x=>x.name+' · '+x.date+' '+x.time).join(', ')
 const prior=before.visits.find(x=>x.id===id)
 const oldExpense=op==='Update expense'?before.entries.find(x=>x.id===id):null
 const beforeEdit=op==='Move'&&prior?'Previously '+prior.date+' '+prior.time:oldExpense?'Originally '+oldExpense.category+' · '+oldExpense.reason:op==='Edit'&&prior&&v?'Updated '+(['client','phone','address','cut','note','care','driver','callback','behaviour','coatReport','plan'] as const).filter(k=>prior[k]!==v[k]).join(', '):''
 const corrected=op==='Correct shift'?before.shifts.find(x=>x.id===id):undefined
 const oldTime=corrected?'Was '+stamp(corrected.start).replace('T',' ')+' to '+(corrected.end?stamp(corrected.end).replace('T',' '):'open')+', now '+f.start.replace('T',' ')+' to '+f.end.replace('T',' '):''
 const details=[detail,op==='Checkout'&&f.expected!==String(cents(f.total))&&money(Number(f.expected))+' → '+money(cents(f.total)),op==='Remove employee'&&f.name,beforeEdit,oldTime,op==='Add missed shift'&&f.start+' – '+f.end,f.state,f.quantity,f.item,f.hours,op==='Collect'&&f.settle,op==='Collect'&&f.collector,f.method,f.amount&&'R'+f.amount,f.direction,f.category,f.overrideReason&&'Override · '+f.overrideReason,f.minutes&&f.minutes+' min',f.actual&&'Spent R'+f.actual].filter(Boolean).join(' · ')
 const record=op==='Accept'||op==='Move'?s.visits.filter(x=>x.group===v?.group):affected
 const work=v&&['Ready','Collect','Dispatch','Groom notes'].includes(op)?[v.groomer,v.done,...(v.workItems||[])].filter(Boolean).join(' / '):
 v&&op==='Edit'&&prior?[prior.cut,prior.note,prior.plan?.replaceAll('|',', ')].join(' ')+' → '+[v.cut,v.note,v.plan?.replaceAll('|',', ')].join(' '):undefined
 s.events.push({onDuty:quick?onDuty:undefined,visits:record.map(x=>x.id),work,action:op,id:id||f.month||c.key,by:a.name,staff:a.id,at:iso,reason,details})
 return s
}
export function publicView(s:Diary){
 const {notice,interval,advance,wa,hours,paused,pauseUntil}=s
 // Public responses are allow-listed. Private metadata added later stays private.
 const contact=s.contact?{address:s.contact.address,email:s.contact.email,phone:s.contact.phone}:undefined
 const services=s.services.filter(x=>x.active).map(({id,name,price,mins,size,active,included,code,description,includes})=>({id,name,code,description,includes,price:s.launchLocked?0:price,mins,size,active,included}))
 const visible=options(s).filter(x=>services.some(y=>['','Summer cut','Trim & tidy'].some(c=>preset(s,y,c).includes(x.id))))
 return {launchLocked:s.launchLocked,options:visible.map(({name,id})=>({id,name,price:null})),pauseUntil,contact,rev:0,notice,interval,advance,wa,hours,paused:!!s.launchLocked||paused,services,limit:0,blocks:[],visits:[],shifts:[],events:[],entries:[]}
}
export function staffView(s:Diary,a:Actor,now=Date.now()):Diary{
 if(a.role==='owner')return s
 if(a.role==='public')return publicView(s)
 // On the shared screen, only send the shift and drawer status until the day opens.
 if(s.requiresOpening){
  const drawer=report(s,day(now))
  if(!drawer.opening||drawer.closed||!s.shifts.some(x=>!x.end&&stamp(x.start).startsWith(day(now)))){
   return {...publicView(s),rev:s.rev,requiresOpening:true,shifts:s.shifts.filter(x=>!x.end||stamp(x.start).startsWith(day(now))).map(x=>({...x,reason:undefined})),entries:drawer.items.filter(e=>['Float','Close','Reopen'].includes(e.kind)).map(e=>({...e,amount:0,reason:'',by:'',staff:undefined}))}
  }
 }
 return {...s,retired:undefined,planned:undefined,signed:undefined,
 blocks:s.blocks.map(({from,to})=>({from,to})),
 supplies:s.supplies?.filter(x=>!x.removed&&(!x.bought||stamp(x.bought).startsWith(day(now).slice(0,7)))),
 onDuty:s.shifts.filter(x=>!x.end&&stamp(x.start).startsWith(day(now))).length,events:[],shifts:s.shifts.filter(x=>!x.end||stamp(x.start).startsWith(day(now))).map(x=>({...x,reason:undefined})),
 entries:s.entries.filter(x=>x.visit||stamp(x.at).startsWith(day(now)))}
}
export function changes(old:Diary,next:Diary){
 // Record changed objects with their old values for corrections and reviews.
 return (['visits','entries','shifts','services','supplies'] as const).flatMap(table=>{
  const map=new Map<string,unknown>((old[table]||[]).map(x=>[x.id,x]))
  return (next[table]||[]).filter(x=>JSON.stringify(x)!==JSON.stringify(map.get(x.id))).map(x=>({table,before:map.get(x.id),after:x}))
 })
}

export function closures(s:Diary,month:string){
 const start=at(month+'-01'),finish=at(plus(month+'-01',32).slice(0,7)+'-01')
 return s.blocks.filter(x=>Date.parse(x.from)<finish&&Date.parse(x.to)>start).sort((a,b)=>Date.parse(a.from)-Date.parse(b.from))
}
export const refOf=(e:Entry)=>((e.kind==='Payment'&&e.reason.startsWith('Family receipt '))?e.reason.slice(15):e.id).replaceAll('-','').toUpperCase()
export function serviceTitle(v:Visit){
 return v.addOns&&v.breakdown?[v.title,...v.breakdown.slice(1,1+v.addOns.split('|').length).map(x=>x.name)].join(' + '):v.title
}
export function receipts(s:Diary,date:string,query='',time='',method=''){
 const grouped=new Map<string,Entry[]>()
 const visits=new Map(s.visits.map(v=>[v.id,v]))
 for(const e of report(s,date).items){
  if(!['Payment','Refund'].includes(e.kind)||time&&stamp(e.at).slice(-5)!==time||method&&e.method!==method)continue
  const key=[refOf(e),e.kind,e.method,e.at,e.staff].join('|')
  if(!grouped.has(key))grouped.set(key,[])
  grouped.get(key)!.push(e)
 }
 return [...grouped.values()].filter(lines=>{
  const haystack=lines.map(e=>{
   const v=visits.get(e.visit)
   return [refOf(e),e.kind,e.method,e.by,money(e.amount),v?.title,v?.cut,v?.name,v?.client,v?.phone,...(v?.breakdown||[]).map(b=>b.name)].join(' ')
  }).join(' ').toLowerCase()
  return query.toLowerCase().trim().split(/\s+/).every(q=>haystack.includes(q))
 })
}
export function monthly(s:Diary,month:string){
 const entries=s.entries.filter(x=>stamp(x.at).startsWith(month))
 const visits=s.visits.filter(x=>(x.readyAt||x.left)&&stamp((x.readyAt||x.left)!).startsWith(month)&&['Ready','With driver','Collected'].includes(x.status))
 const completed=s.visits.filter(x=>x.status==='Collected'&&x.left&&stamp(x.left).startsWith(month))
 const deliver=completed.filter(x=>['Both','Deliver'].includes(x.transport)).length
 const exceptions=completed.filter(x=>x.exception)
 const dates=[...new Set([...exceptions.map(x=>stamp(x.left!).slice(0,10)),...entries.map(x=>stamp(x.at).slice(0,10)),...visits.map(x=>stamp((x.readyAt||x.left)!).slice(0,10))])].sort()
 const days=dates.map(date=>{
  const drawer=report(s,date)
  return {...drawer,date,exceptions:exceptions.filter(v=>stamp(v.left!).startsWith(date)),dogs:visits.filter(x=>stamp((x.readyAt||x.left)!).startsWith(date)).length,difference:drawer.closed?drawer.closed.amount-drawer.expected:null}
 })
 const received=days.reduce((n,x)=>n+x.received,0),spent=days.reduce((n,x)=>n+x.costs,0)
 const refunds=entries.filter(x=>x.kind==='Refund').reduce((n,e)=>n+e.amount,0)
 const expenses=entries.filter(x=>x.kind==='Expense'&&(!x.advance||x.settled))
 const shifts=s.shifts.filter(x=>stamp(x.start).startsWith(month)).sort((a,b)=>a.start.localeCompare(b.start))
 const team=[...new Set(shifts.map(x=>x.staff))].map(id=>{
  const rows=shifts.filter(x=>x.staff===id)
  const minutes=Math.round(rows.reduce((n,x)=>n+(x.end?Date.parse(x.end)-Date.parse(x.start):0),0)/60000)
  return {id,name:rows.at(-1)!.name,minutes,rows,open:rows.filter(x=>!x.end),days:new Set(rows.map(x=>stamp(x.start).slice(0,10))).size}
 }).sort((a,b)=>a.name.localeCompare(b.name))
 const tasks=new Map<string,number>()
 for(const v of visits)for(const x of new Set(v.workItems||[]))tasks.set(x,(tasks.get(x)||0)+1)
 const purchases=(s.supplies||[]).filter(x=>x.bought&&stamp(x.bought).startsWith(month)).sort((a,b)=>a.bought!.localeCompare(b.bought!))
 const amendments=entries.filter(e=>e.amendment)
 const unlinked=purchases.filter(x=>!x.expense)
 const missing=expenses.filter(x=>!x.receipt&&x.amount>entries.filter(r=>r.kind==='Return'&&r.linked===x.id).reduce((n,r)=>n+r.amount,0))
 return {amendments,unlinked,missing,purchases,closures:closures(s,month),days,visits,exceptions,pickups:completed.length-deliver,deliver,received,spent,refunds,expenses,team,tasks:[...tasks.entries()].sort((a,b)=>b[1]-a[1])}
}
