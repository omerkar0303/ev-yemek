import { useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../supabase'
import { useIslem, useVeri } from '../veri'
import type { StokDurum, StokKalem } from '../types'
import { buyukBasla, DURUM_ETIKET, DURUM_SIRA, DURUMLAR, goreceliGun, norm, trSirala } from '../utils'

export default function Stok() {
  const { stok } = useVeri()
  const islem = useIslem()
  const [yeniAd, setYeniAd] = useState('')
  const [yeniDurum, setYeniDurum] = useState<StokDurum>('cok')

  // Önce bitti, sonra az, orta, en son çok (toptancıya giderken üstten okunsun)
  const sirali = useMemo(
    () =>
      [...stok].sort(
        (a, b) => DURUM_SIRA[a.durum] - DURUM_SIRA[b.durum] || trSirala(a.malzeme_adi, b.malzeme_adi),
      ),
    [stok],
  )
  const sayilar = useMemo(() => {
    const s: Record<StokDurum, number> = { cok: 0, orta: 0, az: 0, bitti: 0 }
    for (const k of stok) s[k.durum]++
    return s
  }, [stok])

  const ekle = async (e: FormEvent) => {
    e.preventDefault()
    const ad = norm(yeniAd)
    if (!ad) return
    const vardi = stok.some((s) => norm(s.malzeme_adi) === ad)
    // Aynı isim varsa yeni satır açmaz, mevcut kaydın durumunu günceller (unique + upsert)
    const ok = await islem(
      () =>
        supabase
          .from('stok')
          .upsert({ malzeme_adi: ad, durum: yeniDurum, guncelleme_tarihi: new Date().toISOString() }, { onConflict: 'malzeme_adi' }),
      ['stok'],
      vardi
        ? `${buyukBasla(ad)} zaten vardı, durumu "${DURUM_ETIKET[yeniDurum]}" yapıldı`
        : `${buyukBasla(ad)} stoğa eklendi`,
    )
    if (ok) setYeniAd('')
  }

  const durumDegistir = (k: StokKalem, durum: StokDurum) => {
    if (k.durum === durum) return
    void islem(() => supabase.from('stok').update({ durum }).eq('id', k.id), ['stok'])
  }

  const sil = (k: StokKalem) => {
    if (!confirm(`"${buyukBasla(k.malzeme_adi)}" stoktan silinsin mi?`)) return
    void islem(() => supabase.from('stok').delete().eq('id', k.id), ['stok'], 'Silindi')
  }

  return (
    <div>
      <p className="aciklama">🏪 Evin aylık toptancı kileri. Liste, toptancıda üstten okunacak şekilde sıralı.</p>

      <form className="kart ekle-form" onSubmit={ekle}>
        <div className="satir-form">
          <input
            className="girdi"
            placeholder="Malzeme adı (örn. pirinç)"
            value={yeniAd}
            onChange={(e) => setYeniAd(e.target.value)}
          />
          <button className="btn btn-ana" disabled={!yeniAd.trim()}>
            Ekle
          </button>
        </div>
        <div className="durum-secici">
          {DURUMLAR.map((d) => (
            <button
              key={d}
              type="button"
              className={`btn-durum durum-${d} ${yeniDurum === d ? 'secili' : ''}`}
              onClick={() => setYeniDurum(d)}
            >
              {DURUM_ETIKET[d]}
            </button>
          ))}
        </div>
      </form>

      <div className="ozet-cubuk">
        <span className="ozet durum-bitti">Bitti {sayilar.bitti}</span>
        <span className="ozet durum-az">Az {sayilar.az}</span>
        <span className="ozet durum-orta">Orta {sayilar.orta}</span>
        <span className="ozet durum-cok">Çok {sayilar.cok}</span>
      </div>

      {sirali.length === 0 && <p className="soluk ortala">Stok boş.</p>}

      <ul className="kart-liste">
        {sirali.map((k) => (
          <li key={k.id} className={`kart stok-kart serit-${k.durum}`}>
            <div className="stok-ust">
              <div>
                <div className="stok-ad">{buyukBasla(k.malzeme_adi)}</div>
                <div className="soluk kucuk">Güncelleme: {goreceliGun(k.guncelleme_tarihi)}</div>
              </div>
              <button className="btn-ikon" onClick={() => sil(k)} aria-label="Sil">
                🗑️
              </button>
            </div>
            <div className="durum-secici">
              {DURUMLAR.map((d) => (
                <button
                  key={d}
                  className={`btn-durum durum-${d} ${k.durum === d ? 'secili' : ''}`}
                  onClick={() => durumDegistir(k, d)}
                >
                  {DURUM_ETIKET[d]}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
