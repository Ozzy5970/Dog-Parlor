import {BrowserRouter,Routes,Route} from 'react-router-dom'
import {AuthProvider,useAuth} from './context/AuthContext'
import ProtectedAdminRoute from './components/admin/ProtectedAdminRoute'
import Login from './pages/admin/Login'
import Privacy from './pages/Privacy'
import Terms from './pages/Terms'
import BookingPolicy from './pages/BookingPolicy'
import Parlour from './diary/Parlour'
import {demo} from './diary/runtime'

function Staff(){
 const {profile,signOut}=useAuth()
 if(!profile)return null
 if(profile.role==='owner')return <main className="p-8"><h1>Shared tablet</h1><p>Use a staff account for the diary. Open More → Owner login for private reports and settings.</p><button onClick={()=>void signOut()}>Sign out</button></main>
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
  <Route path="/terms" element={<Terms/>}/>
  <Route path="/booking-policy" element={<BookingPolicy/>}/>
  <Route path="*" element={<Parlour web/>}/>
 </Routes></BrowserRouter></AuthProvider>
}
