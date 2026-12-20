import './diary/styles.css'
import {tour} from './diary/mode'
import {lazy,Suspense} from 'react'
import {BrowserRouter,Routes,Route,Navigate} from 'react-router-dom'
import Terms from './pages/Terms'
import BookingPolicy from './pages/BookingPolicy'
import Privacy from './pages/Privacy'
import Layout from './components/Layout'
import Home from './pages/Home'
import Choose from './pages/Choose'
import {demo} from './diary/runtime'

const PracticeTour=lazy(()=>import('./diary/Practice'))
const WorkApp=lazy(()=>import('./diary/WorkApp'))
const practice=demo?lazy(()=>import('./diary/Parlour')):null
const work=location.origin==='https://app.groomersdogparlour.co.za'
if(tour)document.title='Groomers · Practice diary'
else if(work){
 document.title='Groomers · Work diary'
 const manifest=document.createElement('link')
 manifest.rel='manifest'
 manifest.href='/work.webmanifest'
 document.head.append(manifest)
 const icon=document.createElement('link')
 icon.rel='apple-touch-icon'
 icon.href='/logo.png'
 document.head.append(icon)
}else{
 try{sessionStorage.removeItem('groomers-tablet')}catch{/* No persistent public sessions. */}
}
export default function App(){
 if(tour)return <Suspense fallback={<div className="gp center">Opening practice day…</div>}><PracticeTour/></Suspense>
 if(demo&&practice){
  const Practice=practice
  return location.pathname==='/privacy'||new URLSearchParams(location.search).get('privacy')==='1'?<Privacy/>:<Suspense><Practice/></Suspense>
 }
 if(work)return location.pathname==='/privacy'?<Privacy/>:<Suspense fallback={<div className="gp center">Opening Groomers…</div>}><WorkApp/></Suspense>
 return <BrowserRouter><Routes>
  <Route path="/privacy" element={<Privacy/>}/>
  <Route path="/terms" element={<Layout><Terms/></Layout>}/>
  <Route path="/booking-policy" element={<Layout><BookingPolicy/></Layout>}/>
  <Route path="/book" element={<Layout><Choose/></Layout>}/>
  <Route path="/" element={<Layout><Home/></Layout>}/>
  <Route path="*" element={<Navigate to="/" replace/>}/>
 </Routes></BrowserRouter>
}
