import {test} from 'node:test'
import assert from 'node:assert/strict'
import {paymentSlip,exportPDF} from '../src/diary/exportPDF.ts'
import {receipts,monthly,at,uid} from '../supabase/functions/_shared/diary.ts'
const date='2026-11-03',month='2026-11'
const s={rev:0,limit:5,notice:30,hours:{},blocks:[],events:[],services:[],visits:[],entries:[],shifts:[],signed:{[month]:{by:'Test',at:new Date(at('2026-12-01')).toISOString()}}}
const by='Test',staff='abcdef1234',time=t=>new Date(at(date,t)).toISOString()
const family=uid()
for(const name of ['Sam','Beau']){
 const visit=uid()
 s.visits.push({id:visit,name,title:'Wash',client:'Test client',status:'Collected',left:time('10:20'),care:'private notes'})
 s.entries.push({id:uid(),by,staff,at:time('10:20'),kind:'Payment',amount:12500,method:'Cash',visit,reason:'Family receipt '+family})
}
s.shifts.push({id:uid(),staff,name:by,start:time('07:00'),end:time('12:00')},{id:uid(),staff,name:by,start:time('12:30'),end:time('17:00')})
s.entries.push({id:uid(),by,staff,at:time('07:10'),amount:10000,kind:'Float',reason:''},{id:uid(),by,staff,at:time('17:00'),amount:35000,kind:'Close',reason:''})
test('Family payments yield one printable receipt with both dogs and no private care instructions',()=>{
 const results=receipts(s,date,'Beau')
 assert.equal(results.length,1)
 assert.equal(results[0].length,2)
 const slip=paymentSlip(s,results[0],true).output()
 assert.match(slip,/R250/)
 assert.match(slip,/Sam/)
 assert.match(slip,/Beau/)
 assert.doesNotMatch(slip,/private notes|Test client/)
})
test('One signed month produces all three reports with a balanced drawer and one split attendance day',()=>{
 const data=monthly(s,month)
 assert.equal(data.received,25000)
 assert.equal(data.days[0].difference,0)
 assert.equal(data.team[0].minutes,570)
 assert.equal(data.team[0].days,1)
 for(const kind of ['attendance','month','day']){
  const doc=exportPDF(s,month,kind,date,true)
  assert.ok(doc.getNumberOfPages()>=(kind==='month'?4:1))
  assert.match(doc.output(),/^%PDF/)
 }
 assert.throws(()=>exportPDF({...s,signed:{}},month,'month'),/Sign off/)
})
