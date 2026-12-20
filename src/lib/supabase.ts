import {tour} from '../diary/mode'
import { createClient } from '@supabase/supabase-js'

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || (import.meta.env.PROD ? 'https://pzwlqdyqdtkkfsbkakqw.supabase.co' : '')
// Browser publishable key only. Never use a service credential here.
export const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || (import.meta.env.PROD ? 'sb_publishable_zDskjrePx3o3tMtA1vulkg_xdXPF0IV' : '')

if (import.meta.env.VITE_REHEARSAL !== 'yes' && (!supabaseUrl || !supabaseAnonKey)) {
  console.warn('Missing Supabase environment variables. Please check your .env file.')
}

export const supabase = createClient(supabaseUrl || 'https://unconfigured.invalid', supabaseAnonKey || 'unconfigured', {
  ...(tour?{global:{fetch:async():Promise<Response>=>{throw Error('Practice is offline.')}}}:{}),
  auth: {
    storageKey: 'groomers-tablet',
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
})
