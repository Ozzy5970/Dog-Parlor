import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {monthly,day,plus,report,total,stamp,at,apply,publicView,menuFor,serviceSet,serviceIds,starterMenu,quote,planIds,options,uid} from '../supabase/functions/_shared/diary.ts'
import {selection,currentSelection} from '../src/diary/menu.ts'
const moduleURL=new URL('../src/diary/sample.ts',import.meta.url)
const src=stripTypeScriptTypes(readFileSync(moduleURL,'utf8')).replace('../../supabase/functions/_shared/diary',new URL('../supabase/functions/_shared/diary.ts',import.meta.url).href).replace('import.meta.env.VITE_REHEARSAL',"'yes'")
const {seed,openingSample}=await import("data:text/javascript,"+encodeURIComponent(src))
const s=seed()
const menu=starterMenu()
const by=(id)=>menu.find(x=>x.id===id)
const owner={id:'admin',role:'owner',name:'Owner'}
const tomorrow=plus(day(),1)
const shop={...s,services:menu,visits:[],entries:[],shifts:[],requiresOpening:true,hours:Object.fromEntries(Array.from({length:7},(_,i)=>[i,['08:00','17:00']]))}
const booking=(d,amount='35000')=>({action:'Book',key:uid(),dogs:[{name:'Ziggy',breed:'Mixed',care:'Unknown',note:'',behaviour:'Friendly',coatReport:'Clear',pet:'',...d}],fields:{date:tomorrow,time:'08:00',client:'Demo client',phone:'0000000000',transport:'None',estimate:amount}})
const serviceEdit=(x,fields={})=>({action:'Service',key:uid(),id:x.id,fields:{name:x.name,description:x.description,size:x.size,mins:String(x.mins),price:String(x.price/100),active:'yes',includes:x.includes.join(','),...fields}})
test('Four packages and six individual options per size, priced once on both channels',()=>{
 for(const size of ['Small','Medium','Large']){
  const list=menuFor(menu,size)
  assert.equal(list.length,10)
  for(const x of list){
   const d=selection(menu,size,[x])
   const q=currentSelection(menu,d)
   assert.equal(q.price,x.price)
   assert.equal(q.mins,x.mins)
   const cmd=booking(d,String(x.price))
   const visit=apply(shop,owner,cmd).visits[0]
   const web=apply(shop,{role:'public',name:'Web',id:''},{...cmd,action:'Request'}).visits[0]
   assert.equal(web.price,visit.price)
   assert.equal(web.mins,visit.mins)
   assert.equal(web.status,'Request')
   assert.equal(visit.breakdown.reduce((n,b)=>n+b.amount,0),x.price)
   if(x.includes.includes('hair')){
    const plan=options(shop).filter(t=>planIds(shop,d).includes(t.id)).map(t=>t.name)
    for(const task of ['Wash & blow dry','Brush','Nails','Clean ears'])assert.ok(plan.includes(task))
    assert.ok(!plan.includes('Glands'))
   }
  }
 }
})
test('Menus follow size, never silently drop extras, and block duplicates or ineligible combinations',()=>{
 const d=selection(menu,'Medium',[by('summer-small'),by('glands-all')])
 assert.deepEqual(serviceIds(d),['summer-medium','glands-all'])
 assert.equal(currentSelection(menu,d).price,54000)
 assert.equal(currentSelection(menu,d).mins,135)
 assert.equal(selection(menu.filter(x=>x.id!=='summer-large'),'Large',[by('summer-small')]).service,'')
 for(const ids of [['summer-small','nails-all'],['hair-small','summer-small'],['wash-large','brush-large'],['wash-small','hair-large'],['ears-all','ears-all'],['missing']])assert.throws(()=>serviceSet(menu,ids))
 const combo=selection(menu,'Medium',[by('wash-medium'),by('nails-all')])
 assert.equal(quote(shop,by('wash-medium'),combo).price,31000)
 assert.throws(()=>apply(shop,owner,booking({...d,size:'Small'},'54000')))
 assert.throws(()=>apply(shop,owner,booking(d)))
 assert.throws(()=>apply(shop,owner,booking({...d,addOns:'nails-all'},'53000')))
})
test('Edits change future estimates and descriptions while previous amounts and timings stay fixed',()=>{
 const old=by('summer-small'),pick=selection(menu,'Small',[old])
 const before=apply(shop,owner,booking(pick))
 const changed=apply(before,owner,serviceEdit(old,{name:'Short groom',description:'Very short',price:'395,50',mins:'100',includes:'hair,wash,brush,nails'}))
 assert.equal(changed.visits[0].price,35000)
 assert.equal(changed.visits[0].title,'Summer cut')
 assert.equal(changed.visits[0].mins,90)
 assert.ok(changed.visits[0].breakdown.some(x=>x.name==='Clean ears'))
 const updated=publicView(changed).services.find(x=>x.code==='summer')
 assert.equal(updated.description,'Very short')
 assert.equal(updated.name,'Short groom')
 assert.equal(updated.price,39550)
 assert.equal(updated.mins,100)
 assert.ok(!updated.includes.includes('ears'))
 assert.throws(()=>apply(changed,owner,booking(pick)),/Prices changed/)
 assert.throws(()=>apply(shop,owner,serviceEdit(old,{includes:'hair,wash'})))
 assert.throws(()=>apply(shop,{role:'staff'},serviceEdit(old)))
 assert.ok(publicView({...changed,launchLocked:true}).services.every(x=>x.price===0))
})
test('Fresh data spans two months with reconcilable sales and explained cash differences',()=>{
 const last=plus(day().slice(0,7)+'-01',-1).slice(0,7),current=day().slice(0,7)
 assert.ok(s.visits.every(v=>v.date.slice(0,7)>=last))
 for(const m of [last,current]){
  const data=monthly(s,m)
  const entries=s.entries.filter(x=>stamp(x.at).startsWith(m))
  assert.equal(data.received,entries.filter(x=>x.kind==='Payment').reduce((acc,x)=>acc+x.amount,0))
  assert.equal(data.spent,entries.filter(x=>x.kind==='Expense').reduce((acc,x)=>acc+x.amount,0))
  for(const close of entries.filter(x=>x.kind==='Close')){
   const date=day(Date.parse(close.at))
   assert.ok(report(s,date).expected===close.amount||close.reason)
   assert.ok(!entries.some(x=>stamp(x.at).startsWith(date)&&x.at>close.at))
  }
  console.log(m,data.visits.length,data.received,data.spent,entries.filter(x=>x.kind==='Close').length)
 }
 for(const v of s.visits.filter(x=>x.status==='Collected')){
  assert.equal(total(s,v).due,0)
  assert.ok(Date.parse(v.readyAt)>=at(v.date,v.time))
 }
 const opening=openingSample()
 assert.ok(!opening.shifts.some(x=>!x.end))
 assert.equal(report(opening,day()).items.length,0)
})

import {practiceDay,cleanOpening} from '../src/diary/tour.ts'
test('Shared practice day has an open shop, returning clients, real menu packages and a clean reset',()=>{
 const shop=practiceDay(seed())
 const today=day()
 const recent=shop.visits.filter(v=>v.date>=today)
 assert.ok(recent.some(x=>x.status==='Request'))
 assert.ok(recent.some(x=>x.status==='Ready'))
 assert.ok(shop.hours[new Date(today).getUTCDay()])
 const juno=recent.find(x=>x.name==='Juno')
 assert.ok(shop.visits.some(v=>v.pet===juno.pet&&v.status==='Collected'&&v.client===juno.client))
 for(const v of recent){
  const service=shop.services.find(x=>x.active&&x.id===v.service)
  assert.equal(v.price,service.price)
  if(v.status==='Ready')assert.equal(total(shop,v).due,0)
 }
 const past=shop.entries.filter(x=>stamp(x.at).slice(0,10)<today)
 cleanOpening(shop)
 assert.deepEqual(shop.entries,past)
 assert.equal(shop.shifts.filter(x=>!x.end).length,0)
 assert.equal(report(shop,today).items.length,0)
 assert.ok(!shop.visits.some(x=>['Ready','Here'].includes(x.status)))
})
