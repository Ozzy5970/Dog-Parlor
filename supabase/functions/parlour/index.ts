import {createClient} from 'npm:@supabase/supabase-js@2.106.1'
import {apply,changes,day,plus,slots,staffView} from '../_shared/diary.ts'
import type {Actor,Diary} from '../_shared/diary.ts'

const origins=['https://groomersdogparlour.co.za','https://www.groomersdogparlour.co.za',Deno.env.get('DIARY_STAGING_ORIGIN')].filter(Boolean)
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||''
 const headers={'Access-Control-Allow-Origin':origins.includes(origin)?origin:origins[0]!,
 'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type',
 'Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'}
 const respond=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers})
 const fail=(message:string)=>respond({message})
 if(!origins.includes(origin))return respond({},403)
 if(req.method==='OPTIONS')return respond({})
 if(req.method!=='POST')return respond({},405)
 try{
  const text=await req.text()
  if(text.length>16000)return fail('Please shorten your notes.')
  const {mode,command,rev,token,date,services}=JSON.parse(text)
  const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
  const web=mode==='web'
  let actor:Actor={id:'',name:'Online',role:'public'}
  let business=Deno.env.get('DIARY_BUSINESS_ID')
  if(!web){
   const {data:{user}}=await db.auth.getUser((req.headers.get('authorization')||'').replace(/^Bearer /i,''))
   if(!user)return fail('Please sign in again.')
   const {data}=await db.from('profiles').select('role,business_id,full_name,email').eq('id',user.id).single()
   if(!data||!['owner','staff'].includes(data.role))return fail('No access.')
   actor={id:user.id,name:data.full_name||data.email,role:data.role}
   business=data.business_id
  }
  if(!business)return fail('Booking is unavailable. Please call the parlour.')
  if(web&&command){
   if(command.action!=='Request'||!token)return fail('Verify your request.')
   const secret=Deno.env.get('TURNSTILE_SECRET_KEY')
   if(!secret||secret.startsWith('1x000000'))return fail('Please contact the parlour.')
   const check=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret,response:token})})
   const result=await check.json()
   if(!result.success||new URL(origin).hostname!==result.hostname)return fail('Verification expired. Try again.')
  }
  const k=command?.key||crypto.randomUUID()
  const {data,error}=await db.rpc('diary_read',{b:business,k})
  if(error||!data?.state)throw Error()
  const s:Diary=data.state
  if(web&&date&&!command){
   if(!Array.isArray(services)||services.length>5||date<day()||date>plus(day(),s.advance))return fail('Check your date and services.')
   const lens=services.map(id=>s.services.find(x=>x.active&&x.id===id)?.mins)
   return respond({times:lens.every(Boolean)?slots(s,date,lens,true,Date.now()):[]})
  }
  if(!command||data.seen)return respond({state:staffView(s,actor)})
  if(!web&&rev!==s.rev)return respond({conflict:true,state:staffView(s,actor)})
  if(web&&s.events.filter(e=>e.action==='Request'&&Date.parse(e.at)>Date.now()-60000).length>=12)return fail('Please try again in a minute.')
  let next:Diary
  try{next=apply(s,actor,command)}catch(e){
   return fail(e instanceof Error&&e.constructor===Error&&!web?e.message:'Please check your details and choose an available time.')
  }
  const {data:ok,error:err}=await db.rpc('diary_commit',{b:business,k,who:actor.id||null,expected_role:actor.role,next_state:next,
   delta:{items:changes(s,next),event:next.events.at(-1),previousLimit:s.limit,previousPause:s.paused,blocks:next.blocks,previousBlocks:s.blocks}})
  if(err)throw Error()
  return ok?respond({state:staffView(next,actor)}):respond({conflict:true})
 }catch{return fail('Unable to confirm. Refresh and check the diary before retrying.')}
})
