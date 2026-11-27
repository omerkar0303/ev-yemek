import type { GecmisKayit, StokDurum, Tarif, YanOneriTipi, Zorluk } from './types'

/** ÇOK ÖNEMLİ: Tüm malzeme eşleştirmeleri bu fonksiyondan geçer (İ/ı hatası olmasın). */
export const norm = (s: string): string => s.toLocaleLowerCase('tr-TR').trim()

/** Görüntüleme için ilk harfi büyüt (Türkçe uyumlu). */
export const buyukBasla = (s: string): string =>
  s ? s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1) : s

export const trSirala = (a: string, b: string) => a.localeCompare(b, 'tr')

export const KISILER = ['Ömer', 'Yusuf', 'Yunus', 'Akif', 'Şengül'] as const

export const ZORLUK_ETIKET: Record<Zorluk, string> = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor' }

export const DURUM_ETIKET: Record<StokDurum, string> = { cok: 'Çok', orta: 'Orta', az: 'Az', bitti: 'Bitti' }
export const DURUMLAR: StokDurum[] = ['cok', 'orta', 'az', 'bitti']
/** Stok sıralaması: önce bitti, sonra az, orta, en son çok. */
export const DURUM_SIRA: Record<StokDurum, number> = { bitti: 0, az: 1, orta: 2, cok: 3 }

export const YAN_TIP_ETIKET: Record<YanOneriTipi, string> = {
  pilav_makarna: 'Pilav / Makarna ile',
  corba_salata: 'Çorba / Salata ile',
}
export const YAN_ETIKETLER: Record<YanOneriTipi, string[]> = {
  pilav_makarna: ['Pirinç Pilavı', 'Bulgur Pilavı', 'Makarna', 'Cacık'],
  corba_salata: ['Mercimek Çorbası', 'Ezogelin', 'Yayla Çorbası', 'Salata', 'Ayran'],
}
export const YAN_VARSAYILAN_NOT: Record<YanOneriTipi, string> = {
  pilav_makarna: 'Yanına pirinç pilavı, bulgur veya makarna gider',
  corba_salata: 'Tek başına ağır; yanına çorba, salata veya ayran yeter',
}

export const yanNotu = (t: Tarif) => t.yan_oneri_notu?.trim() || YAN_VARSAYILAN_NOT[t.yan_oneri_tipi]

/** "patates, Soğan ,  soğan" -> ['patates', 'soğan'] */
export function malzemeAyristir(metin: string): string[] {
  const sonuc: string[] = []
  for (const parca of metin.split(',')) {
    const m = norm(parca)
    if (m && !sonuc.includes(m)) sonuc.push(m)
  }
  return sonuc
}

export const tarifMalzemeleri = (t: Tarif) => malzemeAyristir(t.malzemeler.join(','))

/** Sadece http/https linklerine izin ver. */
export function guvenliLink(link: string | null | undefined): string | null {
  if (!link) return null
  try {
    const u = new URL(link)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

export const nefisAramaLinki = (ad: string) =>
  'https://www.nefisyemektarifleri.com/ara/?s=' + encodeURIComponent(ad)

/** Son 7 gün içinde yapılmış yemekleri havuzdan çıkar. */
export function sonYediGunHaric(tarifler: Tarif[], gecmis: GecmisKayit[]): Tarif[] {
  const sinir = Date.now() - 7 * 24 * 60 * 60 * 1000
  const idler = new Set<string>()
  const adlar = new Set<string>()
  for (const g of gecmis) {
    if (new Date(g.tarih).getTime() >= sinir) {
      if (g.tarif_id) idler.add(g.tarif_id)
      adlar.add(norm(g.yemek_adi))
    }
  }
  return tarifler.filter((t) => !idler.has(t.id) && !adlar.has(norm(t.ad)))
}

export function rastgele<T>(dizi: T[]): T | undefined {
  return dizi[Math.floor(Math.random() * dizi.length)]
}

export function karistir<T>(dizi: T[]): T[] {
  const a = [...dizi]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function agirlikliSec<T>(dizi: T[], agirlik: (x: T) => number): T | undefined {
  const toplam = dizi.reduce((s, x) => s + agirlik(x), 0)
  let r = Math.random() * toplam
  for (const x of dizi) {
    r -= agirlik(x)
    if (r < 0) return x
  }
  return dizi[dizi.length - 1]
}

export function goreceliGun(iso: string): string {
  const d = new Date(iso)
  const bugun = new Date()
  const gun = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const fark = Math.round((gun(bugun) - gun(d)) / 86400000)
  if (fark <= 0) return 'Bugün'
  if (fark === 1) return 'Dün'
  if (fark < 7) return `${fark} gün önce`
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
}

export function tarihSaat(iso: string): string {
  return new Date(iso).toLocaleString('tr-TR', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })
}
