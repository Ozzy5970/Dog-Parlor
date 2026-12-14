import {CheckCircle2,Scissors} from 'lucide-react'
import type {Diary,Dog,Service} from '../../supabase/functions/_shared/diary'
import {money,styles,styleLabel,sizes,menuFor,isPackage} from '../../supabase/functions/_shared/diary'
import {currentSelection,selection} from './menu'
import './customer.css'

type Change=(patch:Partial<Dog>)=>void
export function DogSizes({s,dog,change}:{s:Diary,dog:Dog,change:Change}){
 const selected=currentSelection(s.services,dog)?.items||[]
 return <fieldset><legend>Dog size</legend><div className="dogSizes">
 {sizes.map(size=><button type="button" key={size} aria-pressed={size===dog.size} onClick={()=>{
  if(size!==dog.size)change(selection(s.services,size,selected))
 }}>{size}</button>)}</div></fieldset>
}
export function ServicePicker({s,dog,change}:{s:Diary,dog:Dog,change:Change}){
 const menu=menuFor(s.services,dog.size)
 const packages=menu.filter(isPackage)
 const singles=menu.filter(x=>!isPackage(x))
 const chosen=currentSelection(s.services,dog)
 const items=chosen?.items||[]
 const main=items.find(isPackage)
 const covered=new Set(items.flatMap(x=>x.includes||[]))
 const label=(code:string)=>s.services.find(x=>x.code===code&&[dog.size,'All'].includes(x.size))?.name||({wash:'Wash & blow dry',brush:'Brush out',nails:'Nail trim',ears:'Ear cleaning',glands:'Gland care'} as Record<string,string>)[code]||code
 function choose(next:Service[]){change(selection(s.services,dog.size,next))}
 function toggle(single:Service){
  if(items.includes(single)){choose(items.filter(x=>x!==single));return}
  choose([...items.filter(x=>!single.includes?.includes(x.code||'')),single])
 }
 return <>
 {packages.length>0&&<section><h2><Scissors size={20}/>Grooming packages</h2>
 <div className="cutGrid">{packages.map(x=>{
  const active=x===main
  return <button key={x.id} type="button" aria-pressed={active} onClick={()=>{
   if(active){choose(items.filter(y=>y!==x));return}
   // Keep explicit extras when changing style, except those included in the new package.
   choose([x,...items.filter(y=>!isPackage(y)&&!x.includes?.includes(y.code!)&&!y.includes?.some(k=>x.includes?.includes(k)))])
  }}>
   <span className="length">{styleLabel[styles.indexOf(x.code!)]}{active&&<CheckCircle2 size={18}/>}</span>
   <strong>{x.name}</strong><b className="packageCost">{money(x.price)}</b><span>{x.description}</span>
  </button>
 })}</div></section>}
 <section><div className="between"><h2>Individual services</h2>{items.length>0&&<button type="button" className="clearChoices" onClick={()=>choose([])}>Clear all</button>}</div>
 {main?<p>Included in {main.name} · {main.includes?.map(k=>k==='hair'?'Haircut':label(k)).join(', ')}</p>:<p>Choose any combination. A wash includes brushing.</p>}
 <div className="partGrid">{singles.map(item=>{
  const included=covered.has(item.code!)
  const checked=included||items.includes(item)
  const overlap=!included&&item.includes?.some(k=>main?.includes?.includes(k))
  return <label key={item.id} className={'tick partChoice'+(checked?' picked':'')}>
   <input type="checkbox" disabled={included||overlap} checked={checked} onChange={()=>toggle(item)}/>
   <span>{included&&item.code==='hair'?'Haircut':item.name}{item.description&&!included&&<small>{item.description}</small>}</span>
   <b>{included?'Included':overlap?'Overlaps':money(item.price)}</b>
  </label>
 })}</div></section>
 {!menu.length&&<p role="alert">No services available for this size.</p>}
 {chosen&&<div className="summaryGroom between" aria-live="polite">
  <div><b>{dog.size} dog</b><p>{items.map(x=>x.name).join(' + ')}</p><small>{chosen.mins} min</small></div>
  <strong>{money(chosen.price)}</strong>
 </div>}
 </>
}

export function CustomerGroom({s,dog,change,web}:{s:Diary,dog:Dog,change:Change,web:boolean}){
 return <div className={'customerGroom stack'+(web?'':' workGroom')}>
  <div className="two">
   <label>Breed<input autoComplete="off" required maxLength={70} value={dog.breed} onChange={e=>change({breed:e.target.value})} placeholder="Breed or mixed breed"/></label>
   <label>Coat condition<select required value={dog.coatReport||''} onChange={e=>change({coatReport:e.target.value})}>
    <option value="">Choose coat condition</option><option value="Clear">Tangle-free</option><option value="Some knots">Some knots</option><option value="Matted">Matted areas</option><option value="Unsure">Not sure</option>
   </select></label>
  </div>
  <DogSizes s={s} dog={dog} change={change}/>
  {dog.breed.trim()&&dog.size&&dog.coatReport&&<ServicePicker s={s} dog={dog} change={change}/>}
 </div>
}
