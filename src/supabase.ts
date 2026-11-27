import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** .env eksikse uygulama bir uyarı ekranı gösterir. */
export const envEksik = !url || !anonKey

/** Tek ortak ev hesabı — kullanıcı sadece şifre girer. */
export const EV_EMAIL = 'ev@evyemek.com'

// Sadece anon/publishable key kullanılır. service_role key ASLA frontend'e konmaz.
export const supabase = createClient(url || 'http://localhost', anonKey || 'eksik', {
  auth: {
    persistSession: true, // oturum tarayıcıda (localStorage) kalıcı
    autoRefreshToken: true,
    storageKey: 'evyemek-auth',
  },
})
