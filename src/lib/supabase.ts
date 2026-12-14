import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (import.meta.env.VITE_REHEARSAL !== 'yes' && (!supabaseUrl || !supabaseAnonKey)) {
  console.warn('Missing Supabase environment variables. Please check your .env file.')
}

export const supabase = createClient(supabaseUrl || 'https://unconfigured.invalid', supabaseAnonKey || 'unconfigured', {
  auth: {
    storageKey: 'groomers-tablet',
    storage: window.sessionStorage,
    detectSessionInUrl: false,
    persistSession: location.pathname.startsWith('/admin'),
  },
})
