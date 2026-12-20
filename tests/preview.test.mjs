import {test} from 'node:test'
import assert from 'node:assert/strict'
import {apply,day,report,starterMenu,uid} from '../supabase/functions/_shared/diary.ts'
import {createPreview} from '../src/diary/preview.ts'

test('Staff preview uses a separate menu and starts a fresh shift and till on every entry',()=>{
 const menu=starterMenu()
 const {state,staff,pin}=createPreview(menu)
 assert.equal(staff.role,'staff')
 assert.match(pin,/^[0-9]{4}$/)
 assert.deepEqual(state.services,menu)
 assert.notEqual(state.services[0],menu[0])
 assert.equal(state.visits.find(x=>x.status==='Here').breakdown[0].amount,state.visits.find(x=>x.status==='Here').price)
 const start=apply(state,staff,{action:'Clock',key:uid(),fields:{direction:'in'}})
 const opened=apply(start,staff,{action:'Float',key:uid(),fields:{amount:'300'}})
 assert.equal(report(opened,day()).opening.amount,30000)
 const next=createPreview(menu)
 assert.equal(next.state.shifts.length,0)
 assert.equal(report(next.state,day()).items.length,0)
 assert.equal(next.state.visits.filter(x=>x.status==="Collected").length,6)
 assert.notEqual(next.staff.id,staff.id)
})
test('A missing or retired menu cannot stop the owner from opening the staff preview',()=>{
 for(const services of [[],starterMenu().map(x=>({...x,archived:true}))]){
  const {state}=createPreview(services)
  assert.ok(state.visits.every(v=>state.services.some(x=>x.id===v.service&&x.active&&!x.archived)))
 }
})

test('A returning dog keeps the same client, previous grooms and paid receipts',()=>{
 const {state}=createPreview(starterMenu())
 const active=state.visits.find(x=>x.status==='Here')
 const previous=state.visits.filter(x=>x.pet===active.pet&&x.status==='Collected')
 assert.equal(previous.length,2)
 for(const visit of previous){
  assert.equal(visit.client,active.client)
  assert.equal(state.entries.find(e=>e.visit===visit.id).amount,visit.price)
 }
})
