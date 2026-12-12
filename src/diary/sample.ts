import {day,plus,at,uid,local,options} from '../../supabase/functions/_shared/diary'
import type {Diary,Visit,Actor} from '../../supabase/functions/_shared/diary'
export const demo=import.meta.env.VITE_REHEARSAL==='yes'
export const guest:Actor={id:'web',name:'Online',role:'public'}
export const people:Actor[]=[{id:'a',name:'Sam Jacobs',role:'owner'},{id:'b',name:'Mia Peters',role:'staff'}]
const codes=['1042','2386']
export function operator(code:string){
 const person=people[codes.indexOf(code)]
 if(!person)throw Error('Check your four-digit staff code.')
 return {...person,role:'staff' as const}
}
export const cache='groomers:rehearsal:v6'
export function seed():Diary{
 const d=day(),tomorrow=plus(d,new Date(d).getUTCDay()===6?2:1)
 const hours=['08:00','17:00']
 const s:Diary={rev:0,requiresOpening:true,limit:5,notice:30,advance:60,interval:30,paused:false,wa:'',blocks:[],events:[],entries:[],visits:[],shifts:[],
 hours:{1:hours,2:hours,3:hours,4:hours,5:hours,6:['08:00','13:00']},
 services:[['Small dog full groom',350,90,'Small'],['Medium dog full groom',450,120,'Medium'],['Large dog full groom',550,150,'Large'],['Wash & brush',250,60,'All'],['Nail clipping',80,20,'All']].map(([name,price,mins,size],i)=>({name:String(name),price:Number(price)*100,mins:Number(mins),id:String(i),size:String(size),active:true}))}
 // Illustrative add-on fees only. Real accounts use their own approved menu.
 const charges:Record<string,number>={'Body clip':100,'Trim feet':40,'Trim face':50,'Clean under tail':30,'Shave tummy':40,'Wash & blow dry':150,'Brush':40,'Dip':50,'Special shampoo':30,'Nails':80,'Glands':60,'Clean ears':40,'Teeth brushing':50,'Thin out':80,'Puffy legs':70}
 s.options=options(s).filter(x=>x.name in charges||x.name.startsWith('Blade')).map(x=>({...x,price:(charges[x.name]||0)*100}))
 function visit(name:string,client:string,breed:string,svc:number,time:string,status:Visit['status'],care='None reported',date=d){
  const z=s.services[svc],id=uid(),taken=['Ready','Here','Collected'].includes(status)
  const earlier=new Date(at(date,time)).toISOString()
  const v:Visit={id,pet:name,group:id,name,client,breed,price:z.price,service:z.id,title:z.name,mins:z.mins,care,phone:'000 000 000'+s.visits.length,email:'',date,time,status,cut:svc<3?'Trim & tidy':'',size:z.size==='All'?'Small':z.size,note:'',address:'',transport:'None',created:new Date().toISOString(),arrival:taken?earlier:undefined,checked:taken}
  s.visits.push(v)
  if(status==='Ready'||status==='Collected'){v.done='Tidy feet, short body, long ears';v.products='Sensitive shampoo';v.groomer='Mia Peters';v.reviewed='Mia Peters'
  s.entries.push({id:uid(),kind:'Payment',amount:z.price,at:earlier,method:'Card',reason:'',by:'Mia Peters',visit:id})}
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
 const past=plus(d.slice(0,7)+'-01',-12)
 for(const date of [past,plus(past,2),plus(past,5),plus(d,-3)].filter((x,i,a)=>a.indexOf(x)===i&&new Date(x).getUTCDay()!==0)){
  const iso=(t:string)=>new Date(at(date,t)).toISOString()
  s.entries.push({id:uid(),kind:'Float',amount:30000,at:iso('07:55'),method:'',reason:'',by:'Mia Peters',visit:''})
  visit('Zach','Kelly Adams','Golden retriever',date===past?2:3,'09:00','Collected','Sensitive skin · own shampoo',date).phone=s.visits[0].phone
  if(date!==past)visit('Archie','Tara Williams','Dachshund',3,'10:00','Collected','None reported',date).phone=s.visits[4].phone
  s.shifts.push({id:uid(),staff:'b',name:'Mia Peters',start:iso('07:45'),end:iso('13:00'),reason:'End of shift'})
  s.entries.push({id:uid(),kind:'Close',amount:30000,at:iso('12:58'),method:'',reason:'',by:'Mia Peters',visit:''})
 }
 s.entries.push({id:uid(),kind:'Float',amount:30000,at:new Date(at(d,'07:55')).toISOString(),method:'',reason:'',by:'Mia Peters',visit:''})
 s.entries.sort((a,b)=>a.at.localeCompare(b.at))
 s.shifts.push({id:uid(),staff:'b',name:'Mia Peters',start:new Date(at(d,local().slice(-5)<'07:45'?local().slice(-5):'07:45')).toISOString()})
 return s
}
export function openingSample(){
 const s=seed()
 s.entries=s.entries.filter(x=>x.at.slice(0,10)!==day())
 s.shifts=s.shifts.filter(x=>x.end)
 for(const v of s.visits)if(v.date===day()){
  v.status='Booked';delete v.checked;delete v.arrival;delete v.done;delete v.reviewed;delete v.products;delete v.groomer
 }
 return s
}
export function fromCache():Diary{
 const current=localStorage.getItem(cache)
 if(current)return JSON.parse(current)
 const first=seed()
 localStorage.setItem(cache,JSON.stringify(first))
 return first
}
