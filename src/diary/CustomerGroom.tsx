import {CheckCircle2,Scissors} from 'lucide-react'
import type {Diary,Dog} from '../../supabase/functions/_shared/diary'
import {money} from '../../supabase/functions/_shared/diary'
import {packages,selection,singles} from './menu'
import './customer.css'
export type Preference={style:string,items:string[]}
export function CustomerGroom({s,dog,choice,change,browse=false}:{s:Diary,dog:Dog,choice:Preference,change:(patch:Partial<Dog>,choice:Preference)=>void,browse?:boolean}){
 const {style,items}=choice
 const ready=dog.breed.trim()&&dog.size&&dog.coatReport
 const service=s.services.find(x=>x.id===dog.service)
 function choose(style:string,items:string[],size=dog.size){
  change({size,...selection(s.services,size,style,items)},{style,items})
 }
 function toggle(item:string){
  let next=items.includes(item)?items.filter(x=>x!==item):[...items,item]
  if(item==='Wash & blow dry'){
   if(next.includes(item)&&!next.includes('Brush'))next.push('Brush')
   if(!next.includes(item))next=next.filter(x=>x!=='Brush')
  }
  if(item==='Brush'&&!next.includes(item))next=next.filter(x=>x!=='Wash & blow dry')
  choose(next.includes('Haircut')?style:'',next)
 }
 return <div className="customerGroom stack">
  <div className="two">
   <label>Breed<input autoComplete="off" required maxLength={70} value={dog.breed} onChange={e=>change({breed:e.target.value},choice)} placeholder="Breed or mixed breed"/></label>
   <label>Coat condition<select required value={dog.coatReport||''} onChange={e=>change({coatReport:e.target.value},choice)}>
    <option value="">Choose coat condition</option><option value="Clear">Tangle-free</option><option value="Some knots">Some knots</option><option value="Matted">Matted areas</option><option value="Unsure">Not sure</option>
   </select></label>
  </div>
  <fieldset><legend>Dog size</legend><div className="dogSizes">
  {['Small','Medium','Large'].map(size=><button type="button" key={size} aria-pressed={size===dog.size} onClick={()=>choose(style,items,size)}>{size}</button>)}</div></fieldset>
  {ready&&<>
   <section><h2><Scissors size={20}/>Full groom</h2>
   <p>Choose a style to include a haircut, wash, blow dry, brush and nail trim.</p>
   <div className="cutGrid">{packages.map(x=><button key={x.name} type="button" aria-pressed={style===x.name&&items.length===singles.length} onClick={()=>choose(x.name,[...singles])}>
    <span className="length">{x.length}{style===x.name&&items.length===singles.length&&<CheckCircle2 size={18}/>}</span>
    <strong>{x.name}</strong><span>{x.description}</span>
   </button>)}</div></section>
   <section><div className="between"><h2>Individual services</h2>{items.length>0&&<button type="button" className="clearChoices" onClick={()=>choose('',[])}>Clear all</button>}</div>
   <p>Tick just what you need. A wash includes brushing.</p>
   <div className="partGrid">{singles.map(item=><label key={item} className="tick"><input type="checkbox" checked={items.includes(item)} onChange={()=>toggle(item)}/>{item}</label>)}</div></section>
   {items.length>0&&<div className="summaryGroom" aria-live="polite">
    <b>{dog.size} dog{style?' · '+style:''}</b><p>{items.join(' + ')}</p>
    {!browse&&(service?<strong>{money(service.price)}</strong>:<p role="status">Please contact reception for this combination. It has no confirmed price yet.</p>)}
   </div>}
  </>}
 </div>
}
