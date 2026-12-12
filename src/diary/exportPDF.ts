import {jsPDF} from 'jspdf'
import {autoTable} from 'jspdf-autotable'
import {monthly,local,stamp,staffRef,responsible,money,plus} from '../../supabase/functions/_shared/diary.ts'
import type {Diary,Entry} from '../../supabase/functions/_shared/diary.ts'

const cash=(v:number)=>money(v).replace(/\s/g,' ')
const period=(m:string)=>new Date(m+'-01T12:00Z').toLocaleDateString('en-GB',{month:'long',year:'numeric'})
const nice=(date:string)=>new Date(date+'T12:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})
const hrs=(n:number)=>Math.floor(n/60)+'h '+String(n%60).padStart(2,'0')+'m'
const printable=(v:string)=>v.replaceAll('→',' to ').replaceAll('•','-').replace(/[\u2000-\u200a\u202f\u00a0]/g,' ').replace(/[\u0000-\u0008\u000b-\u001f]/g,' ')
const gap=(v:number|null)=>v===null?'Open':v===0?'Balanced':cash(Math.abs(v))+(v>0?' over':' short')
type Kind='month'|'day'|'attendance'

export function exportPDF(s:Diary,month:string,kind:Kind,date='',practice=false){
 const signed=s.signed?.[month]
 if(kind==='month'&&!signed)throw Error('Sign off this month first.')
 const data=monthly(s,month)
 const {spent,received,visits,days,team,refunds}=data
 const selected=days.filter(d=>kind!=='day'||d.date===date)
 if(kind==='day'&&!selected.length)throw Error('No trading day.')
 const doc=new jsPDF({unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true})
 const title=kind==='day'?'Daily cash-up':kind==='attendance'?'Staff attendance':'Monthly business report'
 const label=kind==='day'?nice(date)+' '+date.slice(0,4):period(month)
 const status=signed?'Signed off by '+responsible(signed)+' on '+stamp(signed.at).replace('T',' '):'Working copy'
 doc.setProperties({title:title+' | '+label,author:'Groomers Dog Parlour'})
 const green='#175744',ink='#22322f',muted='#576964'
 let y=24
 function text(value:string,x:number,yy:number,size=10,color=ink,weight='normal',align:'left'|'right'='left'){
  doc.setFont('helvetica',weight).setFontSize(size).setTextColor(color).text(printable(value),x,yy,{align})
 }
 function page(){doc.addPage();y=24}
 function room(height:number){if(y+height>277)page()}
 function heading(value:string){room(29);text(value,15,y+5,14,green,'bold');y+=10}
 function note(value:string){
  const lines:string[]=doc.setFont('helvetica','normal').setFontSize(9).splitTextToSize(printable(value),178)
  for(const line of lines){room(5);text(line,15,y+3,9,muted);y+=4.5}
  y+=2
 }
 function table(head:string[],body:string[][],right:number[]=[],widths:number[]=[]){
  if(!body.length){note('No entries for this period.');return}
  room(19)
  autoTable(doc,{startY:y,head:[head],body:body.map(r=>r.map(printable)),theme:'striped',
   styles:{font:'helvetica',fontSize:head[0]==='Time'?8:8.5,textColor:ink,cellPadding:head[0]==='Time'?{top:1,right:1.3,bottom:1,left:1.3}:1.65,overflow:'linebreak',valign:'middle'},
   margin:{left:15,right:15,top:24,bottom:20},headStyles:{fillColor:green,textColor:'#ffffff',fontStyle:'bold'},
   alternateRowStyles:{fillColor:'#f0f6f3'},rowPageBreak:'avoid',
   didParseCell:cell=>{
    if(right.includes(cell.column.index))cell.cell.styles.halign='right'
    if(widths[cell.column.index])cell.cell.styles.cellWidth=widths[cell.column.index]
   },
   didDrawPage:({cursor})=>{if(cursor)y=cursor.y+6}
  })
 }
 function cards(items:[string,string][]){
  room(26)
  const width=184/items.length
  items.forEach(([name,value],i)=>{
   const x=15+width*i
   doc.setFillColor(['#dff2e9','#fceadd','#e4effc','#eee8fb'][i]).roundedRect(x,y,width-4,21,2,2,'F')
   text(name,x+3,y+6,8,muted,'bold')
   text(value,x+3,y+15,value.length>12?10:13,ink,'bold')
  });y+=27
 }
 function totals(entries:Entry[],type:string){return entries.filter(e=>e.kind===type).reduce((a,e)=>a+e.amount,0)}
 function methods(entries:Entry[]){
  table(['Method','Payments','Refunds','Money in','Expenses','After expenses'],['Cash','Card','EFT'].map(m=>{
   const list=entries.filter(e=>e.method===m)
   const paid=totals(list,'Payment'),ref=totals(list,'Refund'),out=totals(list,'Expense')-totals(list,'Return')
   return [m,cash(paid),cash(ref),cash(paid-ref),cash(out),cash(paid-ref-out)]
  }),[1,2,3,4,5])
 }
 text(title,15,y+7,23,ink,'bold')
 y+=12;note(label+'   /   '+status)
 if(kind==='month'){
  cards([['Money in',cash(received)],['Expenses',cash(spent)],['After expenses',cash(received-spent)],['Dogs groomed',String(visits.length)]])
  note('Money in is after refunds. After expenses is the balance of recorded payments, refunds and spending. It excludes unrecorded costs and is not a profit or tax calculation.')
  const prev=monthly(s,plus(month+'-01',-1).slice(0,7))
  const top=days.slice().sort((a,b)=>b.received-a.received)[0]
  const diff=days.filter(x=>x.difference!==0)
  heading('Month at a glance')
  const measures:[string,number,number,boolean][]=[
   ['Trading days',days.length,prev.days.length,false],['Money in',received,prev.received,true],['Refunds',refunds,prev.refunds,true],
   ['Expenses',spent,prev.spent,true],['After expenses',received-spent,prev.received-prev.spent,true],
   ['Dogs groomed',visits.length,prev.visits.length,false],['Picked up',data.pickups,prev.pickups,false],['Delivered',data.deliver,prev.deliver,false]]
  table(['Measure','This month','Previous month','Change'],measures.map(([name,a,b,isCash])=>{
   const str=(n:number)=>isCash?cash(n):String(n)
   return [name,str(a),prev.days.length?str(b):'-',prev.days.length?(a===b?'No change':str(Math.abs(a-b))+(a>b?' higher':' lower')):'-']
  }),[1,2,3])
  if(!prev.days.length)note('No records available for the previous month.')
  else if(!s.signed?.[plus(month+'-01',-1).slice(0,7)])note('Previous month figures are provisional.')
  if(top)note('Highest receipts on '+nice(top.date)+' at '+cash(top.received)+'. Average per trading day was '+cash(Math.round(received/days.length))+'.')
  heading('Payment methods')
  methods(days.flatMap(d=>d.items))
  heading('Items to check')
  note(diff.length?diff.map(x=>nice(x.date)+'  '+gap(x.difference)).join('   /   '):'All recorded tills balanced.')
  if(data.exceptions.length)note(data.exceptions.length+' handovers were approved with a balance or unverified charge. See the daily sheets.')
  const missing=data.expenses.filter(x=>!x.receipt).length
  if(missing)note(missing+' expense entries have no receipt photo. Match them to the original slips.')
  page()
  heading('Daily figures')
  table(['Date','Dogs','Money in','Expenses','After expenses','Till'],days.map(x=>[nice(x.date),String(x.dogs),cash(x.received),cash(x.costs),cash(x.received-x.costs),gap(x.difference)]),[1,2,3,4,5])
  heading('Grooming services')
  const services=new Map<string,number>()
  for(const v of visits)services.set(v.title,(services.get(v.title)||0)+1)
  table(['Service','Dogs groomed'],[...services].map(([name,n])=>[name,String(n)]),[1])
  heading('Expenses by category')
  const cats=new Map<string,number>()
  for(const d of days)for(const e of d.items.filter(x=>x.kind==='Expense')){
   const category=e.category||'Other'
   cats.set(category,(cats.get(category)||0)+e.amount-totals(d.items.filter(t=>t.linked===e.id),'Return'))
  }
  table(['Reason','Spent'],[...cats].map(([k,n])=>[k,cash(n)]),[1])
 }
 if(kind!=='day'){
  if(kind==='month')page()
  heading('Attendance summary')
  note('Times use South African local time. Split shifts add together and count as one day. Hours show completed intervals only. Projected hours are entered by management.')
  table(['Employee','Staff ID','Days in','Worked','Projected','Open shifts'],team.map(x=>[x.name,staffRef(x.id),String(x.days),hrs(x.minutes),x.planned===undefined?'-':hrs(x.planned),String(x.open.length)]),[2,3,4,5])
  for(const x of team){
   if(y>95)page()
   heading(x.name+'   /   '+staffRef(x.id))
   table(['Day','In','Out','Hours','Reason and corrections'],x.rows.map(r=>{
    const notes=s.events.filter(e=>e.action==='Correct shift'&&e.id===r.id).map(e=>stamp(e.at).replace('T',' ')+'  '+responsible(e)+'  '+e.reason+'  '+(e.details||''))
    return [nice(stamp(r.start).slice(0,10)),stamp(r.start).slice(-5),r.end?stamp(r.end).slice(-5):'Open',r.end?hrs(Math.round((Date.parse(r.end)-Date.parse(r.start))/60000)):'-', [r.reason,...notes].filter(Boolean).join('\n')]
   }),[],[26,15,16,21,102])
  }
 }
 if(kind!=='attendance')for(const d of selected){
  if(kind==='month')page()
  heading(nice(d.date)+'   /   '+gap(d.difference))
  cards([['Money in',cash(d.received)],['Expenses',cash(d.costs)],['After expenses',cash(d.received-d.costs)],['Dogs groomed',String(d.dogs)]])
  methods(d.items)
  heading('Till reconciliation')
  table(['Opening float','Cash payments','Cash taken out','Expected','Closing float','Difference'],[[cash(d.opening?.amount||0),cash(d.cash),cash(d.cashSpent-d.returned),cash(d.expected),d.closed?cash(d.closed.amount):'-',gap(d.difference)]],[0,1,2,3,4,5])
  for(const e of d.items.filter(x=>['Float','Close','Reopen'].includes(x.kind)))note(stamp(e.at).slice(-5)+'   '+({Float:'Opened',Close:'Closed',Reopen:'Reopened'}[e.kind as 'Float'|'Close'|'Reopen'])+' by '+responsible(e)+(e.kind!=='Reopen'?'   '+cash(e.amount):'')+(e.reason?'   /   '+e.reason:''))
  for(const v of d.exceptions)note(v.name+' at handover / '+(v.legacy?'Price unverified':cash(Math.abs(v.exception!.balance))+(v.exception!.balance>0?' unpaid':' credit'))+' / '+responsible(v.exception!)+' / '+v.exception!.reason)
  heading('Transactions')
  table(['Time','Type','Service or reason','Recorded by','Amount'],d.transactions.map(e=>{
   const v=s.visits.find(x=>x.id===e.visit)
   const linked=e.linked?d.items.find(x=>x.id===e.linked):null
   const description=[v?v.title+' / '+v.name:'',e.category,e.reason,linked?.reason,e.updatedBy?'Updated by '+e.updatedBy+' '+stamp(e.updatedAt!).replace('T',' '):'',e.kind==='Expense'?(e.receipt?'Receipt on file':'No photo'):''].filter(Boolean).join(' / ')
   return [stamp(e.at).slice(-5),[e.kind==='Return'?'Change':e.kind,e.method].filter(Boolean).join(' '),description,responsible(e),cash(e.amount)]
  }),[4],[15,30,67,43,25])
  if(d.transactions.some(x=>['Discount','Extra'].includes(x.kind)))note('Discounts and extras change a price. Only payments and refunds affect money in.')
 }
 const size=doc.getNumberOfPages()
 for(let i=1;i<=size;i++){
  doc.setPage(i)
  doc.setDrawColor('#d4e2da').line(15,18,195,18).line(15,280,195,280)
  text('GROOMERS    /    DOG PARLOUR',15,13,10,green,'bold')
  text((practice?'SAMPLE    /    ':'')+label,195,13,9,muted,'bold','right')
  text('Private    /    '+title+'    /    '+local().replace('T',' ')+' SAST',15,287,8,muted)
  text(i+' / '+size,195,287,8,green,'bold','right')
 }
 return doc
}
