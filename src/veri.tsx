import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import type { GecmisKayit, MarketKalem, StokKalem, Tablo, Tarif } from './types'

// ---------------------------------------------------------------------------
// Bildirim (toast)
// ---------------------------------------------------------------------------
type ToastTip = 'basari' | 'hata' | 'bilgi'
interface Toast {
  id: number
  mesaj: string
  tip: ToastTip
}

const ToastContext = createContext<(mesaj: string, tip?: ToastTip) => void>(() => {})
export const useBildir = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [liste, setListe] = useState<Toast[]>([])
  const sayac = useRef(0)
  const bildir = useCallback((mesaj: string, tip: ToastTip = 'basari') => {
    const id = ++sayac.current
    setListe((l) => [...l.slice(-2), { id, mesaj, tip }])
    setTimeout(() => setListe((l) => l.filter((t) => t.id !== id)), tip === 'hata' ? 4500 : 2600)
  }, [])
  return (
    <ToastContext.Provider value={bildir}>
      {children}
      <div className="toastlar" aria-live="polite">
        {liste.map((t) => (
          <div key={t.id} className={`toast toast-${t.tip}`}>
            {t.mesaj}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// ---------------------------------------------------------------------------
// Veri + Realtime
// ---------------------------------------------------------------------------
interface Veri {
  tarifler: Tarif[]
  stok: StokKalem[]
  market: MarketKalem[]
  gecmis: GecmisKayit[]
  yukleniyor: boolean
  yenile: (...tablolar: Tablo[]) => void
}

const VeriContext = createContext<Veri | null>(null)

export function useVeri() {
  const v = useContext(VeriContext)
  if (!v) throw new Error('useVeri VeriProvider içinde kullanılmalı')
  return v
}

const TABLOLAR: Tablo[] = ['tarifler', 'stok', 'market_listesi', 'gecmis']

export function VeriProvider({ children }: { children: ReactNode }) {
  const [tarifler, setTarifler] = useState<Tarif[]>([])
  const [stok, setStok] = useState<StokKalem[]>([])
  const [market, setMarket] = useState<MarketKalem[]>([])
  const [gecmis, setGecmis] = useState<GecmisKayit[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const bildir = useBildir()
  const zamanlayicilar = useRef<Partial<Record<Tablo, ReturnType<typeof setTimeout>>>>({})

  const yukle = useCallback(
    async (tablo: Tablo) => {
      let hata: { message: string } | null = null
      if (tablo === 'tarifler') {
        const { data, error } = await supabase.from('tarifler').select('*').order('ad')
        hata = error
        if (data) setTarifler(data as Tarif[])
      } else if (tablo === 'stok') {
        const { data, error } = await supabase.from('stok').select('*')
        hata = error
        if (data) setStok(data as StokKalem[])
      } else if (tablo === 'market_listesi') {
        const { data, error } = await supabase.from('market_listesi').select('*').order('eklenme_tarihi')
        hata = error
        if (data) setMarket(data as MarketKalem[])
      } else {
        const { data, error } = await supabase
          .from('gecmis')
          .select('*')
          .order('tarih', { ascending: false })
          .limit(100)
        hata = error
        if (data) setGecmis(data as GecmisKayit[])
      }
      if (hata) bildir(`Veri alınamadı (${tablo}): ${hata.message}`, 'hata')
    },
    [bildir],
  )

  // Aynı tabloya art arda gelen olayları tek sorguda topla
  const yenile = useCallback(
    (...tablolar: Tablo[]) => {
      for (const t of tablolar) {
        clearTimeout(zamanlayicilar.current[t])
        zamanlayicilar.current[t] = setTimeout(() => void yukle(t), 120)
      }
    },
    [yukle],
  )

  useEffect(() => {
    Promise.all(TABLOLAR.map(yukle)).finally(() => setYukleniyor(false))

    let ilkAbonelik = true
    const kanal = supabase.channel('evyemek-degisiklikler')
    for (const t of TABLOLAR) {
      kanal.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => yenile(t))
    }
    kanal.subscribe((durum) => {
      // Bağlantı koptuktan sonra yeniden bağlanınca kaçırılanları çek
      if (durum === 'SUBSCRIBED') {
        if (!ilkAbonelik) yenile(...TABLOLAR)
        ilkAbonelik = false
      }
    })

    // Telefon arka plandan öne gelince güncel veriyi çek
    const gorunurluk = () => {
      if (document.visibilityState === 'visible') yenile(...TABLOLAR)
    }
    document.addEventListener('visibilitychange', gorunurluk)

    return () => {
      document.removeEventListener('visibilitychange', gorunurluk)
      void supabase.removeChannel(kanal)
    }
  }, [yukle, yenile])

  return (
    <VeriContext.Provider value={{ tarifler, stok, market, gecmis, yukleniyor, yenile }}>
      {children}
    </VeriContext.Provider>
  )
}

/**
 * Bir Supabase işlemini çalıştırır; hata olursa bildirir, başarılıysa ilgili tabloları yeniler
 * (realtime zaten yeniler ama bu, kendi ekranımızda anında görünmesini garanti eder).
 */
export function useIslem() {
  const bildir = useBildir()
  const { yenile } = useVeri()
  return useCallback(
    async (
      fn: () => PromiseLike<{ error: { message: string } | null }>,
      tablolar: Tablo[],
      basariMesaji?: string,
    ): Promise<boolean> => {
      try {
        const { error } = await fn()
        if (error) {
          bildir('Hata: ' + error.message, 'hata')
          return false
        }
        yenile(...tablolar)
        if (basariMesaji) bildir(basariMesaji)
        return true
      } catch (e) {
        bildir('Bağlantı hatası: ' + (e instanceof Error ? e.message : String(e)), 'hata')
        return false
      }
    },
    [bildir, yenile],
  )
}
