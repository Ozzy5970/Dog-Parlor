import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

interface Profile {
  id: string
  business_id: string
  email: string | null
  full_name: string | null
  role: 'owner' | 'staff'
}

interface AuthContextType {
  user: User | null
  session: Session | null
  profile: Profile | null
  loading: boolean
  error: string | null
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error: profileErr } = await supabase
        .from('profiles')
        .select('id, business_id, email, full_name, role')
        .eq('id', userId)
        .maybeSingle()

      if (profileErr) {
        setError('Error retrieving your profile.')
        setProfile(null)
      } else if (!data) {
        const {data:device}=await supabase.rpc('my_diary_device').maybeSingle()
        if(device&&(device as Profile).id===userId){
          setProfile(device as Profile)
          setError(null)
        }else{
          setError('Your account is not linked to a business profile.')
          setProfile(null)
        }
      } else {
        setProfile(data as Profile)
        setError(null)
      }
    } catch {
      setError('Unexpected error loading profile.')
      setProfile(null)
    }
  };

  useEffect(() => {
    // 1. Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setUser(session?.user ?? null)
      if (session?.user) {
        fetchProfile(session.user.id).then(() => setLoading(false))
      } else {
        setLoading(false)
      }
    })

    // 2. Listen to auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      setUser(session?.user ?? null)
      if (session?.user) {
        setLoading(true)
        fetchProfile(session.user.id).then(() => setLoading(false))
      } else {
        setProfile(null)
        setError(null)
        setLoading(false)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const signOut = useCallback(async () => {
    setLoading(true)
    try {
      const {error}=await supabase.auth.signOut({scope:'local'})
      if(error)throw error
    } catch {
      // Discard the in-memory client too if a sleeping tablet lost connectivity.
      sessionStorage.removeItem('groomers-tablet')
      location.replace('/admin/login')
      return
    }
    setUser(null)
    setSession(null)
    setProfile(null)
    setError(null)
    setLoading(false)
  }, [])

  return (
    <AuthContext.Provider value={{ user, session, profile, loading, error, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
