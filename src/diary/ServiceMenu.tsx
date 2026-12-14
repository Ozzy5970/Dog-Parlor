import {useState} from 'react'
import {Eye,Plus,ChevronRight} from 'lucide-react'
import type {Diary,Service,Dog} from '../../supabase/functions/_shared/diary'
import {menuFor,money,sizes,isPackage} from '../../supabase/functions/_shared/diary'
import {DogSizes,ServicePicker} from './CustomerGroom'
export function Menu({s,edit,open,size,setSize}:{s:Diary,edit:boolean,open:(page:string,id?:string)=>void,size:string,setSize:(v:string)=>void}){
 const list=menuFor(s.services,size,edit)
 return <>
 {s.launchLocked&&<p className="notice">Provisional prices · online bookings are paused.</p>}
 <div className="dogSizes">{sizes.map(x=><button className={size===x?'selected':''} aria-pressed={size===x} key={x} onClick={()=>setSize(x)}>{x}</button>)}</div>
 {edit&&<div className="two"><button onClick={()=>open('Preview')}><Eye/>Customer preview</button><button onClick={()=>open('Service')}><Plus/>Add service</button></div>}
 {[true,false].map(pkg=><section className="stack" key={String(pkg)}>
 <h3>{pkg?'Grooming packages':'Individual services'}</h3>
 {list.filter(x=>isPackage(x)===pkg).map(x=>{
  const details=<><span><b>{x.name}{!x.active?' (hidden)':''}</b>
   <small>{x.mins} min{x.size==='All'?' · All sizes':''}</small>
   {x.description&&<small>{x.description}</small>}</span><strong>{money(x.price)}</strong></>
  return edit?<button className="menuItem" key={x.id} onClick={()=>open('Service',x.id)}>{details}<ChevronRight/></button>:<div className="menuItem block" key={x.id}>{details}</div>
 })}
 </section>)}
 </>
}
export function Preview({s,size}:{s:Diary,size:string}){
 const [dog,set]=useState<Dog>({size,name:'',service:'',care:'',breed:'',cut:'',note:'',pet:''})
 const change=(data:Partial<Dog>)=>set({...dog,...data})
 return <div className="customerGroom stack"><DogSizes s={s} dog={dog} change={change}/><ServicePicker s={s} dog={dog} change={change}/></div>
}
export function ServiceFields({s,item,size}:{s:Diary,item?:Service,size:string}){
 const [includes,set]=useState(item?.includes||[])
 const group=item?.size||size
 function toggle(code:string){
  const next=new Set(includes)
  if(next.has(code))next.delete(code);else next.add(code)
  if(next.has('wash'))next.add('brush')
  set([...next])
 }
 return <>
 <label>Service name<input name="name" required maxLength={65} defaultValue={item?.name}/></label>
 <label>Customer description<textarea name="description" maxLength={220} defaultValue={item?.description}/></label>
 <div className="two"><label>Price in rand<input required name="price" inputMode="decimal" pattern="[0-9]{1,7}([.,][0-9]{1,2})?" defaultValue={item?(item.price/100).toFixed(2):''}/></label>
 <label>Minutes<input type="number" required min={5} max={480} name="mins" defaultValue={item?.mins}/></label></div>
 {item?<><input type="hidden" name="size" value={item.size}/><p>{item.size==='All'?'Applies to all sizes':item.size+' dogs only'}</p></>:<label>Size<select name="size" defaultValue={size}>{['All',...sizes].map(x=><option key={x}>{x}</option>)}</select></label>}
 {item&&isPackage(item)&&<fieldset className="stack"><legend>Included in this price</legend>
 <input type="hidden" name="includes" value={includes.join(',')}/>
 <div className="optionGrid">{menuFor(s.services,group,true).filter(x=>['hair','wash','brush','nails','ears','glands'].includes(x.code||'')).map(x=>
 <label key={x.id} className="tick"><input type="checkbox" checked={includes.includes(x.code!)} disabled={x.code==='hair'||x.code==='brush'&&includes.includes('wash')} onChange={()=>toggle(x.code!)}/>{x.code==='hair'?'Haircut':x.name}</label>)}</div>
 </fieldset>}
 <label className="tick"><input type="checkbox" name="active" value="yes" defaultChecked={item?.active??true}/>Available for bookings</label>
 <small>Existing visits keep their agreed prices.</small>
 </>
}
