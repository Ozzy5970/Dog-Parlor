import {createClient} from 'npm:@supabase/supabase-js@2.106.1'
import {apply,instant,serviceSet,total,report,changes,day,plus,slots,staffView,stamp} from '../_shared/diary.ts'
import type {Actor,Diary} from '../_shared/diary.ts'

const app='https://app.groomersdogparlour.co.za'
const origins=[app,'https://groomersdogparlour.co.za','https://www.groomersdogparlour.co.za'].filter(Boolean)
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||''
 const headers={'Access-Control-Allow-Origin':origins.includes(origin)?origin:origins[0]!,
 'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type',
 'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
 'Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'}
 const respond=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers})
 const fail=(message:string)=>respond({message})
 if(!origins.includes(origin))return respond({},403)
 if(req.method==='OPTIONS')return respond({})
 if(req.method!=='POST')return respond({},405)
 try{
  const text=await req.text()
  if(text.length>700000)return fail('Please shorten your notes.')
  const envelope=JSON.parse(text)
  const signed=typeof envelope?.payload==='string'
  const payload=signed?JSON.parse(envelope.payload):envelope
  const {deviceAction,mode,command,rev,token,date,services,pin,employee,receipt,photo,beginBooking,bookingPass,unlock,pass,status}=payload
  const publicRequest=mode==='web'
  const onSiteOwner=mode==='owner'&&['Collect','Reopen'].includes(command?.action)
  if(!['web','staff','owner'].includes(mode)||signed!==(mode==='staff'||onSiteOwner)||publicRequest===(origin===app))return fail('No access.')
  if(deviceAction&&mode!=='owner'||(unlock||status)&&mode!=='staff'||payload.pairTablet)return fail('No access.')
  if(command&&(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(command.key)||typeof command.key!=='string'||typeof command.action!=='string'))return fail('Invalid request.')
  if(publicRequest){
   if(employee||receipt||pin||beginBooking||bookingPass||photo||text.length>32000)return fail('Invalid request.')
   if(command){
    const allowed=['client','phone','email','date','time','estimate','transport','address']
    if(command.action!=='Request'||!command.fields||Object.keys(command.fields).some(x=>!allowed.includes(x)))return fail('Invalid request.')
    if(typeof token!=='string'||!token||token.length>2048)return fail('Verify your request.')
   }
  }
  const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
  const web=mode==='web'
  let actor:Actor={id:'',name:'Online',role:'public'}
  const {data:config,error:configError}=await db.rpc('diary_runtime')
  if(configError||!config?.business||!config.device||!config.pepper)return fail('Diary configuration unavailable.')
  const {business,pepper,device}=config
  const expected=Deno.env.get('DIARY_BUSINESS_ID')
  if(expected&&expected!==business)return fail('No access.')
  if(mode==='owner'){
   const jwt=(req.headers.get('authorization')||'').replace(/^Bearer /i,'')
   const {data:{user},error:authError}=await db.auth.getUser(jwt)
   if(authError||!user||!user.email_confirmed_at)return fail('Please sign in again.')
   // Only inspect claims of the same token that Auth just verified.
   const claims=JSON.parse(atob(jwt.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))
   if(claims.sub!==user.id||claims.aal!=='aal2'||!claims.session_id)return fail('Please sign in again.')
   const {data:profile,error}=await db.from('profiles').select('role,business_id,full_name,email').eq('id',user.id).single()
   if(error||profile?.role!=='owner'||profile.business_id!==business)return fail('No access.')
   const operation=deviceAction||'check'
   if(!['pair','check','revoke'].includes(operation)||deviceAction&&(command||employee||receipt))return fail('Invalid request.')
   let pub=null
   if(operation==='pair'){
    const key=payload.publicKey
    if(config.tablet||!key||![key.x,key.y].every(v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(v)))return fail('Check the tablet registration.')
    pub={kty:'EC',crv:'P-256',x:key.x,y:key.y}
    await crypto.subtle.importKey('jwk',pub,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
   }
   if(operation==='revoke'&&payload.registration!==device)return fail('Check the tablet registration.')
   const verified=await db.rpc('diary_owner',{b:business,who:user.id,sid:claims.session_id,operation,device_id:device,pub})
   if(verified.error||verified.data!==true)return fail('Please sign in again.')
   if(deviceAction)return respond({ok:true,registration:operation==='check'&&config.tablet?device:null,paired:config.paired})
   actor={id:user.id,name:profile.full_name||profile.email,role:'owner'}
  }
  if(mode==='staff'||onSiteOwner){
   const denied=()=>respond({locked:true,message:'Check the tablet registration.'})
   if(!config.tablet||!Number.isSafeInteger(payload.at)||Math.abs(Date.now()-payload.at)>90000||
     typeof payload.nonce!=='string'||typeof envelope.signature!=='string'||envelope.signature.length!==88)return denied()
   const key=await crypto.subtle.importKey('jwk',config.tablet,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
   const valid=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,Uint8Array.from(atob(envelope.signature),c=>c.charCodeAt(0)),new TextEncoder().encode(envelope.payload))
   if(!valid)return denied()
   const once=await db.rpc('diary_nonce',{b:business,device_id:device,challenge:payload.nonce})
   if(once.error||once.data!==true)return denied()
   if(!onSiteOwner)actor={id:device,role:'staff',name:'Work tablet'}
  }
  const managementActions=['Book','Accept','Move','Withdraw proposal','Settings','Option','Service','Block','Unblock','Reopen','Remove employee',
   'Review month','Reopen month','Correct shift','Add missed shift','Refund','Discount','Extra','Quote','Collect']
  if(actor.role==='owner'&&(beginBooking||command&&(!managementActions.includes(command.action)||
   command.action==='Collect'&&(command.fields?.settle||!command.fields?.reason?.trim()))))return fail('Use the staff diary for this action.')
  const authActor=actor
  if(actor.role==='staff'&&beginBooking&&command)return fail('Start the booking separately.')
  if(!web&&employee&&actor.role!=='owner')return fail('Owner login required.')
  // A booking starts with a code. Return a short-lived, signed authorisation
  // bound to this tablet, shift and command key without retaining the code.
  async function mac(value:string){
   const key=pepper
   if(!key||key.length<32)throw Error()
   const encoder=new TextEncoder()
   const secret=await crypto.subtle.importKey('raw',encoder.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign'])
   return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',secret,encoder.encode(value))),x=>x.toString(16).padStart(2,'0')).join('')
  }
  if(unlock&&(command||beginBooking||status))return fail('Invalid request.')
  if(status&&(command||beginBooking||pin))return fail('Invalid request.')
  const quick=command&&instant(command.action)
  if(quick&&authActor.role==='staff')actor={...authActor,name:'Work tablet'}
  const needCode=authActor.role==='staff'&&(unlock||beginBooking||command&&command.action!=='Book'&&!quick)
  if(!web&&(employee||needCode)){
   let digest=null
   if(!employee?.list){
    if(typeof pin!=='string'||!/^\d{4}$/.test(pin))return fail('Enter your four-digit code.')
    digest=await mac(business+':'+pin)
   }
   if(employee&&!employee.list&&!employee.name?.trim())return fail('Enter an employee name.')
   const {data,error}=await db.rpc('tablet_staff',{b:business,admin_id:employee?actor.id:null,staff_id:employee?.id||null,display_name:employee?.name?.trim().slice(0,60)||null,digest})
   if(error||!data)return fail(employee?'Could not save. Try a unique code.':'Code not recognised or temporarily locked. Try again in five minutes.')
   if(employee)return respond({team:data})
   actor={...data,role:'staff'}
  }
  if(web&&command){
   const secret=Deno.env.get('TURNSTILE_SECRET_KEY')
   if(!secret||/^[123]x000000/.test(secret))return fail('Please contact the parlour.')
   const check=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret,response:token})})
   const result=await check.json()
   if(!result.success||new URL(origin).hostname!==result.hostname)return fail('Verification expired. Try again.')
  }
  const k=command?.key||crypto.randomUUID()
  const {data,error}=await db.rpc('diary_read',{b:business,k})
  if(error||!data?.state)throw Error()
  const s:Diary=data.state
  if(s.launchLocked&&(web&&command||command?.action==='Pause'))return fail('Online requests are paused for setup.')
  if(actor.role==='staff'&&s.retired?.includes(actor.id))return fail('This staff code is inactive.')
  // Idle tablets only see the opening state. The PIN unlock ticket lives in memory,
  // expires quickly, and cannot outlive the employee's current shift.
  const isStaff=authActor.role==='staff'
  const working=(state:Diary)=>state.shifts.filter(x=>!x.end&&stamp(x.start).startsWith(day())&&!state.retired?.includes(x.staff))
  const starting=isStaff&&command?.action==='Clock'&&command.fields?.direction==='in'
  const proof=(shift:string,expiry:number)=>mac(JSON.stringify(['desk',business,device,shift,expiry]))
  const locked=()=>respond({locked:true,message:'Unlock the diary again.'})
  if(isStaff){
   if(status)return respond({working:working(s).length>0,closed:!!report(s,day()).closed,rev:s.rev})
   if(unlock&&!working(s).some(x=>x.staff===actor.id))return fail('Use the code of someone on duty or clock in first.')
   if(!unlock&&!starting&&(!Number.isSafeInteger(pass?.expiry)||pass.expiry<Date.now()||
    !working(s).some(x=>x.id===pass.shift)||pass.signature!==await proof(pass.shift,pass.expiry)))return locked()
  }
  async function view(state:Diary){
   if(!isStaff)return respond({state:staffView(state,authActor)})
   const shift=working(state).find(x=>unlock||starting?x.staff===actor.id:x.id===pass?.shift)
   if(!shift)return respond({locked:true,closed:!!report(state,day()).closed&&!working(state).length})
   const expiry=Date.now()+240000
   return respond({state:staffView(state,authActor),pass:{shift:shift.id,expiry,signature:await proof(shift.id,expiry)}})
  }
  if(actor.role==='owner'&&command?.action==='Collect'){
   const visit=s.visits.find(x=>x.id===command.id)
   if(!visit||!visit.legacy&&total(s,visit).due===0)return fail('Use the staff diary for this action.')
  }
  if(authActor.role==='staff'&&(beginBooking||command?.action==='Book')){
   if(s.requiresOpening){
    const till=report(s,day())
    if(!till.opening||till.closed)return fail('Open the till before adding a booking.')
   }
   const shift=s.shifts.find(x=>!x.end&&stamp(x.start).startsWith(day())&&(beginBooking?x.staff===actor.id:x.id===bookingPass?.shift))
   if(!shift||s.retired?.includes(shift.staff))return fail('Use the code of a clocked-in employee.')
   const expiry=beginBooking?Date.now()+900000:bookingPass?.expiry
   const key=beginBooking?crypto.randomUUID():command.key
   const signature=await mac(JSON.stringify(['book',business,authActor.id,shift.id,shift.staff,key,expiry]))
   if(beginBooking)return respond({bookingPass:{key,expiry,shift:shift.id,signature},name:shift.name})
   if(!Number.isSafeInteger(expiry)||expiry<Date.now()||signature!==bookingPass?.signature)return fail('Booking access expired. Enter your code again.')
   actor={role:'staff',name:shift.name,id:shift.staff}
  }
  if(receipt&&!web){
   if(authActor.role!=='owner'||!s.entries.some(e=>e.receipt===receipt))return fail('Receipt unavailable.')
   const {data}=await db.storage.from('parlour-receipts').createSignedUrl(business+'/'+receipt+'.jpg',90)
   return data?respond({link:data.signedUrl}):fail('Receipt unavailable.')
  }
  if(web&&date&&!command){
   if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Array.isArray(services)||!services.length||services.length>5||date<day()||date>plus(day(),s.advance))return fail('Check your date and services.')
   const lens=services.map(group=>{
    if(typeof group!=='string'||group.length>650)return 0
    try{return serviceSet(s.services,group.split('|')).mins}catch{return 0}
   })
   return respond({times:lens.every(Boolean)?slots(s,date,lens,true,Date.now()):[]})
  }
  if(!command||data.seen)return await view(s)
  if(!web&&rev!==s.rev)return respond({conflict:true,state:starting?undefined:staffView(s,authActor)})
  if(web&&s.events.filter(e=>e.action==='Request'&&Date.parse(e.at)>Date.now()-60000).length>=12)return fail('Please try again in a minute.')
  if(command.fields)delete command.fields.receipt
  let file:Uint8Array|undefined
  if(!web&&['Expense','Update expense'].includes(command.action)&&photo){
   file=Uint8Array.from(atob(photo),c=>c.charCodeAt(0))
   if(file.length>500000||file[0]!==255||file[1]!==216||file[2]!==255)return fail('Use a smaller JPEG receipt.')
   command.fields.receipt=crypto.randomUUID()
  }
  let next:Diary
  try{next=apply(s,actor,command)}catch(e){
   if(web&&e instanceof Error&&e.message.startsWith('Prices changed.'))return fail('Prices changed. Refresh this page to review the new prices.')
   return fail(e instanceof Error&&e.constructor===Error&&!web?e.message:'Please check your details and choose an available time.')
  }
  const path=file?business+'/'+command.fields.receipt+'.jpg':''
  if(file){
   const {error}=await db.storage.from('parlour-receipts').upload(path,file,{contentType:'image/jpeg'})
   if(error)return fail('Receipt upload failed. The expense was not saved.')
  }
  const {data:ok,error:err}=await db.rpc('diary_commit',{b:business,k,who:authActor.id||null,expected_role:authActor.role,next_state:next,
   delta:{operator:actor.id,items:changes(s,next),event:next.events.at(-1),previousLimit:s.limit,previousPause:s.paused,blocks:next.blocks,previousBlocks:s.blocks}})
  if(err)throw Error()
  if(!ok&&path)await db.storage.from('parlour-receipts').remove([path])
  return ok?await view(next):respond({conflict:true})
 }catch{return fail('Unable to confirm. Refresh and check the diary before retrying.')}
})
