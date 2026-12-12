import {day,plus,at,uid,local} from '../../supabase/functions/_shared/diary'
import type {Diary,Visit,Actor} from '../../supabase/functions/_shared/diary'
export const demo=import.meta.env.VITE_REHEARSAL==='yes'
export const guest:Actor={id:'web',name:'Online',role:'public'}
export const people:Actor[]=[{id:'a',name:'Sam Jacobs',role:'owner'},{id:'b',name:'Mia Peters',role:'staff'}]
export const cache='groomers:rehearsal:v4'
export function seed():Diary{
 const d=day(),tomorrow=plus(d,new Date(d).getUTCDay()===6?2:1)
 const hours=['08:00','17:00']
 const s:Diary={rev:0,limit:5,notice:30,advance:60,interval:30,paused:false,wa:'',blocks:[],events:[],entries:[],visits:[],shifts:[],
 hours:{1:hours,2:hours,3:hours,4:hours,5:hours,6:['08:00','13:00']},
 services:[['Small dog full groom',350,90,'Small'],['Medium dog full groom',450,120,'Medium'],['Large dog full groom',550,150,'Large'],['Wash & brush',250,60,'All'],['Nail clipping',80,20,'All']].map(([name,price,mins,size],i)=>({name:String(name),price:Number(price)*100,mins:Number(mins),id:String(i),size:String(size),active:true}))}
 function visit(name:string,client:string,breed:string,svc:number,time:string,status:Visit['status'],care='None reported',date=d){
  const z=s.services[svc],id=uid(),taken=['Ready','Here','Collected'].includes(status)
  const earlier=new Date(at(date,time)).toISOString()
  const v:Visit={id,pet:name,group:id,name,client,breed,price:z.price,service:z.id,title:z.name,mins:z.mins,care,phone:'000 000 000'+s.visits.length,email:'',date,time,status,cut:svc<3?'Trim & tidy':'',size:z.size==='All'?'Small':z.size,note:'',address:'',transport:'None',created:new Date().toISOString(),arrival:taken?earlier:undefined,checked:taken}
  s.visits.push(v)
  if(status==='Ready'||status==='Collected'){v.done='Tidy feet, short body, long ears';v.products='Sensitive shampoo';v.groomer='Mia Peters';v.reviewed='Mia Peters'
  s.entries.push({id:uid(),kind:'Payment',amount:z.price,at:earlier,method:'Card',reason:'',by:'Sam Jacobs',visit:id})}
  if(status==='Collected')v.left=new Date(at(date,time)+5400000).toISOString()
  return v
 }
 visit('Zach','Kelly Adams','Golden retriever',2,'08:00','Here','Sensitive skin · own shampoo').note='Please leave his tail fluffy.'
 visit('Bella','Nadia Jacobs','Toy poodle',0,'08:00','Ready')
 visit('Milo','Luke Daniels','Jack Russell',3,'08:30','Here')
 visit('Luna','Megan Peters','Spaniel',1,'09:30','Booked','Nervous around dryers')
 visit('Archie','Tara Williams','Dachshund',3,'10:00','Booked')
 visit('Daisy','Chloe Daniels','Maltese',0,'10:30','Booked')
 visit('Toby','Neil Smith','Border collie',4,'11:00','Booked')
 visit('Ollie','Anika Naidoo','Labrador',2,'08:30','Request','None reported',tomorrow)
 visit('Poppy','Ben Jacobs','Maltese',0,'10:00','Request','Check with owner',tomorrow)
 visit('Zach','Kelly Adams','Golden retriever',2,'09:00','Collected','Sensitive skin · own shampoo',plus(d,-22)).phone=s.visits[0].phone
 s.shifts.push({id:uid(),staff:'b',name:'Mia Peters',start:new Date(at(d,local().slice(-5)<'08:00'?local().slice(-5):'08:00')).toISOString()})
 return s
}
export function fromCache():Diary{
 const current=localStorage.getItem(cache)
 if(current)return JSON.parse(current)
 const first=seed()
 localStorage.setItem(cache,JSON.stringify(first))
 return first
}
