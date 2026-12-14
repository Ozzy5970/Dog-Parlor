import {BrowserRouter,Routes,Route} from 'react-router-dom'
import {AuthProvider,useAuth} from './context/AuthContext'
import ProtectedAdminRoute from './components/admin/ProtectedAdminRoute'
import Login from './pages/admin/Login'
import Terms from './pages/Terms'
import BookingPolicy from './pages/BookingPolicy'
import Privacy from './pages/Privacy'
import {useState,useEffect} from 'react'
import {supabase} from './lib/supabase'
import Layout from './components/Layout'
import Home from './pages/Home'
import Choose from './pages/Choose'
import Parlour from './diary/Parlour'
import {demo} from './diary/runtime'

function Staff(){
 const {profile,signOut}=useAuth()
 if(!profile)return null
 if(profile.role==='owner')return <StartTablet/>
 return <Parlour key={profile.id} business={profile.business_id} account={{id:profile.id,name:profile.full_name||profile.email||'Staff',role:profile.role}} logout={signOut}/>
}
export default function App(){
 if(demo){
  const notice=location.pathname==='/privacy'||new URLSearchParams(location.search).get('privacy')==='1'
  return notice?<Privacy/>:<Parlour/>
 }
 return <AuthProvider><BrowserRouter><Routes>
  <Route path="/admin/login" element={<Login/>}/>
  <Route path="/admin/*" element={<ProtectedAdminRoute><Staff/></ProtectedAdminRoute>}/>
  <Route path="/privacy" element={<Privacy/>}/>
  <Route path="/terms" element={<Layout><Terms/></Layout>}/>
  <Route path="/booking-policy" element={<Layout><BookingPolicy/></Layout>}/>
  <Route path="/book"  element={<Layout><Choose/></Layout>}/>
  <Route path="*" element={<Layout><Home/></Layout>}/>
 </Routes></BrowserRouter></AuthProvider>
}

function StartTablet(){
 const {signOut}=useAuth()
 const [busy,setBusy]=useState(false)
 const [error,warn]=useState('')
 useEffect(()=>{
  const timeout=setTimeout(()=>void signOut(),120000)
  return ()=>clearTimeout(timeout)
 },[signOut])
 async function start(){
  setBusy(true)
  try{
   const {data,error}=await supabase.functions.invoke('parlour',{body:{mode:'owner',pairTablet:true}})
   if(error||!data?.tablet){warn(data?.message||'Could not open the tablet. Try again.');return}
   const out=await supabase.auth.signOut({scope:'local'})
   if(out.error)throw out.error
   const result=await supabase.auth.setSession(data.tablet)
   if(result.error)throw result.error
   location.replace('/admin')
  }catch{warn('Sign in again to open the tablet.')}finally{setBusy(false)}
 }
 return <div className="gp"><main className="startDay">
  <img src="/logo-transparent-optimized.png" alt="Groomers"/>
  <h1>Shared tablet</h1><p>Opening the diary signs you out of management.</p>
  <button disabled={busy} className="handover" onClick={start}>{busy?'Opening…':'Open staff diary'}</button>
  <button disabled={busy} onClick={()=>void signOut()}>Sign out</button>
  {error&&<p role="alert">{error}</p>}
 </main></div>
}
