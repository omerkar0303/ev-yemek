import { useMemo, useRef, useState } from 'react'
import { supabase } from '../supabase'
import { useBildir, useIslem, useVeri } from '../veri'
import type { Tarif, YanOneriTipi, Zorluk } from '../types'
import {
  buyukBasla,
  malzemeAyristir,
  norm,
  trSirala,
  YAN_TIP_ETIKET,
  YAN_VARSAYILAN_NOT,
  ZORLUK_ETIKET,
} from '../utils'
import Modal from './Modal'
import { ZorlukRozet } from './Rozet'

type ZorlukFiltre = 'tumu' | Zorluk

export default function Tarifler({ onDetay }: { onDetay: (id: string) => void }) {
  const { tarifler } = useVeri()
  const islem = useIslem()
  const [arama, setArama] = useState('')
  const [filtre, setFiltre] = useState<ZorlukFiltre>('tumu')
  const [form, setForm] = useState<Tarif | 'yeni' | null>(null)

  const liste = useMemo(() => {
    const q = norm(arama)
    return tarifler
      .filter((t) => filtre === 'tumu' || t.zorluk === filtre)
      .filter((t) => !q || norm(t.ad).includes(q) || t.malzemeler.some((m) => norm(m).includes(q)))
      .sort((a, b) => trSirala(a.ad, b.ad))
  }, [tarifler, arama, filtre])

  const sil = (t: Tarif) => {
    if (!confirm(`"${t.ad}" tarifini silmek istediğine emin misin?`)) return
    void islem(() => supabase.from('tarifler').delete().eq('id', t.id), ['tarifler', 'gecmis'], 'Tarif silindi')
  }

  return (
    <div>
      <div className="arac-cubugu">
        <input
          className="girdi"
          type="search"
          placeholder="🔍 Tarif veya malzeme ara"
          value={arama}
          onChange={(e) => setArama(e.target.value)}
        />
        <button className="btn btn-ana" onClick={() => setForm('yeni')}>
          + Yeni
        </button>
      </div>
      <div className="cipler">
        {(['tumu', 'kolay', 'orta', 'zor'] as ZorlukFiltre[]).map((f) => (
          <button key={f} className={`cip ${filtre === f ? 'aktif' : ''}`} onClick={() => setFiltre(f)}>
            {f === 'tumu' ? 'Tümü' : ZORLUK_ETIKET[f]}
          </button>
        ))}
      </div>

      <p className="soluk kucuk">{liste.length} tarif</p>

      <ul className="kart-liste">
        {liste.map((t) => (
          <li key={t.id} className="kart liste-kart">
            <button className="liste-kart-ana" onClick={() => onDetay(t.id)}>
              <span className="liste-kart-ad">{t.ad}</span>
              <span className="liste-kart-meta">
                <ZorlukRozet zorluk={t.zorluk} />
                <span className="soluk kucuk">
                  {t.malzemeler.length} malzeme{t.link ? ' · 🔗' : ''}
                </span>
              </span>
            </button>
            <div className="liste-kart-aksiyon">
              <button className="btn-ikon" onClick={() => setForm(t)} aria-label="Düzenle">
                ✏️
              </button>
              <button className="btn-ikon" onClick={() => sil(t)} aria-label="Sil">
                🗑️
              </button>
            </div>
          </li>
        ))}
      </ul>

      {form && <TarifForm tarif={form === 'yeni' ? null : form} onKapat={() => setForm(null)} />}
    </div>
  )
}

function TarifForm({ tarif, onKapat }: { tarif: Tarif | null; onKapat: () => void }) {
  const { stok, tarifler } = useVeri()
  const islem = useIslem()
  const bildir = useBildir()
  const [ad, setAd] = useState(tarif?.ad ?? '')
  const [zorluk, setZorluk] = useState<Zorluk>(tarif?.zorluk ?? 'kolay')
  const [yanTip, setYanTip] = useState<YanOneriTipi>(tarif?.yan_oneri_tipi ?? 'pilav_makarna')
  const [yanNot, setYanNot] = useState(tarif?.yan_oneri_notu ?? '')
  const [link, setLink] = useState(tarif?.link ?? '')
  const [malzemeMetni, setMalzemeMetni] = useState(tarif?.malzemeler.join(', ') ?? '')
  const [kaydediyor, setKaydediyor] = useState(false)
  const malzemeRef = useRef<HTMLTextAreaElement>(null)

  const girilenler = malzemeAyristir(malzemeMetni)

  // Öneri havuzu: önce stok isimleri, sonra diğer tariflerde geçen malzemeler (yazım birliği için)
  const oneriHavuzu = useMemo(() => {
    const stokAdlari = stok.map((s) => norm(s.malzeme_adi)).sort(trSirala)
    const digerleri = [...new Set(tarifler.flatMap((t) => t.malzemeler.map(norm)))]
      .filter((m) => !stokAdlari.includes(m))
      .sort(trSirala)
    return { stokAdlari, digerleri }
  }, [stok, tarifler])

  const parcalar = malzemeMetni.split(',')
  const sonParca = norm(parcalar[parcalar.length - 1] ?? '')
  const oneriler = useMemo(() => {
    if (!sonParca) return []
    const uygun = (m: string) => m.includes(sonParca) && m !== sonParca && !girilenler.includes(m)
    const hepsi = [...oneriHavuzu.stokAdlari, ...oneriHavuzu.digerleri].filter(uygun)
    const basla = hepsi.filter((m) => m.startsWith(sonParca))
    const icerir = hepsi.filter((m) => !m.startsWith(sonParca))
    return [...basla, ...icerir].slice(0, 8)
  }, [sonParca, oneriHavuzu, girilenler])

  const oneriSec = (m: string) => {
    const yeni = [...parcalar.slice(0, -1).map((p) => p.trim()).filter(Boolean), m].join(', ') + ', '
    setMalzemeMetni(yeni)
    malzemeRef.current?.focus()
  }

  const kaydet = async () => {
    const temizAd = ad.trim()
    if (!temizAd) return bildir('Yemek adı boş olamaz', 'hata')
    if (girilenler.length === 0) return bildir('En az bir malzeme gir', 'hata')
    let temizLink = link.trim()
    if (temizLink && !/^https?:\/\//i.test(temizLink)) temizLink = 'https://' + temizLink

    const veri = {
      ad: temizAd,
      zorluk,
      yan_oneri_tipi: yanTip,
      yan_oneri_notu: yanNot.trim() || YAN_VARSAYILAN_NOT[yanTip],
      link: temizLink || null,
      malzemeler: girilenler, // normalize edilmiş
    }
    setKaydediyor(true)
    const ok = await islem(
      () => (tarif ? supabase.from('tarifler').update(veri).eq('id', tarif.id) : supabase.from('tarifler').insert(veri)),
      ['tarifler'],
      tarif ? 'Tarif güncellendi' : 'Tarif eklendi 🎉',
    )
    setKaydediyor(false)
    if (ok) onKapat()
  }

  return (
    <Modal
      baslik={tarif ? 'Tarifi Düzenle' : 'Yeni Tarif'}
      onKapat={onKapat}
      altKisim={
        <button className="btn btn-ana btn-genis" onClick={kaydet} disabled={kaydediyor}>
          {kaydediyor ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
      }
    >
      <label className="alan">
        <span>Yemek adı</span>
        <input className="girdi" value={ad} onChange={(e) => setAd(e.target.value)} placeholder="Örn. Karnıyarık" />
      </label>

      <div className="alan">
        <span>Zorluk</span>
        <div className="segment segment-kucuk">
          {(['kolay', 'orta', 'zor'] as Zorluk[]).map((z) => (
            <button key={z} type="button" className={zorluk === z ? 'aktif' : ''} onClick={() => setZorluk(z)}>
              {ZORLUK_ETIKET[z]}
            </button>
          ))}
        </div>
      </div>

      <div className="alan">
        <span>Yanına ne gider?</span>
        <div className="segment segment-kucuk">
          {(['pilav_makarna', 'corba_salata'] as YanOneriTipi[]).map((t) => (
            <button key={t} type="button" className={yanTip === t ? 'aktif' : ''} onClick={() => setYanTip(t)}>
              {YAN_TIP_ETIKET[t]}
            </button>
          ))}
        </div>
      </div>

      <label className="alan">
        <span>Yan öneri notu</span>
        <input
          className="girdi"
          value={yanNot}
          onChange={(e) => setYanNot(e.target.value)}
          placeholder={YAN_VARSAYILAN_NOT[yanTip]}
        />
      </label>

      <label className="alan">
        <span>Tarif linki (opsiyonel)</span>
        <input
          className="girdi"
          type="url"
          inputMode="url"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://…"
        />
      </label>

      <label className="alan">
        <span>Malzemeler (virgülle ayır)</span>
        <textarea
          ref={malzemeRef}
          className="girdi"
          rows={3}
          value={malzemeMetni}
          onChange={(e) => setMalzemeMetni(e.target.value)}
          placeholder="kıyma, soğan, domates, salça"
        />
      </label>
      {oneriler.length > 0 && (
        <div className="oneriler">
          {oneriler.map((m) => (
            <button
              key={m}
              type="button"
              className={`cip cip-kucuk ${oneriHavuzu.stokAdlari.includes(m) ? 'cip-stok' : ''}`}
              onClick={() => oneriSec(m)}
            >
              {m}
            </button>
          ))}
        </div>
      )}
      {girilenler.length > 0 && (
        <p className="soluk kucuk">
          {girilenler.length} malzeme: {girilenler.map(buyukBasla).join(' · ')}
        </p>
      )}
    </Modal>
  )
}
