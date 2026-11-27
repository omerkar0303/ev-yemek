import { useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../supabase'
import { useBildir, useIslem, useVeri } from '../veri'
import type { MarketKalem } from '../types'
import { buyukBasla, norm } from '../utils'

/** Günlük yemeklik alışveriş. Stok tablosunu ASLA otomatik değiştirmez. */
export default function Market() {
  const { market } = useVeri()
  const islem = useIslem()
  const bildir = useBildir()
  const [yeni, setYeni] = useState('')

  const sirali = useMemo(
    () =>
      [...market].sort(
        (a, b) => Number(a.alindi) - Number(b.alindi) || a.eklenme_tarihi.localeCompare(b.eklenme_tarihi),
      ),
    [market],
  )
  const alinanSayisi = market.filter((m) => m.alindi).length

  const ekle = async (e: FormEvent) => {
    e.preventDefault()
    const ad = norm(yeni)
    if (!ad) return
    const mevcut = market.find((m) => norm(m.malzeme_adi) === ad)
    if (mevcut) {
      setYeni('')
      if (mevcut.alindi) {
        await islem(
          () => supabase.from('market_listesi').update({ alindi: false }).eq('id', mevcut.id),
          ['market_listesi'],
          `${buyukBasla(ad)} tekrar alınacaklara taşındı`,
        )
      } else {
        bildir(`${buyukBasla(ad)} zaten listede`, 'bilgi')
      }
      return
    }
    const ok = await islem(
      () =>
        supabase
          .from('market_listesi')
          .upsert({ malzeme_adi: ad }, { onConflict: 'malzeme_adi', ignoreDuplicates: true }),
      ['market_listesi'],
    )
    if (ok) setYeni('')
  }

  const isaretle = (m: MarketKalem) =>
    void islem(() => supabase.from('market_listesi').update({ alindi: !m.alindi }).eq('id', m.id), ['market_listesi'])

  const sil = (m: MarketKalem) =>
    void islem(() => supabase.from('market_listesi').delete().eq('id', m.id), ['market_listesi'])

  const temizle = () => {
    if (!confirm(`Alınan ${alinanSayisi} ürün listeden silinsin mi?`)) return
    void islem(
      () => supabase.from('market_listesi').delete().eq('alindi', true),
      ['market_listesi'],
      'Alınanlar temizlendi 🧹',
    )
  }

  return (
    <div>
      <p className="aciklama">🛒 Günlük yemeklik alışveriş. Burada işaretlemek kiler stoğunu değiştirmez.</p>

      <form className="kart ekle-form" onSubmit={ekle}>
        <div className="satir-form">
          <input
            className="girdi"
            placeholder="Ürün ekle (örn. domates)"
            value={yeni}
            onChange={(e) => setYeni(e.target.value)}
          />
          <button className="btn btn-ana" disabled={!yeni.trim()}>
            Ekle
          </button>
        </div>
      </form>

      {sirali.length === 0 ? (
        <div className="kart bos-durum">
          <div className="bos-ikon">✨</div>
          <p>Market listesi boş.</p>
        </div>
      ) : (
        <ul className="kart market-liste">
          {sirali.map((m) => (
            <li key={m.id} className={m.alindi ? 'alindi' : ''}>
              <label className="market-satir">
                <input type="checkbox" checked={m.alindi} onChange={() => isaretle(m)} />
                <span className="market-ad">{buyukBasla(m.malzeme_adi)}</span>
              </label>
              <button className="btn-ikon" onClick={() => sil(m)} aria-label="Sil">
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <button className="btn btn-ikincil btn-genis" disabled={alinanSayisi === 0} onClick={temizle}>
        🧹 Alınanları Temizle{alinanSayisi > 0 ? ` (${alinanSayisi})` : ''}
      </button>
    </div>
  )
}
