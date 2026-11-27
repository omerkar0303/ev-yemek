import type { StokDurum, Zorluk } from '../types'
import { DURUM_ETIKET, ZORLUK_ETIKET } from '../utils'

export function ZorlukRozet({ zorluk }: { zorluk: Zorluk }) {
  return <span className={`rozet zorluk-${zorluk}`}>{ZORLUK_ETIKET[zorluk]}</span>
}

export function DurumRozet({ durum }: { durum: StokDurum }) {
  return <span className={`rozet durum-${durum}`}>{DURUM_ETIKET[durum]}</span>
}
