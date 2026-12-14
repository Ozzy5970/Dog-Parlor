import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {monthly,day,plus,report,total,stamp,at} from '../supabase/functions/_shared/diary.ts'
import {selection,packages,singles} from '../src/diary/menu.ts'
const moduleURL=new URL('../src/diary/sample.ts',import.meta.url)
const src=stripTypeScriptTypes(readFileSync(moduleURL,'utf8')).replace('../../supabase/functions/_shared/diary',new URL('../supabase/functions/_shared/diary.ts',import.meta.url).href).replace('import.meta.env.VITE_REHEARSAL',"'yes'")
const {seed,openingSample}=await import("data:text/javascript,"+encodeURIComponent(src))
const s=seed()
test('Each length maps to the selected size, without billing individual inclusions twice',()=>{
 for(const {name} of packages)for(const [i,size] of ['Small','Medium','Large'].entries()){
  assert.deepEqual(selection(s.services,size,name,[...singles]),{service:String(i),cut:name})
 }
 assert.deepEqual(selection(s.services,'Medium','Summer cut',['Nail clipping']),{service:'4',cut:'No cut'})
 assert.equal(selection(s.services,'Medium','',['Haircut']).service,'6')
 assert.equal(selection(s.services,'Small','',['Wash & blow dry','Brush']).service,'3')
 assert.equal(selection(s.services,'Small','',['Brush','Nail clipping']).service,'')
 assert.equal(selection(s.services.filter(x=>x.name!=='Haircut only'),'Medium','',['Haircut']).service,'')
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
