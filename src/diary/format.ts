import type {Fields} from '../../supabase/functions/_shared/diary'
export const fields=(form:HTMLFormElement)=>Object.fromEntries([...new FormData(form)].filter(([,v])=>typeof v==='string')) as Fields
export const nice=(d:string,full=false)=>new Date(d+'T12:00Z').toLocaleDateString('en-GB',{weekday:full?'long':'short',day:'numeric',month:full?'long':'short'})
