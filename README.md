# 🍲 Ev Yemek

5 kişilik öğrenci evi için mobil öncelikli ortak yemek planlama uygulaması.
Vite + React + TypeScript + Supabase (PostgreSQL, Auth, Realtime). PWA/Service Worker yok; düz web uygulaması.

**Sekmeler:** Yemek Seç (Kart Modu / Çark) · Tarifler · Stok · Market · Geçmiş

---

## 1. `.env` dosyası

Proje kökünde `.env` dosyası olmalı (örnek: `.env.example`):

```env
VITE_SUPABASE_URL=https://PROJE-ID.supabase.co
VITE_SUPABASE_ANON_KEY=anon-veya-publishable-key
```

Değerler: Supabase → **Project Settings → API Keys** (URL ve *anon / publishable* key).

> ⚠️ **service_role / secret key'i ASLA buraya ya da frontend'e koyma.** Sadece anon/publishable key kullanılır.
> `.env` dosyası `.gitignore` içinde, GitHub'a gitmez.

## 2. Veritabanını kur

Supabase → **SQL Editor → New query**:

1. `supabase/schema.sql` içeriğini yapıştır → **Run**
   (tablolar, RLS politikaları ve Realtime publication)
2. Yeni sorguda `supabase/seed.sql` içeriğini yapıştır → **Run**
   (28 stok ürünü + 51 tarif). Tekrar çalıştırılırsa kopya oluşturmaz.

## 3. Ortak ev hesabını oluştur

1. Supabase → **Authentication → Users → Add user → Create new user**
2. E-posta: `ev@evyemek.com`, şifre: evin ortak şifresi
3. **Auto Confirm User** kutusunu işaretle → Create

**Önemli güvenlik adımı:** Supabase → **Authentication → Sign In / Providers** (veya *Settings*) altında
**"Allow new users to sign up"** seçeneğini **kapat**. Anon key herkese açık bir anahtardır; kayıt açık kalırsa
herhangi biri kendine hesap açıp verilere erişebilir.

Uygulamada sadece şifre sorulur; oturum tarayıcıda kalıcıdır (bir kez girmek yeter). Çıkış için sağ üstteki ⏻ butonu.

## 4. Yerelde çalıştır

```bash
npm install
npm run dev
```

- Bilgisayarda: <http://localhost:5173>
- Telefondan test (aynı Wi-Fi): terminalde yazan `Network: http://192.168.x.x:5173` adresini aç.

Üretim derlemesini denemek için: `npm run build && npm run preview`

## 5. GitHub'a yükle

GitHub'da boş bir repo aç (README eklemeden), sonra proje klasöründe:

```bash
git init
git add .
git commit -m "Ev Yemek ilk sürüm"
git branch -M main
git remote add origin https://github.com/KULLANICI-ADIN/ev-yemek.git
git push -u origin main
```

`git status` çıktısında `.env` görünmemeli (görünürse commit etme).

## 6. Vercel'de yayınla

1. <https://vercel.com> → GitHub ile giriş → **Add New… → Project** → `ev-yemek` reposunu **Import** et
2. Framework Preset: **Vite** (otomatik algılanır). Build: `npm run build`, Output: `dist`
3. **Environment Variables** bölümüne iki değişkeni ekle (Production + Preview + Development):
   - `VITE_SUPABASE_URL` = Supabase URL
   - `VITE_SUPABASE_ANON_KEY` = anon/publishable key
4. **Deploy**. Çıkan `https://….vercel.app` linkini evdekilerle paylaş.

> Değişkenleri deploy'dan **sonra** eklediysen/değiştirdiysen: Deployments → son deploy → **Redeploy**
> (Vite bu değerleri derleme sırasında koda gömer).

Bundan sonra GitHub'a her `git push` yaptığında Vercel otomatik yeniden yayınlar.

**Telefonda kısayol:** Safari → Paylaş → *Ana Ekrana Ekle*; Chrome → ⋮ → *Ana ekrana ekle*.

---

## Notlar

- **Normalizasyon:** Stok, tarif malzemeleri ve market listesindeki tüm isimler `toLocaleLowerCase('tr-TR').trim()`
  ile kaydedilir ve karşılaştırılır (`src/utils.ts → norm`). Böylece "İnce bulgur" ile "ince bulgur" aynı sayılır.
- **Market listesi stoğu değiştirmez.** Kiler stoğu sadece Stok sekmesinden ya da "Bunu Yapacağım" sonrası açılan
  pencereden güncellenir.
- **Son 7 gün kuralı:** Geçmişe son 7 günde kaydedilen yemekler Kart Modu ve Çark havuzundan çıkarılır.
- **Çark olasılığı:** "Tümü" filtresinde orta/zor yemeklerin ağırlığı 2, kolayların 1'dir. Kazanan tüm havuzdan seçilir;
  çarkta okunabilirlik için en fazla 10 dilim gösterilir (kazanan her zaman bunların içindedir).
- **Realtime:** Bir kişi değişiklik yaptığında diğer telefonlar anında güncellenir; uygulama arka plandan öne
  gelince de veriler yeniden çekilir.

## Dosya yapısı

```
supabase/schema.sql      Tablolar, RLS, Realtime
supabase/seed.sql        Başlangıç stoğu + 51 tarif
src/supabase.ts          Supabase istemcisi (kalıcı oturum)
src/veri.tsx             Veri katmanı, Realtime aboneliği, bildirimler
src/utils.ts             norm(), sabitler, yardımcılar
src/components/          Ekranlar (YemekSec, YemekDetay, Tarifler, Stok, Market, Gecmis, Giris, Modal)
src/styles.css           Mobil öncelikli stiller
```
