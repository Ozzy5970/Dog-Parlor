import {day,plus,at,uid,local,report,quote} from '../../supabase/functions/_shared/diary'
import type {Diary,Visit,Actor} from '../../supabase/functions/_shared/diary'
export const demo=import.meta.env.VITE_REHEARSAL==='yes'
export const guest:Actor={id:'web',name:'Online',role:'public'}
export const people:Actor[]=[{id:'a',name:'Sam Jacobs',role:'owner'},{id:'b',name:'Mia Peters',role:'staff'},{id:'c',name:'Leah Adams',role:'staff'},{id:'d',name:'Theo Daniels',role:'staff'},{id:'e',name:'Nandi Jacobs',role:'staff'}]
const codes=['1042','2386','3725','5831','6947']
// Rehearsal only. Real owner access is verified by Supabase Auth.
export async function checkDemoPassword(password:string){
 if(!demo||!password)return false
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(password))
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')==='0d16c8e59a2d050c106e30bf3e2183c22bd594dbcd2f17067ad44a08bc457bb9'
}
const teamKey='groomers:practice:staff:v5'
type PracticeEmployee={id:string,name:string,code:string}
export function practiceStaff():PracticeEmployee[]{
 const value=localStorage.getItem(teamKey)
 return value?JSON.parse(value):people.map((p,i)=>({id:p.id,name:p.name,code:codes[i]}))
}
export function savePracticeStaff(id:string,name:string,code:string){
 const team=practiceStaff()
 if(!demo||!name.trim()||!/^\d{4}$/.test(code)||team.some(x=>x.code===code&&x.id!==id))throw Error('Use a unique four-digit practice code.')
 if(id&&!team.some(x=>x.id===id))throw Error('Select an employee.')
 const next=[...team.filter(x=>x.id!==id),{id:id||uid(),name,code}]
 localStorage.setItem(teamKey,JSON.stringify(next))
 return next
}
export function operator(code:string){
 const person=practiceStaff().find(x=>x.code===code)
 if(!person)throw Error('Incorrect code.')
 return {id:person.id,name:person.name,role:'staff' as const}
}
export const cache='groomers:rehearsal:v8'
export function seed():Diary{
 const d=day(),tomorrow=plus(d,new Date(d).getUTCDay()===6?2:1)
 const hours=['08:00','17:00']
 const s:Diary={rev:0,requiresOpening:true,limit:5,notice:30,advance:60,interval:30,paused:false,wa:'',blocks:[],events:[],entries:[],visits:[],shifts:[],
 hours:{1:hours,2:hours,3:hours,4:hours,5:hours,6:['08:00','13:00']},
 services:[['Small dog full groom',350,90,'Small'],['Medium dog full groom',450,120,'Medium'],['Large dog full groom',550,150,'Large'],['Wash & blow dry',250,60,'All'],['Nail clipping',80,20,'All']].map(([name,price,mins,size],i)=>({name:String(name),price:Number(price)*100,mins:Number(mins),id:String(i),size:String(size),active:true}))}
 s.supplies=[{id:uid(),item:'Sensitive shampoo',quantity:'2 bottles',by:'Mia Peters',at:new Date(at(plus(d,-1),'11:00')).toISOString()}]
 function visit(name:string,client:string,breed:string,svc:number,time:string,status:Visit['status'],care='None reported',date=d){
  const z=s.services[svc],id=uid(),taken=['Ready','Here','Collected'].includes(status)
  const earlier=new Date(at(date,time)).toISOString()
  const v:Visit={id,pet:name,group:id,name,client,breed,price:z.price,service:z.id,title:z.name,mins:z.mins,care,phone:'000 000 000'+s.visits.length,email:'',date,time,status,cut:svc<3?'Trim & tidy':'',size:z.size==='All'?'Small':z.size,note:'',address:'',transport:'None',created:new Date().toISOString(),arrival:taken?earlier:undefined,checked:taken}
  v.coatReport='Clear';v.behaviour='Friendly'
  v.breakdown=quote(s,z,v).lines
  s.visits.push(v)
  if(status==='Ready'||status==='Collected'){v.done='Tidy feet, short body, long ears';v.products='Sensitive shampoo';v.groomer='Mia Peters';v.reviewed='Mia Peters'
  s.entries.push({id:uid(),kind:'Payment',amount:z.price,at:earlier,method:'Card',reason:'',by:'Mia Peters',visit:id})}
  if(status==='Collected')v.left=new Date(at(date,time)+5400000).toISOString()
  return v
 }
 visit('Zach','Kelly Adams','Golden retriever',2,'08:00','Here','Sensitive skin · own shampoo').note='Please leave his tail fluffy.'
 visit('Bella','Nadia Jacobs','Toy poodle',0,'08:00','Ready').readyAt=new Date(at(d,'09:20')).toISOString()
 visit('Milo','Luke Daniels','Jack Russell',3,'08:30','Here')
 visit('Luna','Megan Peters','Spaniel',1,'09:30','Booked','Nervous around dryers')
 visit('Archie','Tara Williams','Dachshund',3,'10:00','Booked')
 visit('Daisy','Chloe Daniels','Maltese',0,'10:30','Booked')
 visit('Toby','Neil Smith','Border collie',4,'11:00','Booked')
 visit('Ollie','Anika Naidoo','Labrador',2,'08:30','Request','None reported',tomorrow)
 visit('Poppy','Ben Jacobs','Maltese',0,'10:00','Request','Unknown',tomorrow)
 s.visits[2].behaviour='Caution';s.visits[3].behaviour='Nervous';s.visits[3].coatReport='Some knots'
 s.visits[7].callback='yes';s.visits[8].behaviour='Unsure'
 // Entirely fictional, repeatable shop days. All reports read these underlying records.
 const previous=plus(d.slice(0,7)+'-01',-1).slice(0,7)+'-01'
 const first=plus(previous,-1).slice(0,7)+'-01'
 const names=['Lola','Winston','Nova','Charlie','Teddy','Biscuit','Penny','Coco','Scout','Duke','Ruby','Birdie','Pepper','Archie','Lucky','Shadow','Zola','Zach','Jasper','Finn']
 const breeds=['Maltese','Spaniel','Labrador','Poodle','Dachshund','Jack Russell']
 const clients=['Jo Adams','Maya Daniels','Tara Smith','Jade Jacobs','Noah Meyer','Eli Peters','Jamie Brown','Ava Hart']
 const clock=(minutes:number)=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')
 let n=0
 for(let date=first;date<=d;date=plus(date,1)){
  const dow=new Date(date).getUTCDay()
  if(!dow)continue
  const sat=dow===6,iso=(t:string)=>new Date(at(date,t)).toISOString()
  if(date===previous)n=0
  n++
  const team=people.filter((_,i)=>i===1||((n+i)%5!==0&&(!sat||(i+n)%4!==0)))
  if(date>=d)continue
  const opener=people[1]
  const close=sat?780:1020
  for(const p of team){
   const early=n%7===0&&p.id==='c',late=n%5===0&&p.id==='a'
   const start=p.id==='b'?465:480+(n+people.indexOf(p))%8
   s.shifts.push({id:uid(),staff:p.id,name:p.name,start:iso(clock(start)),end:iso(clock(close+(p.id==='b'?12:early?-90:late?45:0))),reason:early?'Leaving early · appointment':late?'Stayed for a late collection':'End of shift'})
  }
  s.entries.push({id:uid(),kind:'Float',amount:30000,at:iso('07:50'),method:'',reason:'',by:opener.name,visit:''})
  const dogs=(sat?6+n%3:10+n*7%6)-(date<previous?1:0)
  for(let i=0;i<dogs;i++){
   const svc=(n+i*3)%7<3?3:(n+i)%9===0?4:(n+i)%3
   const start=Math.min(480+Math.floor(i/2)*60,close-s.services[svc].mins-15)
   const ix=(n*3+i)%names.length
   const who=team[(n+i)%team.length]
   const v=visit(names[ix],clients[(i+n)%clients.length],breeds[(ix+i)%breeds.length],svc,clock(start),'Collected','None reported',date)
   v.created=iso('07:50');v.phone='000'+String(1000000+s.visits.length)
   v.groomer=who.name;v.reviewed=who.name;v.readyAt=iso(clock(start+v.mins));v.left=iso(clock(start+v.mins+10))
   v.transport=i%6===2?'Deliver':'None';v.collector=v.client
   v.cut=svc<3?i%2?'Summer cut':'Trim & tidy':''
   v.done=v.cut||v.title;v.breakdown=quote(s,s.services[svc],v).lines;v.workItems=v.breakdown.slice(1).map(x=>x.name)
   if(v.cut)v.workItems.push(v.cut)
   if(v.cut==='Summer cut')v.workItems.push('Blade #7')
   v.coat=i%6===0?'Some knots':'Clear';v.temper=i%8===0?'Nervous':'Friendly'
   const e=s.entries.at(-1)!
   e.method=['Card','Cash','Card','EFT','Cash'][(i+n)%5];e.staff=opener.id;e.at=iso(clock(start+v.mins))
   s.events.push({id:v.id,action:'Groom',by:who.name,staff:who.id,at:e.at,reason:'',details:v.name+' · '+v.done})
  }
  const cost=[['Grooming supplies','Shampoo','Card',385],['Fuel & transport','Delivery fuel','EFT',250],['Cleaning','Disinfectant','Cash',94],['Stationery','Receipt books','Cash',59],['Equipment & repairs','Dryer service','EFT',650]]
  for(let i=0;i<(n%3===0?2:1);i++){
   const [category,reason,method,amount]=cost[(n+i)%cost.length]
   s.entries.push({id:uid(),kind:'Expense',category:String(category),amount:Number(amount)*100,method:String(method),reason:String(reason),at:iso(clock(580+i*90)),staff:opener.id,by:opener.name,visit:'',settled:true})
   if(category==='Grooming supplies')s.supplies!.push({id:uid(),item:'Shampoo',quantity:'2 bottles',at:iso('08:00'),by:opener.name,bought:iso(clock(580+i*90)),completedBy:opener.name,completedStaff:opener.id,expense:s.entries.at(-1)!.id})
  }
  const diff=Number(date.slice(-2))===4?-2000:0
  s.entries.push({id:uid(),kind:'Close',amount:report(s,date).expected+diff,at:iso(clock(close+7)),method:'',reason:diff?'Recounted twice. Check change.':'',by:opener.name,staff:opener.id,visit:''})
 }
 s.entries.push({id:uid(),kind:'Float',amount:30000,at:new Date(at(d,'07:55')).toISOString(),method:'',reason:'',by:'Mia Peters',visit:''})
 s.entries.push({id:uid(),kind:'Expense',category:'Cleaning',amount:8500,method:'Card',reason:'Laundry liquid',at:new Date(at(d,'09:30')).toISOString(),by:'Mia Peters',staff:'b',visit:''})
 s.entries.sort((a,b)=>a.at.localeCompare(b.at))
 s.shifts.push({id:uid(),staff:'b',name:'Mia Peters',start:new Date(at(d,local().slice(-5)<'07:45'?local().slice(-5):'07:45')).toISOString()})
 for(const entry of s.entries)entry.staff??='b'
 return s
}
export function openingSample(){
 const s=seed()
 s.entries=s.entries.filter(x=>day(Date.parse(x.at))!==day())
 s.shifts=s.shifts.filter(x=>x.end)
 for(const v of s.visits)if(v.date===day()){
  v.status='Booked';delete v.checked;delete v.arrival;delete v.done;delete v.readyAt;delete v.reviewed;delete v.products;delete v.groomer
 }
 for(const entry of s.entries)entry.staff??='b'
 return s
}
export function fromCache():Diary{
 const current=localStorage.getItem(cache)
 if(current)return JSON.parse(current)
 const first=seed()
 localStorage.setItem(cache,JSON.stringify(first))
 return first
}
