import {useState} from 'react'
import {MemoryRouter} from 'react-router-dom'
import {BookOpen,CalendarDays,ChartColumn,RotateCcw} from 'lucide-react'
import Parlour from './Parlour'
import Choose from '../pages/Choose'
import {fromCache,practiceStaff,restart} from './runtime'
import './work.css'

type View='staff'|'owner'|'customer'
export default function Practice(){
 const [view,select]=useState<View>('staff')
 const [version,update]=useState(0)
 const [reset,ask]=useState(false)
 const s=fromCache()
 const team=practiceStaff().filter(p=>!s.retired?.includes(p.id))
 const person=team.find(p=>s.shifts.some(x=>x.staff===p.id&&!x.end))||team.find(p=>p.id==='b')||team[0]
 function show(next:View){ask(false);select(next);window.scrollTo(0,0)}
 function start(before:boolean){restart(before);update(n=>n+1);show('staff')}
 return <>
 <section className="tourBar" aria-label="Practice controls">
 <div><strong>Practice only</strong><span>Use made-up details. Nothing goes to the shop.</span></div>
 <nav aria-label="Try a view">
 <button aria-pressed={view==='staff'} onClick={()=>show('staff')}><BookOpen/>Staff</button>
 <button aria-pressed={view==='owner'} onClick={()=>show('owner')}><ChartColumn/>Owner</button>
 <button aria-pressed={view==='customer'} onClick={()=>show('customer')}><CalendarDays/>Customer</button>
 <button aria-expanded={reset} onClick={()=>ask(!reset)}><RotateCcw/>Reset</button>
 </nav>
 {view==='staff'&&person&&<b>{person.name} · PIN {person.code}</b>}
 {reset&&<div className="restartTour"><strong>Replace this practice day?</strong><button onClick={()=>start(true)}>Before opening</button><button onClick={()=>start(false)}>Busy day</button><button onClick={()=>ask(false)}>Cancel</button></div>}
 </section>
 {view==='customer'?<div className="overflow-x-hidden bg-slate-50/50"><main className="mx-auto flex min-h-screen max-w-5xl flex-col px-4">
  <MemoryRouter><Choose returnToStaff={()=>show('staff')}/></MemoryRouter>
 </main></div>:
 <Parlour key={view+version} managementToken={view==='owner'?'practice':undefined} manage={()=>show('owner')} lockApp={()=>show('staff')}/>}
 </>
}
