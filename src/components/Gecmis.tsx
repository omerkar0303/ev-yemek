import { supabase } from '../supabase'
import { useIslem, useVeri } from '../veri'
import type { GecmisKayit } from '../types'
import { goreceliGun, tarihSaat } from '../utils'

export default function Gecmis() {
  const { gecmis } = useVeri()
  const islem = useIslem()

  const sil = (g: GecmisKayit) => {
    if (!confirm(`"${g.yemek_adi}" (${g.yapan_kisi}) kaydı silinsin mi?`)) return
    void islem(() => supabase.from('gecmis').delete().eq('id', g.id), ['gecmis'], 'Kayıt silindi')
  }

  if (gecmis.length === 0) {
    return (
      <div className="kart bos-durum">
        <div className="bos-ikon">🕘</div>
        <p>Henüz yemek kaydı yok. Yemek Seç ekranından "Bunu Yapacağım" deyince burada görünür.</p>
      </div>
    )
  }

  return (
    <div>
      <p className="soluk kucuk">Son {gecmis.length} kayıt</p>
      <ul className="kart-liste">
        {gecmis.map((g) => (
          <li key={g.id} className="kart gecmis-kart">
            <div className="gecmis-gun">{goreceliGun(g.tarih)}</div>
            <div className="gecmis-orta">
              <div className="gecmis-ad">{g.yemek_adi}</div>
              <div className="soluk kucuk">
                👩‍🍳 {g.yapan_kisi} · {tarihSaat(g.tarih)}
              </div>
            </div>
            <button className="btn-ikon" onClick={() => sil(g)} aria-label="Kaydı sil">
              🗑️
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
