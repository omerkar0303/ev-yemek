import { useEffect, useMemo, useRef, useState } from 'react'
import { useVeri } from '../veri'
import type { StokKalem, Tarif } from '../types'
import {
  agirlikliSec,
  goreceliGun,
  karistir,
  norm,
  rastgele,
  sonYediGunHaric,
  tarifMalzemeleri,
  yanNotu,
  YAN_TIP_ETIKET,
} from '../utils'
import { ZorlukRozet } from './Rozet'

type Mod = 'kart' | 'cark'

export default function YemekSec({ onDetay }: { onDetay: (id: string) => void }) {
  const { tarifler, gecmis } = useVeri()
  const [mod, setMod] = useState<Mod>(() => (localStorage.getItem('evyemek-mod') === 'cark' ? 'cark' : 'kart'))
  const havuz = useMemo(() => sonYediGunHaric(tarifler, gecmis), [tarifler, gecmis])
  const haricSayisi = tarifler.length - havuz.length

  const modDegistir = (m: Mod) => {
    setMod(m)
    localStorage.setItem('evyemek-mod', m)
  }

  return (
    <div className="yemek-sec">
      <div className="segment">
        <button className={mod === 'kart' ? 'aktif' : ''} onClick={() => modDegistir('kart')}>
          🃏 Kart Modu
        </button>
        <button className={mod === 'cark' ? 'aktif' : ''} onClick={() => modDegistir('cark')}>
          🎡 Çark
        </button>
      </div>

      <p className="havuz-bilgi">
        Havuzda <b>{havuz.length}</b> yemek
        {haricSayisi > 0 && <> · son 7 günde yapılan {haricSayisi} yemek hariç</>}
      </p>

      {havuz.length === 0 ? (
        <div className="kart bos-durum">
          <div className="bos-ikon">🤷</div>
          <p>Havuzda yemek kalmadı. Tarifler sekmesinden yeni tarif ekleyebilirsin.</p>
        </div>
      ) : mod === 'kart' ? (
        <KartModu havuz={havuz} onDetay={onDetay} />
      ) : (
        <Cark havuz={havuz} onDetay={onDetay} />
      )}

      <SonYapilanlar />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Kart Modu
// ---------------------------------------------------------------------------
function KartModu({ havuz, onDetay }: { havuz: Tarif[]; onDetay: (id: string) => void }) {
  const { stok } = useVeri()
  const [seciliId, setSeciliId] = useState<string | null>(() => rastgele(havuz)?.id ?? null)
  const [animKey, setAnimKey] = useState(0)
  const secili = havuz.find((t) => t.id === seciliId)

  // Seçili yemek havuzdan çıktıysa (ör. biri yaptı) yenisini seç
  useEffect(() => {
    if (!secili && havuz.length) setSeciliId(rastgele(havuz)!.id)
  }, [secili, havuz])

  const gec = () => {
    const digerleri = havuz.filter((t) => t.id !== seciliId)
    const yeni = rastgele(digerleri.length ? digerleri : havuz)
    if (yeni) {
      setSeciliId(yeni.id)
      setAnimKey((k) => k + 1)
    }
  }

  if (!secili) return null
  const { evde, toplam } = malzemeOzeti(secili, stok)

  return (
    <div key={animKey} className="kart tarif-kart kart-giris">
      <div className="tarif-kart-ust">
        <ZorlukRozet zorluk={secili.zorluk} />
        <span className="soluk kucuk">{YAN_TIP_ETIKET[secili.yan_oneri_tipi]}</span>
      </div>
      <h2 className="tarif-kart-ad">{secili.ad}</h2>
      <p className="yan-ozet">🍽️ {yanNotu(secili)}</p>
      <p className="soluk kucuk">
        🧺 {toplam} malzemeden {evde} tanesi evde var
      </p>
      <div className="buton-satir">
        <button className="btn btn-ikincil" onClick={gec}>
          ⏭️ Geç
        </button>
        <button className="btn btn-ana" onClick={() => onDetay(secili.id)}>
          Detay / Bunu Yapacağım
        </button>
      </div>
    </div>
  )
}

function malzemeOzeti(t: Tarif, stok: StokKalem[]) {
  const durum = new Map(stok.map((s) => [norm(s.malzeme_adi), s.durum]))
  const m = tarifMalzemeleri(t)
  const evde = m.filter((x) => {
    const d = durum.get(x)
    return d === 'cok' || d === 'orta' || d === 'az'
  }).length
  return { evde, toplam: m.length }
}

// ---------------------------------------------------------------------------
// Çark
// ---------------------------------------------------------------------------
type Filtre = 'tumu' | 'kolay' | 'ortazor'
const MAKS_DILIM = 10
const SURE_MS = 4800
const RENKLER = ['#ff6b35', '#f7c548', '#4ecdc4', '#ff8fab', '#7b9acc', '#95d5b2', '#c77dff', '#ffa94d', '#63c5da', '#e9c46a']

interface Dilim {
  tarif: Tarif
  bas: number
  bitis: number
  renk: string
}

function ornekle(aday: Tarif[], zorunlu?: Tarif): Tarif[] {
  const digerleri = karistir(aday.filter((t) => t.id !== zorunlu?.id))
  const secilen = zorunlu ? [zorunlu, ...digerleri.slice(0, MAKS_DILIM - 1)] : digerleri.slice(0, MAKS_DILIM)
  return karistir(secilen)
}

function Cark({ havuz, onDetay }: { havuz: Tarif[]; onDetay: (id: string) => void }) {
  const [filtre, setFiltre] = useState<Filtre>('tumu')
  const [gorunen, setGorunen] = useState<Tarif[]>([])
  const [donus, setDonus] = useState(0)
  const [donuyor, setDonuyor] = useState(false)
  const [kazanan, setKazanan] = useState<Tarif | null>(null)
  const zamanlayici = useRef<ReturnType<typeof setTimeout>>(undefined)

  const aday = useMemo(
    () =>
      havuz.filter((t) =>
        filtre === 'tumu' ? true : filtre === 'kolay' ? t.zorluk === 'kolay' : t.zorluk !== 'kolay',
      ),
    [havuz, filtre],
  )
  // Tümü'nde orta ve zor yemekler kolaylardan 2 kat şanslı
  const agirlik = (t: Tarif) => (filtre === 'tumu' && t.zorluk !== 'kolay' ? 2 : 1)

  const adayAnahtar = aday.map((t) => t.id).join(',')
  useEffect(() => {
    if (donuyor) return
    setGorunen(ornekle(aday))
    setKazanan(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adayAnahtar])

  useEffect(() => () => clearTimeout(zamanlayici.current), [])

  const dilimler = dilimHesapla(gorunen, agirlik)

  const cevir = () => {
    if (donuyor || aday.length === 0) return
    const secilen = agirlikliSec(aday, agirlik)!
    const yeniGorunen = ornekle(aday, secilen)
    const yeniDilimler = dilimHesapla(yeniGorunen, agirlik)
    const d = yeniDilimler.find((x) => x.tarif.id === secilen.id)!
    const pay = (d.bitis - d.bas) * 0.15
    const hedef = d.bas + pay + Math.random() * (d.bitis - d.bas - 2 * pay)
    const mevcutMod = ((donus % 360) + 360) % 360
    const fark = (((360 - hedef - mevcutMod) % 360) + 360) % 360

    setGorunen(yeniGorunen)
    setKazanan(null)
    setDonuyor(true)
    setDonus(donus + 360 * 6 + fark)
    zamanlayici.current = setTimeout(() => {
      setDonuyor(false)
      setKazanan(secilen)
      navigator.vibrate?.(60)
    }, SURE_MS)
  }

  return (
    <div className="cark-alan">
      <div className="segment segment-kucuk">
        {(
          [
            ['tumu', 'Tümü'],
            ['kolay', 'Kolay'],
            ['ortazor', 'Orta-Zor'],
          ] as [Filtre, string][]
        ).map(([f, ad]) => (
          <button key={f} className={filtre === f ? 'aktif' : ''} disabled={donuyor} onClick={() => setFiltre(f)}>
            {ad}
          </button>
        ))}
      </div>
      {filtre === 'tumu' && <p className="soluk kucuk ortala">Orta ve zor yemekler 2 kat şanslı 🎯</p>}

      {aday.length === 0 ? (
        <div className="kart bos-durum">
          <p>Bu filtrede havuzda yemek yok.</p>
        </div>
      ) : (
        <>
          <div className="cark-kap">
            <div className="cark-ok" />
            <svg
              className="cark"
              viewBox="-100 -100 200 200"
              style={{
                transform: `rotate(${donus}deg)`,
                transition: donuyor ? `transform ${SURE_MS}ms cubic-bezier(0.15, 0.7, 0.1, 1)` : 'none',
              }}
            >
              <circle r="99" fill="#fff" stroke="#3d2c1e" strokeWidth="2" />
              {dilimler.map((d, i) => (
                <DilimSvg key={d.tarif.id + i} d={d} tek={dilimler.length === 1} />
              ))}
              {dilimler.map((d) => (
                <circle
                  key={'n' + d.tarif.id}
                  r="2.2"
                  fill="#fff"
                  cx={93 * Math.sin((d.bas * Math.PI) / 180)}
                  cy={-93 * Math.cos((d.bas * Math.PI) / 180)}
                />
              ))}
            </svg>
            <button className="cark-merkez" onClick={cevir} disabled={donuyor}>
              {donuyor ? '…' : 'ÇEVİR'}
            </button>
          </div>

          {kazanan && !donuyor && (
            <div className="kart kazanan kart-giris">
              <div className="kazanan-baslik">🎉 Çarkın seçimi</div>
              <h2 className="tarif-kart-ad">{kazanan.ad}</h2>
              <div className="tarif-kart-ust ortala-flex">
                <ZorlukRozet zorluk={kazanan.zorluk} />
              </div>
              <div className="buton-satir">
                <button className="btn btn-ikincil" onClick={cevir}>
                  🔄 Tekrar Çevir
                </button>
                <button className="btn btn-ana" onClick={() => onDetay(kazanan.id)}>
                  Detayına Git →
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function dilimHesapla(tarifler: Tarif[], agirlik: (t: Tarif) => number): Dilim[] {
  const toplam = tarifler.reduce((s, t) => s + agirlik(t), 0)
  let aci = 0
  return tarifler.map((tarif, i) => {
    const genislik = (agirlik(tarif) / toplam) * 360
    const d = { tarif, bas: aci, bitis: aci + genislik, renk: RENKLER[i % RENKLER.length] }
    aci += genislik
    return d
  })
}

const nokta = (aci: number, r: number) => {
  const rad = (aci * Math.PI) / 180
  return `${(r * Math.sin(rad)).toFixed(3)} ${(-r * Math.cos(rad)).toFixed(3)}`
}

function DilimSvg({ d, tek }: { d: Dilim; tek: boolean }) {
  const R = 96
  const orta = (d.bas + d.bitis) / 2
  const genislik = d.bitis - d.bas
  const etiket = d.tarif.ad.length > 17 ? d.tarif.ad.slice(0, 16).trimEnd() + '…' : d.tarif.ad
  const solda = orta > 180
  const yazi = (
    <text
      transform={solda ? `rotate(${orta + 90}) translate(${-R * 0.9} 0)` : `rotate(${orta - 90}) translate(${R * 0.9} 0)`}
      textAnchor={solda ? 'start' : 'end'}
      dominantBaseline="middle"
      fontSize={genislik < 30 ? 6.4 : 7.4}
      fontWeight="700"
      fill="#2b1d12"
    >
      {etiket}
    </text>
  )
  if (tek) {
    return (
      <g>
        <circle r={R} fill={d.renk} />
        {yazi}
      </g>
    )
  }
  const buyukYay = genislik > 180 ? 1 : 0
  return (
    <g>
      <path
        d={`M 0 0 L ${nokta(d.bas, R)} A ${R} ${R} 0 ${buyukYay} 1 ${nokta(d.bitis, R)} Z`}
        fill={d.renk}
        stroke="#fff"
        strokeWidth="1.2"
      />
      {yazi}
    </g>
  )
}

// ---------------------------------------------------------------------------
// Son Yapılanlar
// ---------------------------------------------------------------------------
function SonYapilanlar() {
  const { gecmis } = useVeri()
  const son = gecmis.slice(0, 5)
  return (
    <section className="son-yapilanlar">
      <h3>Son Yapılanlar</h3>
      {son.length === 0 ? (
        <p className="soluk kucuk">Henüz kayıt yok.</p>
      ) : (
        <ul>
          {son.map((g) => (
            <li key={g.id}>
              <span className="sy-ad">{g.yemek_adi}</span>
              <span className="sy-meta">
                {g.yapan_kisi} · {goreceliGun(g.tarih)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
