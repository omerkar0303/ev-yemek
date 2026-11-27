import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

let acikModalSayisi = 0

export default function Modal({
  baslik,
  onKapat,
  children,
  altKisim,
  kucuk,
}: {
  baslik: ReactNode
  onKapat: () => void
  children: ReactNode
  altKisim?: ReactNode
  kucuk?: boolean
}) {
  const kapatRef = useRef(onKapat)
  kapatRef.current = onKapat

  useEffect(() => {
    acikModalSayisi++
    document.body.classList.add('modal-acik')
    const tus = (e: KeyboardEvent) => {
      if (e.key === 'Escape') kapatRef.current()
    }
    window.addEventListener('keydown', tus)
    return () => {
      window.removeEventListener('keydown', tus)
      acikModalSayisi--
      if (acikModalSayisi <= 0) document.body.classList.remove('modal-acik')
    }
  }, [])

  return createPortal(
    <div className="modal-arka" onClick={(e) => e.target === e.currentTarget && onKapat()}>
      <div className={`modal ${kucuk ? 'modal-kucuk' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-baslik">
          <div className="modal-baslik-metin">{baslik}</div>
          <button className="btn-ikon" onClick={onKapat} aria-label="Kapat">
            ✕
          </button>
        </div>
        <div className="modal-govde">{children}</div>
        {altKisim && <div className="modal-alt">{altKisim}</div>}
      </div>
    </div>,
    document.body,
  )
}
