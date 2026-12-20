import {day,plus,uid,stamp,at,quote,isPackage} from '../../supabase/functions/_shared/diary.ts'
import type {Diary,Visit} from '../../supabase/functions/_shared/diary.ts'

// Reuse the historical rehearsal ledger and replace today's dogs with current packages.
// Match past visits by pet ID, preserving the amounts paid on previous receipts.
export function practiceDay(s:Diary){
 const today=day()
 s.interval=15
 s.hours[0]=['08:00','17:00']
 const booked=s.visits.filter(v=>v.date>=today)
 for(const [i,v] of booked.entries()){
  const code=['tidy','summer','wash','breed','trim','hair','nails','breed','summer'][i]||'wash'
  const svc=s.services.find(x=>x.code===code&&(x.size===v.size||x.size==='All')&&x.active)
  if(!svc)continue
  v.service=svc.id;v.title=svc.name;v.mins=svc.mins;v.price=svc.price
  v.cut=isPackage(svc)?svc.name:code==='hair'?'Discuss with groomer':'No cut'
  v.breakdown=quote(s,svc,v).lines
  if(v.done)v.done=v.title
  if(v.status==='Request')v.created=new Date().toISOString()
  for(const e of s.entries)if(e.visit===v.id&&e.kind==='Payment')e.amount=svc.price
 }
 const older=s.visits.filter(x=>x.status==='Collected'&&x.date<today)
 for(const [i,v] of booked.slice(0,5).entries()){
  const seen=new Set<string>()
  for(const date of [plus(today,-7-i),plus(today,-30-i)]){
   const past=older.find(x=>x.date<=date&&x.date>=plus(date,-4)&&x.size===v.size&&!seen.has(x.date)&&x.pet.startsWith('practice-pet-'))
   if(!past)continue
   seen.add(past.date)
   Object.assign(past,{pet:v.pet,client:v.client,phone:v.phone,name:v.name,breed:v.breed,care:v.care,collector:v.client})
   const event=s.events.find(e=>e.id===past.id)
   if(event)event.details=past.name+' · '+past.done
  }
 }
 return s
}

// Small, independent history for the private, in-memory owner preview.
export function addHistory(s:Diary,pet:Visit,days:number){
 const date=plus(day(),-days),id=uid()
 const time=(hour:string)=>new Date(at(date,hour)).toISOString()
 const v:Visit={...pet,id,group:id,date,time:'09:00',status:'Collected',checked:true,
  created:time('08:00'),arrival:time('09:00'),readyAt:time('11:30'),left:time('11:45'),
  done:pet.title,products:'Unscented shampoo',groomer:'Sample groomer',collector:pet.client}
 s.visits.push(v)
 s.entries.push({id:uid(),visit:id,kind:'Payment',amount:v.price,method:'Card',reason:'',by:'Sample groomer',at:v.left!})
}

export function cleanOpening(s:Diary){
 const today=day()
 s.shifts=s.shifts.filter(x=>stamp(x.start).slice(0,10)!==today)
 s.entries=s.entries.filter(e=>!stamp(e.at).startsWith(today))
 for(const v of s.visits)if(v.date===today&&['Here','Ready'].includes(v.status)){
  v.status='Booked'
  delete v.checked;delete v.arrival;delete v.done;delete v.readyAt;delete v.reviewed;delete v.products;delete v.groomer
 }
 return s
}
