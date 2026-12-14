import {useState} from 'react'
import {Dog as Pup} from 'lucide-react'
import type {Visit,Dog,Diary} from '../../supabase/functions/_shared/diary'
import {options,preset,planIds} from '../../supabase/functions/_shared/diary'

const manners=['Friendly','Nervous','Caution','Unsure']
const coats=['Clear','Some knots','Matted','Unsure']
const language=['Comfortable with grooming','Nervous or sensitive','Needs extra handling care','Not sure yet']
const texture=['Tangle-free','Some tangles','Matted areas','Not sure yet']
export function Manner({value,compact=false}:{value?:string,compact?:boolean}){
 if(!value&&!compact)return null
 const kind=value==='Friendly'||value==='Relaxed'?'friendly':value==='Caution'?'caution':value==='Nervous'?'nervous':'unknown'
 if(compact){
  const label=kind==='unknown'?'Temperament to confirm':value
  return <span className={'dogMood '+kind} role="img" title={label} aria-label={label}><Pup aria-hidden="true" strokeWidth={2.5}/></span>
 }
 return <span className={'manner '+kind}><Pup size={17}/>{value}</span>
}
export function Questions({dog,change,online=false,hasCoat=false}:{dog:Dog,hasCoat?:boolean,online?:boolean,change?:(patch:Partial<Dog>)=>void}){
 return <>
 <div className="two">
 {!online&&!hasCoat&&<label>Coat condition<select name="coatReport" value={change?dog.coatReport||'':undefined} defaultValue={change?undefined:dog.coatReport||''} required={!!change} onChange={e=>change?.({coatReport:e.target.value})}>
 <option value="">Select coat condition</option>{coats.map((x,i)=><option key={x} value={x}>{texture[i]}</option>)}</select></label>}
 <label>How is your dog with grooming?<select name="behaviour" value={change?dog.behaviour||'':undefined} defaultValue={change?undefined:dog.behaviour||''} required={!!change} onChange={e=>change?.({behaviour:e.target.value})}><option value="">Select temperament</option>{manners.map((x,i)=><option value={x} key={x}>{language[i]}</option>)}</select></label>
 </div>
 {change?online&&<label className="tick"><input type="checkbox" checked={dog.callback==='yes'} onChange={e=>change({callback:e.target.checked?'yes':''})}/>Please call me to discuss the cut</label>:<label>Call about the cut<select name="callback" defaultValue={dog.callback||''}><option value="">No call needed</option><option value="yes">Call requested</option></select></label>}
 </>
}

export function Sheet({v,s}:{v:Visit,s:Diary}){
 const all=options(s)
 const sv=s.services.find(x=>x.id===v.service)
 const defaults=v.breakdown?.slice(1).map(x=>x.name)??(sv?all.filter(x=>preset(s,sv,v.cut).includes(x.id)).map(x=>x.name):[])
 const cutName=({'Typical breed groom':'Breed groom','Discuss with groomer':'Discuss cut'} as Record<string,string>)[v.cut]||v.cut
 const initial=v.plan?v.plan.split('|'):v.workItems||[...defaults,cutName]
 const [checked,set]=useState(()=>new Set(initial.filter(x=>!x.startsWith('Blade')&&all.some(y=>y.name===x))))
 const [blade,choose]=useState(()=>initial.find(x=>x.startsWith('Blade'))||'')
 const items=(names:string[])=>names.map(name=>{
  const item=all.find(x=>x.name===name)
  return item?<label className="tick" key={item.id}><input type="checkbox" name={'finish_'+item.id} value={name} checked={checked.has(name)} onChange={e=>{
   const next=new Set(checked)
   if(e.target.checked)next.add(name);else next.delete(name)
   set(next)
  }}/>{name==='Body clip'?'Trim body':name==='Breed groom'?'Typical breed groom':name}</label>:null
 })
 return <>
 <div className="two"><label>Coat<select name="coat" defaultValue={v.coat||v.coatReport||'Unsure'}>{coats.map((x,i)=><option key={x} value={x}>{texture[i]}</option>)}</select></label>
 <label>Temperament<select name="temper" defaultValue={v.temper||v.behaviour||'Unsure'}>{manners.map(x=><option key={x}>{x}</option>)}</select></label></div>
 <details className="worksheet"><summary>Grooming sheet · {checked.size+(blade?1:0)} selected</summary>
 <div className="stack">
 {items(['Trim & tidy'])}
 <div className="optionGrid">{items(['Body clip','Trim feet','Trim face','Clean under tail','Clean shave face','Shave tummy'])}</div>
 <b>Cut</b><div className="optionGrid">{items(['Scissor cut all over','Puffy legs','Breed groom','Thin out','Discuss cut','Summer cut'])}</div>
 <label>Blade<select name="finish_blade" value={blade} onChange={e=>choose(e.target.value)}><option value="">None recorded</option>{['Blade #3','Blade 3/4','Blade #4','Blade #5','Blade #7'].map(x=><option key={x}>{x}</option>)}</select></label>
 {blade==='Blade #7'&&<label>Finish<select name="clipFinish" defaultValue={v.cut==='Summer cut'?'Summer cut':''}><option value="">Select finish</option><option>Very short</option><option>Shaved</option><option>Summer cut</option></select></label>}
 <b>Wash & care</b><div className="optionGrid">{items(['Wash & blow dry','Brush','Nails','Glands','Clean ears','Dip','Special shampoo'])}</div>
 <label>Products or other notes<textarea name="products"/></label>
 </div></details>
 </>
}

export function Plan({dog,s,change}:{dog:Dog,s:Diary,change?:(x:Partial<Dog>)=>void}){
 const all=options(s),sv=s.services.find(x=>x.id===dog.service)
 const [edited,set]=useState(dog.plan)
 if(!sv)return null
 const plan=change?dog.plan:edited
 const snapshot=(dog as Partial<Visit>).breakdown
 const included=snapshot?all.filter(item=>snapshot.some(line=>line.name===item.name)).map(x=>x.id):planIds(s,dog)
 const selected=plan?plan.split('|').filter(x=>x!=='-'):all.filter(x=>included.includes(x.id)||x.name===dog.cut||dog.cut==='Typical breed groom'&&x.name==='Breed groom').map(x=>x.name)
 const save=(names:string[])=>{
  const value=names.join('|')||'-'
  if(change)change({plan:value});else set(value)
 }
 const blade=selected.find(x=>x.startsWith('Blade'))||''
 return <details className="worksheet"><summary>Plan the groom</summary>
 {!change&&edited!==undefined&&<input type="hidden" name="plan" value={edited}/>}
 <div className="stack">
 <small>Included tasks are selected. Changes here leave the package price unchanged.</small>
 <label>Blade<select value={blade} onChange={e=>save([...selected.filter(x=>!x.startsWith('Blade')),e.target.value].filter(Boolean))}>
 <option value="">Decide during grooming</option>
 {all.filter(x=>x.name.startsWith('Blade')).map(x=><option key={x.id}>{x.name}</option>)}</select></label>
 <div className="optionGrid">{all.filter(x=>!x.name.startsWith('Blade')).map(x=><label className="tick" key={x.id}><input type="checkbox" checked={selected.includes(x.name)} onChange={e=>save(e.target.checked?[...selected,x.name]:selected.filter(n=>n!==x.name))}/>{x.name}</label>)}</div>
 </div></details>
}
