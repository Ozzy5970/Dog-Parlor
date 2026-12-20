import * as rehearsal from './sample'
import {tour} from './mode'
import {practiceDay,cleanOpening} from './tour'
import {day,uid} from '../../supabase/functions/_shared/diary'
import type {Diary} from '../../supabase/functions/_shared/diary'
export const demo = tour||(import.meta.env.DEV && import.meta.env.VITE_REHEARSAL === 'yes')
export const guest = rehearsal.guest
function unavailable(): never {
  throw new Error('Sample data is unavailable.')
}
export const people = demo ? rehearsal.people : []
export const cache = tour?'groomers:tour:v1':demo ? rehearsal.cache : ''
const staffKey=cache+':staff'
type Person={id:string,name:string,code:string}
// A separate tab-scoped store. A browser that disallows storage can still try the diary.
const memory=new Map<string,string>()
function store(k:string,v:string){
 memory.set(k,v)
 try{sessionStorage.setItem(k,v)}catch{/* In-memory fallback */}
}
function read(k:string){
 if(memory.has(k))return memory.get(k)
 try{return sessionStorage.getItem(k)}catch{return null}
}
export function restart(before=false){
 if(!tour)return unavailable()
 const state=practiceDay(rehearsal.seed())
 store(staffKey,JSON.stringify(people.map((p,i)=>({id:p.id,name:p.name,code:['1042','2386','3725','5831','6947'][i]}))))
 savePractice(before?cleanOpening(state):state)
 return state
}
export function savePractice(state:Diary){
 if(tour){store(cache,JSON.stringify({date:day(),state}));return}
 if(!demo)return unavailable()
 localStorage.setItem(cache,JSON.stringify(state))
}
export function fromCache():Diary{
 if(!tour)return demo?rehearsal.fromCache():unavailable()
 try{
  const saved=JSON.parse(read(cache)||'null')
  if(saved?.date===day()&&saved.state?.visits&&read(staffKey))return saved.state
 }catch{/* Reset incomplete practice sessions. */}
 return restart()
}
export const openingSample = demo ? rehearsal.openingSample : unavailable
export function practiceStaff():Person[]{
 if(!tour)return demo?rehearsal.practiceStaff():unavailable()
 return JSON.parse(read(staffKey)||'[]')
}
export function operator(code:string){
 if(!tour)return demo?rehearsal.operator(code):unavailable()
 const who=practiceStaff().find(x=>x.code===code)
 if(!who)throw Error('Incorrect code.')
 return {id:who.id,name:who.name,role:'staff' as const}
}
export function savePracticeStaff(id:string,name:string,code:string){
 if(!tour)return demo?rehearsal.savePracticeStaff(id,name,code):unavailable()
 const team=practiceStaff()
 if(!name.trim()||!/^\d{4}$/.test(code)||team.some(x=>x.code===code&&x.id!==id)||id&&!team.some(x=>x.id===id))throw Error('Use a unique four-digit practice code.')
 const next=[...team.filter(x=>x.id!==id),{id:id||uid(),name,code}]
 store(staffKey,JSON.stringify(next))
 return next
}
export const checkDemoPassword = demo&&!tour ? rehearsal.checkDemoPassword : unavailable
