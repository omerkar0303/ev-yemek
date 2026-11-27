export type Zorluk = 'kolay' | 'orta' | 'zor'
export type YanOneriTipi = 'pilav_makarna' | 'corba_salata'
export type StokDurum = 'cok' | 'orta' | 'az' | 'bitti'

export interface Tarif {
  id: string
  ad: string
  zorluk: Zorluk
  yan_oneri_tipi: YanOneriTipi
  yan_oneri_notu: string | null
  link: string | null
  malzemeler: string[]
  olusturma_tarihi: string
}

export interface StokKalem {
  id: string
  malzeme_adi: string
  durum: StokDurum
  guncelleme_tarihi: string
}

export interface MarketKalem {
  id: string
  malzeme_adi: string
  alindi: boolean
  eklenme_tarihi: string
}

export interface GecmisKayit {
  id: string
  tarih: string
  yemek_adi: string
  yapan_kisi: string
  tarif_id: string | null
}

export type Tablo = 'tarifler' | 'stok' | 'market_listesi' | 'gecmis'
