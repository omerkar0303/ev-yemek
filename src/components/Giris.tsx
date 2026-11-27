import { useState, type FormEvent } from 'react'
import { EV_EMAIL, supabase } from '../supabase'

export default function Giris() {
  const [sifre, setSifre] = useState('')
  const [hata, setHata] = useState('')
  const [bekliyor, setBekliyor] = useState(false)

  const gonder = async (e: FormEvent) => {
    e.preventDefault()
    if (!sifre) return
    setBekliyor(true)
    setHata('')
    const { error } = await supabase.auth.signInWithPassword({ email: EV_EMAIL, password: sifre })
    setBekliyor(false)
    if (error) {
      setHata(
        error.message.toLowerCase().includes('invalid')
          ? 'Şifre yanlış. Tekrar dene.'
          : 'Giriş yapılamadı: ' + error.message,
      )
    }
  }

  return (
    <div className="ortala-ekran giris">
      <form className="kart giris-kart" onSubmit={gonder}>
        <div className="giris-logo">🍲</div>
        <h1>Ev Yemek</h1>
        <p className="soluk">Evin ortak şifresini gir</p>
        {/* Şifre yöneticileri için gizli kullanıcı adı alanı (ekranda görünmez) */}
        <input type="email" name="username" autoComplete="username" value={EV_EMAIL} readOnly hidden />
        <input
          className="girdi"
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Şifre"
          value={sifre}
          onChange={(e) => setSifre(e.target.value)}
          autoFocus
        />
        {hata && <p className="hata-metin">{hata}</p>}
        <button className="btn btn-ana btn-genis" disabled={bekliyor || !sifre}>
          {bekliyor ? 'Giriş yapılıyor…' : 'Giriş Yap'}
        </button>
      </form>
    </div>
  )
}
