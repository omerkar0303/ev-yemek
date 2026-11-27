import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabase'
import { useBildir, useIslem, useVeri } from '../veri'
import type { StokDurum, Tarif } from '../types'
import {
  buyukBasla,
  guvenliLink,
  KISILER,
  nefisAramaLinki,
  norm,
  tarifMalzemeleri,
  yanNotu,
  YAN_ETIKETLER,
} from '../utils'
import Modal from './Modal'
import { DurumRozet, ZorlukRozet } from './Rozet'

type MalzemeDurumu = 'var' | 'az' | 'alinacak'

export default function YemekDetay({ tarifId, onKapat }: { tarifId: string; onKapat: () => void }) {
  const { tarifler } = useVeri()
  const tarif = tarifler.find((t) => t.id === tarifId)

  if (!tarif) {
    return (
      <Modal baslik="Tarif bulunamadı" onKapat={onKapat} kucuk>
        <p>Bu tarif silinmiş olabilir.</p>
      </Modal>
    )
  }
  return <DetayIcerik tarif={tarif} onKapat={onKapat} />
}

function DetayIcerik({ tarif, onKapat }: { tarif: Tarif; onKapat: () => void }) {
  const { stok, market } = useVeri()
  const islem = useIslem()
  const bildir = useBildir()

  const stokHaritasi = useMemo(() => new Map(stok.map((s) => [norm(s.malzeme_adi), s])), [stok])
  const marketteOlanlar = useMemo(() => new Set(market.map((m) => norm(m.malzeme_adi))), [market])
  const malzemeler = tarifMalzemeleri(tarif)

  const durumu = (m: string): MalzemeDurumu => {
    const s = stokHaritasi.get(m)
    if (!s || s.durum === 'bitti') return 'alinacak'
    if (s.durum === 'az') return 'az'
    return 'var'
  }

  const eksikler = malzemeler.filter((m) => durumu(m) === 'alinacak')
  const eklenecekler = eksikler.filter((m) => !marketteOlanlar.has(m))

  // ---- Link ----
  const kayitliLink = guvenliLink(tarif.link)
  const [linkGirdi, setLinkGirdi] = useState(tarif.link ?? '')
  useEffect(() => setLinkGirdi(tarif.link ?? ''), [tarif.link])

  const linkKaydet = async () => {
    let deger = linkGirdi.trim()
    if (deger && !/^https?:\/\//i.test(deger)) deger = 'https://' + deger
    if (deger && !guvenliLink(deger)) {
      bildir('Geçerli bir link gir (https://…)', 'hata')
      return
    }
    await islem(
      () => supabase.from('tarifler').update({ link: deger || null }).eq('id', tarif.id),
      ['tarifler'],
      deger ? 'Link kaydedildi 🔗' : 'Link kaldırıldı',
    )
  }

  // ---- Market ----
  const marketeEkle = async (adlar: string[]) => {
    if (adlar.length === 0) return
    await islem(
      () =>
        supabase
          .from('market_listesi')
          .upsert(adlar.map((a) => ({ malzeme_adi: norm(a) })), { onConflict: 'malzeme_adi', ignoreDuplicates: true }),
      ['market_listesi'],
      adlar.length === 1 ? `${buyukBasla(adlar[0])} market listesine eklendi` : `${adlar.length} ürün market listesine eklendi 🛒`,
    )
  }

  // ---- Bunu Yapacağım ----
  const [kisi, setKisi] = useState(() => localStorage.getItem('evyemek-kisi') ?? '')
  const [kaydedildi, setKaydedildi] = useState<string | null>(null)
  const [stokModal, setStokModal] = useState(false)
  const [kaydediyor, setKaydediyor] = useState(false)
  const stoktakiMalzemeler = malzemeler.filter((m) => stokHaritasi.has(m))

  const yapacagim = async () => {
    if (!kisi) return
    setKaydediyor(true)
    localStorage.setItem('evyemek-kisi', kisi)
    const ok = await islem(
      () => supabase.from('gecmis').insert({ yemek_adi: tarif.ad, yapan_kisi: kisi, tarif_id: tarif.id }),
      ['gecmis'],
      `Afiyet olsun! ${tarif.ad} geçmişe kaydedildi 🍽️`,
    )
    setKaydediyor(false)
    if (ok) {
      setKaydedildi(kisi)
      if (stoktakiMalzemeler.length > 0) setStokModal(true)
    }
  }

  return (
    <Modal
      baslik={
        <>
          <span className="detay-ad">{tarif.ad}</span>
          <ZorlukRozet zorluk={tarif.zorluk} />
        </>
      }
      onKapat={onKapat}
    >
      {/* Yanına Ne Gider? */}
      <section className="kutu yan-kutu">
        <h4>🍽️ Yanına Ne Gider?</h4>
        <p>{yanNotu(tarif)}</p>
        <div className="etiketler">
          {YAN_ETIKETLER[tarif.yan_oneri_tipi].map((e) => (
            <span key={e} className="etiket">
              {e}
            </span>
          ))}
        </div>
      </section>

      {/* Tarif Linki */}
      <section className="kutu">
        <h4>📖 Tarif</h4>
        {kayitliLink ? (
          <a className="btn btn-ana btn-genis" href={kayitliLink} target="_blank" rel="noopener noreferrer">
            Tarife Git ↗
          </a>
        ) : (
          <a
            className="btn btn-nefis btn-genis"
            href={nefisAramaLinki(tarif.ad)}
            target="_blank"
            rel="noopener noreferrer"
          >
            🔍 Nefis Yemek Tarifleri'nde Ara
          </a>
        )}
        <div className="satir-form">
          <input
            className="girdi"
            type="url"
            inputMode="url"
            placeholder="Beğendiğin tarif linkini yapıştır"
            value={linkGirdi}
            onChange={(e) => setLinkGirdi(e.target.value)}
          />
          <button
            className="btn btn-ikincil"
            onClick={linkKaydet}
            disabled={linkGirdi.trim() === (tarif.link ?? '')}
          >
            {tarif.link ? 'Güncelle' : 'Kaydet'}
          </button>
        </div>
      </section>

      {/* Malzemeler */}
      <section className="kutu">
        <h4>🧺 Malzemeler</h4>
        <ul className="malzeme-liste">
          {malzemeler.map((m) => {
            const d = durumu(m)
            const markette = marketteOlanlar.has(m)
            return (
              <li key={m} className={`malzeme malzeme-${d}`}>
                <span className="malzeme-ikon">{d === 'var' ? '✅' : d === 'az' ? '⚠️' : '🛒'}</span>
                <span className="malzeme-ad">{buyukBasla(m)}</span>
                <span className="malzeme-durum">
                  {d === 'var' && 'Evde var'}
                  {d === 'az' && 'Azalmış, kontrol et'}
                  {d === 'alinacak' && (markette ? 'Listede' : 'Alınacak')}
                </span>
                {d === 'az' &&
                  (markette ? (
                    <span className="mini-tik" title="Market listesinde">
                      ✓
                    </span>
                  ) : (
                    <button className="mini-btn" onClick={() => marketeEkle([m])} aria-label="Market listesine ekle">
                      +
                    </button>
                  ))}
              </li>
            )
          })}
        </ul>
        <button
          className="btn btn-turuncu btn-genis"
          disabled={eklenecekler.length === 0}
          onClick={() => marketeEkle(eklenecekler)}
        >
          {eksikler.length === 0
            ? 'Eksik yok, her şey evde 👌'
            : eklenecekler.length === 0
              ? 'Eksiklerin hepsi market listesinde ✓'
              : `Eksikleri Market Listesine Ekle (${eklenecekler.length})`}
        </button>
      </section>

      {/* Bunu Yapacağım */}
      <section className="kutu yapacagim-kutu">
        <h4>👩‍🍳 Kim yapıyor?</h4>
        {kaydedildi ? (
          <p className="basari-metin">✓ {kaydedildi} yapıyor — geçmişe kaydedildi.</p>
        ) : (
          <>
            <select className="girdi" value={kisi} onChange={(e) => setKisi(e.target.value)}>
              <option value="">Adını seç…</option>
              {KISILER.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <button className="btn btn-ana btn-genis" disabled={!kisi || kaydediyor} onClick={yapacagim}>
              {kaydediyor ? 'Kaydediliyor…' : 'Bunu Yapacağım 🍳'}
            </button>
          </>
        )}
      </section>

      {stokModal && <StokDusurModal malzemeler={stoktakiMalzemeler} onKapat={() => setStokModal(false)} />}
    </Modal>
  )
}

/** Yemek yapıldıktan sonra: SADECE stokta kayıtlı malzemeleri listeler, istenirse az/bitti yapılır. */
function StokDusurModal({ malzemeler, onKapat }: { malzemeler: string[]; onKapat: () => void }) {
  const { stok } = useVeri()
  const islem = useIslem()
  const harita = new Map(stok.map((s) => [norm(s.malzeme_adi), s]))

  const ayarla = (id: string, durum: StokDurum) =>
    islem(() => supabase.from('stok').update({ durum }).eq('id', id), ['stok'])

  return (
    <Modal
      kucuk
      baslik="Stokta azalan var mı?"
      onKapat={onKapat}
      altKisim={
        <button className="btn btn-ikincil btn-genis" onClick={onKapat}>
          Atla / Kapat
        </button>
      }
    >
      <p className="soluk kucuk">Bu yemekte kullandığın kiler ürünlerinden biten/azalan varsa tek tıkla işaretle.</p>
      <ul className="stok-dusur-liste">
        {malzemeler.map((m) => {
          const s = harita.get(m)
          if (!s) return null
          return (
            <li key={m}>
              <div className="sd-ad">
                <span>{buyukBasla(m)}</span>
                <DurumRozet durum={s.durum} />
              </div>
              <div className="sd-butonlar">
                <button
                  className={`btn-durum durum-az ${s.durum === 'az' ? 'secili' : ''}`}
                  onClick={() => ayarla(s.id, 'az')}
                >
                  Az
                </button>
                <button
                  className={`btn-durum durum-bitti ${s.durum === 'bitti' ? 'secili' : ''}`}
                  onClick={() => ayarla(s.id, 'bitti')}
                >
                  Bitti
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
