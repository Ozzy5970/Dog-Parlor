import type {Service,Dog} from '../../supabase/functions/_shared/diary'
import {isPackage,menuFor,serviceIds,serviceSet} from '../../supabase/functions/_shared/diary.ts'

// Preserve compatible choices on resize. Never substitute another package or drop a paid extra silently.
export function selection(services:Service[],size:string,selected:Service[]):Partial<Dog>{
 const available=menuFor(services,size)
 const clear={size,plan:'',service:'',addOns:'',cut:''}
 if(!selected.length)return clear
 const items=selected.map(item=>available.find(x=>item.code?x.code===item.code:x.id===item.id))
 if(items.some(x=>!x))return clear
 const [first,...rest]=items as Service[]
 try{
  const {used}=serviceSet(available,items.map(x=>x!.id))
  return {...clear,service:first.id,addOns:rest.map(x=>x.id).join('|'),
   cut:isPackage(first)?first.name:used.has('hair')?'Discuss with groomer':'No cut'}
 }catch{return clear}
}
export function currentSelection(services:Service[],dog:Dog){
 const ids=serviceIds(dog)
 if(!ids.length)return
 try{
  const chosen=serviceSet(menuFor(services,dog.size),ids)
  if(isPackage(chosen.items[0])&&dog.cut!==chosen.items[0].name)return
  return chosen
 }catch{return}
}
