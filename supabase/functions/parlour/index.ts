import {createClient} from 'npm:@supabase/supabase-js@2.106.1'
import {apply,instant,report,changes,day,plus,slots,staffView,stamp} from '../_shared/diary.ts'
import type {Actor,Diary} from '../_shared/diary.ts'

const origins=['https://groomersdogparlour.co.za','https://www.groomersdogparlour.co.za',Deno.env.get('DIARY_STAGING_ORIGIN')].filter(Boolean)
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
  const {pairTablet,mode,command,rev,token,date,services,pin,employee,receipt,photo,beginBooking,bookingPass}=JSON.parse(text)
  const publicRequest=mode==='web'
  if(mode!==undefined&&!['web','staff','owner'].includes(mode))return fail('Invalid request.')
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
  let business=Deno.env.get('DIARY_BUSINESS_ID')
  let pepper=Deno.env.get('TABLET_PIN_PEPPER')
  let device=''
  if(!business||pairTablet){
   const {data:config,error}=await db.rpc('diary_runtime')
   if(error||!config?.business||(business&&business!==config.business))return fail('Diary configuration unavailable.')
   business=config.business
   pepper=config.pepper
   device=config.device
  }
  if(!web){
   const {data:{user}}=await db.auth.getUser((req.headers.get('authorization')||'').replace(/^Bearer /i,''))
   if(!user)return fail('Please sign in again.')
   const {data:profile,error:profileError}=await db.from('profiles').select('role,business_id,full_name,email').eq('id',user.id).single()
   const tablet=device&&user.email_confirmed_at&&user.email==='desk-'+device+'@tablet.invalid'
   const data=tablet&&!profile&&profileError?.code==='PGRST116'?{role:'staff',business_id:business,full_name:'Work tablet',email:''}:profile
   if(!data||!business||data.business_id!==business||!['owner','staff'].includes(data.role))return fail('No access.')
   actor={id:user.id,name:data.full_name||data.email,role:data.role}
   business=data.business_id
  }
  if(!business)return fail('Booking is unavailable. Please call the parlour.')
  if(mode==='owner'&&actor.role!=='owner')return fail('Only the owner can sign in here.')
  if(actor.role==='owner'&&mode==='staff')return fail('Use the shared staff account on this tablet.')
  if(actor.role==='owner'&&(beginBooking||instant(command?.action)||['Book','Clock','Checkout','Payment','Pay family'].includes(command?.action)))return fail('Use the staff diary for this action.')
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
  // A verified owner can start a separate, restricted device session. The
  // random device identifier is stored privately. No mail or link is sent.
  if(pairTablet){
   if(web||mode!=='owner'||actor.role!=='owner'||!device||command||employee||beginBooking)return fail('Owner login required.')
   const email='desk-'+device+'@tablet.invalid'
   const {data:link,error}=await db.auth.admin.generateLink({type:'magiclink',email})
   if(error||!link?.properties?.hashed_token||link.user?.email!==email)return fail('Unable to prepare the tablet account.')
   const id=link.user.id
   const {data:old,error:readError}=await db.from('profiles').select('role,business_id').eq('id',id).maybeSingle()
   if(readError||old)return fail('Tablet account unavailable.')
   const deviceAuth=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
   const {data:paired,error:loginError}=await deviceAuth.auth.verifyOtp({type:'email',token_hash:link.properties.hashed_token})
   if(loginError||!paired?.session||paired.user?.id!==id)return fail('Unable to sign in the tablet.')
   return respond({tablet:{access_token:paired.session.access_token,refresh_token:paired.session.refresh_token}})
  }
  const quick=command&&instant(command.action)
  if(quick&&authActor.role==='staff')actor={...authActor,name:'Work tablet'}
  const needCode=authActor.role==='staff'&&(beginBooking||command&&command.action!=='Book'&&!quick)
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
   const lens=services.map(id=>s.services.find(x=>x.active&&x.id===id)?.mins)
   return respond({times:lens.every(Boolean)?slots(s,date,lens,true,Date.now()):[]})
  }
  if(!command||data.seen)return respond({state:staffView(s,authActor)})
  if(!web&&rev!==s.rev)return respond({conflict:true,state:staffView(s,authActor)})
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
  return ok?respond({state:staffView(next,authActor)}):respond({conflict:true})
 }catch{return fail('Unable to confirm. Refresh and check the diary before retrying.')}
})
