import type {Service} from '../../supabase/functions/_shared/diary'
export const packages=[
 {name:'Summer cut',length:'Short',description:'A short, even clip all over, with tidy feet and a hygiene trim.'},
 {name:'Half length',length:'Medium',description:'Take off about half the length, keeping a soft, fuller coat.'},
 {name:'Trim & tidy',length:'Long',description:'Keep the length. Lightly scissor the ends and neaten the face, feet and under the tail.'},
 {name:'Typical breed groom',length:'Breed style',description:'Follow your dog’s breed shape and agree on the finish with the groomer.'}
]
export const singles=['Haircut','Wash & blow dry','Brush','Nail clipping'] as const
const matches=[/hair\s*cut only|hair only|clip only|trim only/i,/wash.*(dry|brush)/i,/^brush( only| out)?$/i,/nail/i]
export function selection(services:Service[],size:string,style:string,selected:string[]){
 const active=services.filter(s=>s.active&&(s.size===size||s.size==='All'||!s.size)).sort((a,b)=>Number(b.size===size)-Number(a.size===size))
 const parts=singles.filter(x=>selected.includes(x))
 const full=parts.length===singles.length
 const wash=parts.length===2&&parts.includes('Wash & blow dry')&&parts.includes('Brush')
 const cut=parts.includes('Haircut')?packages.find(x=>x.name===style)?.name||'Discuss with groomer':'No cut'
 const service=active.find(s=>{
  if(full)return /full groom/i.test(s.name)
  if(wash)return matches[1].test(s.name)
  if(parts.length===1)return matches[singles.indexOf(parts[0])].test(s.name)
  return parts.length>0&&s.name.toLowerCase()===parts.join(' + ').toLowerCase()
 })
 return {service:service?.id||'',cut}
}
