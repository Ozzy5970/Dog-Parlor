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
let handler,dbState=s
const keys=new Set()
const env={DIARY_BUSINESS_ID:'shop',TURNSTILE_SECRET_KEY:'test-only'}
globalThis.Deno={serve:fn=>{handler=fn},env:{get:k=>env[k]}}
const original=globalThis.fetch
after(()=>{globalThis.fetch=original})
globalThis.fetch=async(_,init)=>Response.json({success:init.body.get('response')==='valid',hostname:new URL(origin).hostname})
globalThis.fakeDatabase={
 auth:{getUser:async key=>({data:{user:['staff','owner'].includes(key)?{id:key}:null}})},
 from:()=>({select:()=>({eq:(_,id)=>({single:async()=>({data:{role:id,full_name:id,business_id:'shop'}})})})}),
 rpc:async(fn,p)=>{
  assert.equal(p.b,'shop')
  if(fn==='tablet_staff'){
   assert.match(p.digest,/^[a-f0-9]{64}$/)
   return {data:{id:'b',name:'Mia'}}
  }
  if(fn==='diary_read')return {data:{state:structuredClone(dbState),seen:keys.has(p.k)}}
  assert.equal(fn,'diary_commit')
  if(dbState.rev!==p.next_state.rev-1)return {data:false}
  dbState=p.next_state;keys.add(p.k)
  return {data:true}
 }
}
await import('data:text/javascript,'+encodeURIComponent(source))
const send=async(body,who='none',site=origin)=>{
 const res=await handler(new Request(origin,{method:'POST',headers:{origin:site,authorization:'Bearer '+who},body:JSON.stringify(body)}))
 return res.json()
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
 const reception=await send({},'staff')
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
 for(const action of ['Book','Clock','Checkout','Payment','Pay family','Hand over','Mark ready']){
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

test('An owner can pair an isolated device and the device only gets the opening screen',async()=>{
 const before=dbState,db=globalThis.fakeDatabase,config=env.DIARY_BUSINESS_ID
 const desk={id:'desk',email:'desk-test@tablet.invalid',email_confirmed_at:'2026-12-14'}
 try{
  delete env.DIARY_BUSINESS_ID
  dbState={...s,requiresOpening:true,visits:[{name:'Hidden'}]}
  globalThis.fakeDatabase={
   auth:{
    getUser:async key=>key==='tablet'?{data:{user:desk}}:db.auth.getUser(key),
    admin:{generateLink:async({type,email})=>{
     assert.equal(type,'magiclink');assert.equal(email,desk.email)
     return {data:{properties:{hashed_token:'one-use'},user:desk}}
    }},
    verifyOtp:async({token_hash})=>{
     assert.equal(token_hash,'one-use')
     return {data:{user:desk,session:{access_token:'tablet',refresh_token:'stub'}}}
    }
   },
   from:()=>({select:()=>({eq:(_,id)=>id==='desk'?{single:async()=>({data:null,error:{code:'PGRST116'}}),maybeSingle:async()=>({data:null})}:db.from().select().eq(_,id)})}),
   rpc:async(name,p)=>name==='diary_runtime'?{data:{business:'shop',device:'test',pepper:'synthetic'.repeat(5)}}:db.rpc(name,p)
  }
  const pairing=await send({mode:'owner',pairTablet:true},'owner')
  assert.deepEqual(pairing,{tablet:{access_token:'tablet',refresh_token:'stub'}})
  assert.deepEqual((await send({mode:'staff'},'tablet')).state.visits,[])
  assert.ok((await send({mode:'owner'},'tablet')).message)
 }finally{globalThis.fakeDatabase=db;env.DIARY_BUSINESS_ID=config;dbState=before}
})
