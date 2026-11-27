import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { envEksik, supabase } from './supabase'
import { ToastProvider, VeriProvider, useVeri } from './veri'
import Giris from './components/Giris'
import YemekSec from './components/YemekSec'
import Tarifler from './components/Tarifler'
import Stok from './components/Stok'
import Market from './components/Market'
import Gecmis from './components/Gecmis'
import YemekDetay from './components/YemekDetay'

type Sekme = 'sec' | 'tarifler' | 'stok' | 'market' | 'gecmis'

const SEKMELER: { id: Sekme; ad: string; ikon: string }[] = [
  { id: 'sec', ad: 'Yemek Seç', ikon: '🎲' },
  { id: 'tarifler', ad: 'Tarifler', ikon: '📖' },
  { id: 'stok', ad: 'Stok', ikon: '🫙' },
  { id: 'market', ad: 'Market', ikon: '🛒' },
  { id: 'gecmis', ad: 'Geçmiş', ikon: '🕘' },
]

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [hazir, setHazir] = useState(false)

  useEffect(() => {
    if (envEksik) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setHazir(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_olay, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (envEksik) {
    return (
      <div className="ortala-ekran">
        <div className="kart">
          <h2>⚠️ Ayar eksik</h2>
          <p>
            <code>.env</code> dosyasında <code>VITE_SUPABASE_URL</code> ve <code>VITE_SUPABASE_ANON_KEY</code>{' '}
            tanımlı değil. README'deki adımları izle (Vercel'de Environment Variables).
          </p>
        </div>
      </div>
    )
  }

  if (!hazir) return <div className="ortala-ekran yukleniyor">🍲</div>

  return (
    <ToastProvider>
      {session ? (
        // Oturum değişince (çıkış/giriş) veri katmanı sıfırdan kurulsun
        <VeriProvider key={session.user.id}>
          <Ana />
        </VeriProvider>
      ) : (
        <Giris />
      )}
    </ToastProvider>
  )
}

function Ana() {
  const [sekme, setSekme] = useState<Sekme>('sec') // varsayılan açılış: Yemek Seç
  const [detayId, setDetayId] = useState<string | null>(null)
  const { market, yukleniyor } = useVeri()
  const alinacakSayisi = market.filter((m) => !m.alindi).length

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [sekme])

  const cikis = () => {
    if (confirm('Bu cihazda oturumu kapatmak istiyor musun?')) void supabase.auth.signOut()
  }

  return (
    <div className="uygulama">
      <header className="ust-bar">
        <h1>
          🍲 Ev Yemek <span className="ust-alt">· {SEKMELER.find((s) => s.id === sekme)?.ad}</span>
        </h1>
        <button className="btn-ikon" onClick={cikis} aria-label="Çıkış yap" title="Çıkış yap">
          ⏻
        </button>
      </header>

      <main className="icerik">
        {yukleniyor ? (
          <div className="yukleniyor-blok">Yükleniyor…</div>
        ) : (
          <>
            {sekme === 'sec' && <YemekSec onDetay={setDetayId} />}
            {sekme === 'tarifler' && <Tarifler onDetay={setDetayId} />}
            {sekme === 'stok' && <Stok />}
            {sekme === 'market' && <Market />}
            {sekme === 'gecmis' && <Gecmis />}
          </>
        )}
      </main>

      <nav className="alt-bar">
        {SEKMELER.map((s) => (
          <button
            key={s.id}
            className={`sekme ${sekme === s.id ? 'aktif' : ''}`}
            onClick={() => setSekme(s.id)}
          >
            <span className="sekme-ikon">
              {s.ikon}
              {s.id === 'market' && alinacakSayisi > 0 && <span className="rozet-sayi">{alinacakSayisi}</span>}
            </span>
            <span className="sekme-ad">{s.ad}</span>
          </button>
        ))}
      </nav>

      {detayId && <YemekDetay tarifId={detayId} onKapat={() => setDetayId(null)} />}
    </div>
  )
}
