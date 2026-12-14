// Exercise the actual Edge handler with synthetic Auth, Siteverify and storage.
// These tests deliberately do not use a Supabase project or production secrets.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {stripTypeScriptTypes} from 'node:module'
import {plus,day,uid} from '../supabase/functions/_shared/diary.ts'
const edge=new URL('../supabase/functions/parlour/index.ts',import.meta.url)
const source=stripTypeScriptTypes(await readFile(edge,'utf8'))
 .replace('npm:@supabase/supabase-js@2.106.1','data:text/javascript,export const createClient=()=>globalThis.fakeDatabase')
 .replace('../_shared/diary.ts',new URL('../_shared/diary.ts',edge).href)
const origin='https://groomersdogparlour.co.za'
const date=plus(day(),1)
const s={rev:0,limit:1,hours:{[new Date(date).getUTCDay()]:['08:00','17:00']},notice:30,interval:30,advance:60,paused:false,blocks:[],entries:[],events:[],shifts:[],visits:[],
 services:[{id:'a',name:'Wash',active:true,price:35000,mins:90,size:'All'}]}
const req=()=>({action:'Request',key:uid(),fields:{date,time:'08:00',client:'Test Person',phone:'0000000000',transport:'None'},dogs:[{name:'Mango',breed:'Lab',size:'Large',care:'Private note',service:'a',pet:'',note:'',cut:''}]})
const work='https://app.groomersdogparlour.co.za'
const key=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
const publicKey=await crypto.subtle.exportKey('jwk',key.publicKey)
const runtime={business:'shop',device:uid(),pepper:'synthetic-secret'.repeat(3),tablet:publicKey}
const ownerJwt=(aal='aal2',id='current')=>'header.'+Buffer.from(JSON.stringify({aal,sub:'owner',session_id:id})).toString('base64url')+'.mock'
const nonces=new Set()
let handler,dbState=s,pass
let operator='b'
const keys=new Set()
const env={DIARY_BUSINESS_ID:'shop',TURNSTILE_SECRET_KEY:'test-only'}
globalThis.Deno={serve:fn=>{handler=fn},env:{get:k=>env[k]}}
const original=globalThis.fetch
after(()=>{globalThis.fetch=original})
globalThis.fetch=async(_,init)=>Response.json({success:init.body.get('response')==='valid',hostname:new URL(origin).hostname})
globalThis.fakeDatabase={
 auth:{getUser:async key=>({data:{user:[ownerJwt(),ownerJwt('aal1'),ownerJwt('aal2','revoked')].includes(key)?{id:'owner',email_confirmed_at:'verified'}:null}})},
 from:()=>({select:()=>({eq:(_,id)=>({single:async()=>({data:{role:id,full_name:id,business_id:'shop'}})})})}),
 rpc:async(fn,p)=>{
  if(fn==='diary_runtime')return {data:runtime}
  assert.equal(p.b,'shop')
  if(fn==='diary_owner'){
   if(p.sid!=='current'||p.who!=='owner')return {data:false}
   if(p.operation==='pair')runtime.tablet=p.pub
   if(p.operation==='revoke'){runtime.tablet=null;runtime.device=uid()}
   return {data:true}
  }
  if(fn==='diary_nonce'){
   if(nonces.has(p.challenge))return {data:false}
   nonces.add(p.challenge)
   return {data:true}
  }
  if(fn==='tablet_staff'){
   assert.match(p.digest,/^[a-f0-9]{64}$/)
   return {data:{id:operator,name:'Mia'}}
  }
  if(fn==='diary_read')return {data:{state:structuredClone(dbState),seen:keys.has(p.k)}}
  assert.equal(fn,'diary_commit')
  if(dbState.rev!==p.next_state.rev-1)return {data:false}
  dbState=p.next_state;keys.add(p.k)
  return {data:true}
 }
}
await import('data:text/javascript,'+encodeURIComponent(source))
const signed=async(body,at=Date.now())=>{
 const payload=JSON.stringify({mode:'staff',pass,...body,nonce:uid(),at})
 const signature=Buffer.from(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key.privateKey,new TextEncoder().encode(payload))).toString('base64')
 return {payload,signature}
}
const raw=async(body,who='none',site=work)=>{
 const res=await handler(new Request(site,{method:'POST',headers:{origin:site,authorization:'Bearer '+who},body:JSON.stringify(body)}))
 return res.json()
}
const send=async(body,who='none',site=body.mode==='web'?origin:work)=>{
 const result=await raw(who==='staff'?await signed(body):{mode:who,...body},who==='owner'?ownerJwt():who,site)
 if(result.pass)pass=result.pass
 return result
}
test('Edge rejects invalid session and unverified requests, returns only safe public data',async()=>{
 assert.ok((await send({mode:'staff',role:'owner'})).message)
 assert.ok((await send({mode:'web',command:req(),token:'invalid'})).message)
 assert.ok((await send({mode:'web',command:{...req(),action:'Service'},token:'valid'})).message)
 assert.deepEqual((await send({mode:'web',date,services:['a']})).times.slice(0,2),['08:00','08:30'])
 assert.equal(dbState.rev,0)
})
test('Edge admits only one competing request and an exact retry is idempotent',async()=>{
 const race=[req(),req()].map(command=>({mode:'web',token:'valid',command}))
 const results=await Promise.all(race.map(x=>send(x)))
 assert.equal(results.filter(x=>x.state).length,1)
 const again=await send(race[results.findIndex(x=>x.state)])
 assert.deepEqual(again.state.visits,[])
 assert.equal(dbState.visits.length,1)
 assert.equal(dbState.rev,1)
 assert.equal(JSON.stringify(again).includes('Private note'),false)
 assert.ok(!(await send({mode:'web',date,services:['a']})).times.includes('08:00'))
})
test('Edge checks current role and version before committing',async()=>{
 const command={action:'Settings',fields:{limit:'3'},key:uid()}
 assert.ok((await send({rev:1,command,role:'owner'},'staff')).message)
 assert.ok((await send({rev:0,command},'owner')).conflict)
 assert.equal(dbState.limit,1)
 const res=await send({rev:1,command},'owner')
 assert.equal(res.state.limit,3)
 assert.equal(res.state.events.length,2)
 assert.equal((await send({},'staff')).state,undefined)
 dbState.shifts=[{staff:'b',name:'Mia',id:uid(),start:new Date().toISOString()}]
 const reception=await send({unlock:true,pin:'1111'},'staff')
 assert.deepEqual(reception.state.events,[])
 assert.equal(reception.state.visits[0].care,'Private note')
})
test('Staff session cannot read owner reports, load codes, fetch receipts or clock without verification',async()=>{
 for(const body of [{mode:'owner'},{employee:{list:true}},{receipt:'dummy'},{command:{action:'Clock',key:uid()}}]){
  const result=await send(body,'staff')
  assert.ok(result.message)
  assert.equal(result.state,undefined)
 }
 assert.ok((await send({mode:'staff'},'owner')).message)
})

test('A booking code grants only one command key on an active shift',async()=>{
 env.TABLET_PIN_PEPPER='synthetic-test-secret'.repeat(3)
 dbState={...dbState,requiresOpening:true,entries:[{id:uid(),kind:'Float',at:new Date().toISOString(),amount:0}],shifts:[{staff:'b',id:uid(),name:'Mia',start:new Date().toISOString()}]}
 await send({unlock:true,pin:'1111'},'staff')
 const begin=await send({mode:'staff',beginBooking:true,pin:'1111'},'staff')
 assert.ok(begin.bookingPass)
 const {bookingPass}=begin
 const command={...req(),action:'Book',key:bookingPass.key}
 command.fields.time='11:00'
 const body={mode:'staff',rev:dbState.rev,command,bookingPass}
 assert.ok((await send({...body,bookingPass:null},'staff')).message)
 assert.ok((await send({...body,command:{...command,key:uid()}},'staff')).message)
 assert.ok((await send({...body,bookingPass:{...bookingPass,signature:'bad'}},'staff')).message)
 const saved=await send(body,'staff')
 assert.equal(saved.state.rev,body.rev+1)
 assert.equal(dbState.events.at(-1).by,'Mia')
 assert.equal(JSON.stringify(dbState).includes(bookingPass.signature),false)
 assert.equal((await send(body,'staff')).state.rev,body.rev+1)
 assert.ok((await send({...body,command:{key:uid(),action:'Accept'}},'staff')).message)
})


test('A removed employee loses access and old shifts remain visible to management',async()=>{
 const original=dbState
 try{
  dbState={...dbState,shifts:dbState.shifts.map(x=>({...x,end:new Date().toISOString()}))}
  const retired=await send({mode:'owner',command:{key:uid(),action:'Remove employee',id:'b',fields:{name:'Mia'}},rev:dbState.rev},'owner')
  assert.deepEqual(retired.state.retired,['b'])
  assert.equal(retired.state.shifts.length,1)
  const clock=await send({mode:'staff',pin:'1111',command:{key:uid(),action:'Clock',fields:{direction:'in'}},rev:dbState.rev},'staff')
  assert.match(clock.message,/inactive/)
  assert.equal(dbState.shifts.length,1)
 }finally{dbState=original}
})

test('Tablet shortcuts need an open day and cannot bypass payment or access management',async()=>{
 const before=dbState
 try{
  const id=uid(),at=new Date().toISOString()
  dbState={...s,requiresOpening:true,visits:[{id,status:'Here',checked:true,price:35000,date:day(),name:'Milo'}],entries:[{id:uid(),kind:'Float',amount:30000,at}],shifts:[{staff:'sam',name:'Sam Jacobs',id:uid(),start:at}]}
  operator='sam';await send({unlock:true,pin:'1111'},'staff');operator='b'
  const body={mode:'staff',rev:0,command:{key:uid(),action:'Mark ready',id}}
  assert.ok((await send(body)).message)
  assert.equal((await send(body,'staff')).state.visits[0].status,'Ready')
  assert.equal((await send(body,'staff')).state.rev,1)
  assert.equal(dbState.events.at(-1).by,'Work tablet')
  assert.equal(dbState.events.at(-1).onDuty[0].id,'sam')
  for(const action of ['Hand over','Checkout','Payment','Reopen']){
   const res=await send({mode:'staff',rev:1,command:{key:uid(),id,action}},'staff')
   assert.ok(res.message)
  }
  assert.ok((await send({mode:'owner',pin:'1042'},'staff')).message)
  assert.equal(dbState.rev,1)
 }finally{dbState=before}
})
test('Management login cannot replace the owner’s personal staff code on the floor',async()=>{
 for(const action of ['Clock','Checkout','Payment','Pay family','Hand over','Mark ready','Arrive','Float','Close','Dispatch','Expense']){
  const result=await send({mode:'owner',command:{action,key:uid()},rev:dbState.rev},'owner')
  assert.match(result.message,/staff diary/)
 }
})
test('Site only accepts its configured business and recognises the expected request channels',async()=>{
 const before=env.DIARY_BUSINESS_ID
 try{
  env.DIARY_BUSINESS_ID='different shop'
  for(const role of ['owner','staff'])assert.equal((await send({mode:role},role)).message,'No access.')
 }finally{env.DIARY_BUSINESS_ID=before}
 assert.ok((await send({mode:'other'},'staff')).message)
})
test('Malformed public requests fail before writing anything',async()=>{
 const initial=dbState.rev
 const request=req()
 for(const payload of [{pin:'1234'},{employee:{list:true}},{receipt:'photo'},{token:'a'.repeat(2049)},
  {command:{...request,key:'not a booking id'}},{command:{...request,fields:{...request.fields,internal:'private'}}}]){
  const result=await send({mode:'web',token:'valid',command:request,...payload})
  assert.ok(result.message)
  assert.equal(result.state,undefined)
 }
 assert.equal(dbState.rev,initial)
})
test('Transport and multi-dog requests reach staff without returning private information to customers',async()=>{
 const before=dbState
 try{
  dbState={...s,limit:3}
  const command=req()
  Object.assign(command.fields,{estimate:'70000',email:'example@example.org',transport:'Both',address:'1 Demo Street'})
  command.dogs[0].behaviour='Nervous'
  command.dogs.push({...command.dogs[0],name:'Lime',behaviour:'Caution'})
  const result=await send({mode:'web',token:'valid',command})
  assert.ok(result.state)
  assert.doesNotMatch(JSON.stringify(result),/Demo Street|example.org|Lime|Private note/)
  assert.deepEqual(dbState.visits.map(v=>v.behaviour),['Nervous','Caution'])
  assert.equal(dbState.visits[1].address,'1 Demo Street')
 }finally{dbState=before}
})

test('Public launch guard hides provisional amounts, denies intake, and pairing is owner-only',async()=>{
 const original=globalThis.fakeDatabase.rpc
 globalThis.fakeDatabase.rpc=async(name,p)=>name==='diary_runtime'?{data:{business:'shop',device:'test',pepper:'synthetic'.repeat(5)}}:original(name,p)
 const before=dbState
 dbState={...s,launchLocked:true}
 try{
  const view=await send({mode:'web'})
  assert.equal(view.state.paused,true)
  assert.equal(view.state.services[0].price,0)
  assert.deepEqual((await send({mode:'web',date,services:['a']})).times,[])
  assert.match((await send({mode:'web',command:req(),token:'valid'})).message,/paused/)
  for(const who of ['staff','none'])assert.ok((await send({mode:'owner',pairTablet:true},who)).message)
  assert.equal((await send({mode:'web',pairTablet:true})).tablet,undefined)
 }finally{dbState=before;globalThis.fakeDatabase.rpc=original}
})

test('Owner access requires the app host, verified MFA and a live session even for reads',async()=>{
 for(const jwt of [ownerJwt('aal1'),ownerJwt('aal2','revoked'),'invalid']){
  for(const extra of [{},{deviceAction:'pair',publicKey},{employee:{list:true}},{receipt:'test'}]){
   const reply=await raw({mode:'owner',...extra},jwt)
   assert.ok(reply.message)
   assert.equal(reply.state,undefined)
  }
 }
 assert.ok((await raw({mode:'owner'},ownerJwt(),origin)).message)
 assert.ok((await raw({},ownerJwt())).message)
 assert.ok((await raw({mode:'staff',pin:'1111'})).message)
 assert.ok((await raw({mode:'owner'},ownerJwt())).state)
})
test('Pair once, reject replay and tampering, lock immediately on revocation',async()=>{
 const before=dbState
 dbState={...s,requiresOpening:true,visits:[{name:'Hidden'}]}
 runtime.tablet=null
 pass=undefined
 const packet=await signed({status:true})
 assert.ok((await raw(packet)).locked)
 assert.equal((await send({deviceAction:'pair',publicKey},'owner')).ok,true)
 assert.ok((await send({deviceAction:'pair',publicKey},'owner')).message)
 const status=await raw(packet)
 assert.deepEqual(status,{closed:false,working:false,rev:0})
 assert.ok((await raw(packet)).locked)
 const tampered=await signed({status:true})
 tampered.payload+=' '
 assert.ok((await raw(tampered)).locked)
 assert.ok((await raw(await signed({status:true},Date.now()-120000))).locked)
 assert.ok((await send({},'staff')).locked)
 const clock=await send({command:{key:uid(),action:'Clock',fields:{direction:'in'}},rev:0,pin:'1111'},'staff')
 assert.deepEqual(clock.state.visits,[])
 assert.ok(clock.pass)
 assert.ok((await send({pass:{...pass,expiry:0}},'staff')).locked)
 const open=await send({command:{key:uid(),action:'Float',fields:{amount:'200',method:'Cash'}},rev:1,pin:'1111'},'staff')
 assert.equal(open.state.visits[0].name,'Hidden')
 assert.ok((await send({deviceAction:'revoke',registration:uid()},'owner')).message)
 assert.ok((await send({deviceAction:'revoke',registration:runtime.device},'owner')).ok)
 assert.ok((await send({},'staff')).locked)
 dbState=before
})

test('Remote owner can schedule before opening, without clock-in or till access',async()=>{
 const before=dbState
 try{
  dbState={...s,requiresOpening:true,launchLocked:true}
  const command={...req(),action:'Book'}
  const saved=await send({command,rev:0},'owner')
  assert.equal(saved.state.visits[0].status,'Booked')
  assert.equal(saved.state.events.at(-1).staff,'owner')
  assert.equal(saved.state.shifts.length+saved.state.entries.length,0)
  const id=saved.state.visits[0].id
  const propose={key:uid(),action:'Move',id,fields:{date,time:'10:00'}}
  assert.ok((await send({command:propose,rev:0},'owner')).conflict)
  const proposal=await send({command:propose,rev:1},'owner')
  assert.equal(proposal.state.visits[0].proposed,true)
  const accept={action:'Accept',id,key:uid()}
  const moved=await send({command:accept,rev:2},'owner')
  assert.equal(moved.state.visits[0].time,'10:00')
  assert.equal(moved.state.visits[0].status,'Booked')
  assert.equal((await send({command:accept,rev:2},'owner')).state.rev,3)
  for(const action of ['Collect','Reopen'])assert.ok((await send({command:{id,action,key:uid(),fields:{reason:'test'}},rev:3},'owner')).message)
  assert.equal(dbState.rev,3)
 }finally{dbState=before}
})
test('Public time choices include the extra minutes and ignore unavailable combinations',async()=>{
 const before=dbState
 try{
  const {starterMenu}=await import('../supabase/functions/_shared/diary.ts')
  dbState={...s,services:starterMenu(),interval:15}
  const choices=async code=>(await send({mode:'web',date,services:[code]})).times
  assert.ok((await choices('summer-medium')).includes('15:00'))
  assert.equal((await choices('summer-medium|glands-all')).at(-1),'14:45')
  assert.deepEqual(await choices('summer-medium|nails-all'),[])
  assert.deepEqual(await choices('summer-medium|hair-small'),[])
  const c=req()
  Object.assign(c.dogs[0],{size:'Medium',service:'summer-medium',cut:'Summer cut',coatReport:'Clear',behaviour:'Nervous',addOns:'glands-all'})
  Object.assign(c.fields,{estimate:'54000',time:'15:00'})
  assert.ok((await send({mode:'web',command:c,token:'valid'})).message)
  assert.equal(dbState.visits.length,0)
  c.fields.time='14:45'
  const result=await send({mode:'web',command:c,token:'valid'})
  assert.deepEqual(result.state.visits,[])
  assert.equal(dbState.visits[0].price,54000)
  assert.equal(dbState.visits[0].mins,135)
  const accept={action:'Accept',id:dbState.visits[0].id,key:uid()}
  assert.equal((await send({command:accept,rev:1},'owner')).state.visits[0].status,'Booked')
 }finally{dbState=before}
})
