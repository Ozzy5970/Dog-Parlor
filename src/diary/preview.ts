import {addHistory} from './tour.ts'
import {day,plus,uid,starterMenu,isPackage,quote} from '../../supabase/functions/_shared/diary.ts'
import type {Actor,Diary,Service,Visit} from '../../supabase/functions/_shared/diary.ts'

// Pass in the menu only. Every other record is fictional and dies with this view.
export function createPreview(menu:Service[]){
 const services=structuredClone(menu.some(x=>x.active&&!x.archived)?menu:starterMenu())
 const staff:Actor={id:uid(),name:'Sample groomer',role:'staff'}
 const pin=String(1000+crypto.getRandomValues(new Uint16Array(1))[0]%9000)
 const state:Diary={
  services,visits:[],shifts:[],events:[],entries:[],blocks:[],rev:0,requiresOpening:true,
  limit:5,interval:15,notice:30,advance:60,paused:false,wa:'',
  hours:Object.fromEntries(Array.from({length:7},(_,i)=>[i,['08:00','17:00']]))
 }
 const available=services.filter(x=>x.active&&!x.archived)
 function visit(name:string,breed:string,size:string,code:string,time:string,status:Visit['status']){
  const item=available.find(x=>x.code===code&&x.size===size)??available.find(x=>x.size===size)??available[0]
  const created=new Date().toISOString()
  const arrived=status==='Here'||status==='Ready'
  const sample:Visit={
   id:uid(),group:uid(),pet:uid(),client:'Sample customer '+(state.visits.length+1),phone:'000000000'+state.visits.length,email:'',
   name,breed,size:item.size==='All'?size:item.size,service:item.id,cut:isPackage(item)?item.name:item.code==='hair'?'Discuss with groomer':'No cut',title:item.name,mins:item.mins,
   price:item.price,date:status==='Request'?plus(day(),1):day(),time,status,created,checked:arrived,
   arrival:arrived?created:undefined,readyAt:status==='Ready'?created:undefined,
   transport:'None',address:'',care:status==='Booked'?'Sensitive skin':'None reported',
   behaviour:'Friendly',coatReport:'Clear',note:''
  }
  if(item.code)sample.breakdown=quote(state,item,sample).lines
  state.visits.push(sample)
 }
 visit('Poppy','Yorkie','Small','summer','08:00','Ready')
 visit('Ollie','Spaniel','Medium','tidy','09:00','Here')
 visit('Luna','Labrador','Large','wash','11:30','Booked')
 visit('Biscuit','Maltese','Small','trim','10:15','Request')
 const clients=['Ivy Fortuin','Devon Jacobs','Mila Adams','Kyle Daniels']
 state.visits.forEach((v,i)=>{v.client=clients[i];v.phone='000210000'+i})
 for(const dog of state.visits.slice(0,3)){
  addHistory(state,dog,12)
  addHistory(state,dog,42)
 }
 return {state,pin,staff}
}
