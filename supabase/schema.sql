-- =====================================================================
-- Ev Yemek — Veritabanı Şeması
-- Supabase > SQL Editor'e yapıştırıp "Run" de. Tekrar çalıştırılabilir.
-- =====================================================================

-- ---------- 1. TARİFLER ----------
create table if not exists public.tarifler (
  id               uuid primary key default gen_random_uuid(),
  ad               text not null,
  zorluk           text not null default 'orta'
                   check (zorluk in ('kolay', 'orta', 'zor')),
  yan_oneri_tipi   text not null default 'pilav_makarna'
                   check (yan_oneri_tipi in ('pilav_makarna', 'corba_salata')),
  yan_oneri_notu   text,
  link             text,
  malzemeler       text[] not null default '{}',
  olusturma_tarihi timestamptz not null default now()
);

-- ---------- 2. STOK (aylık toptancı kileri) ----------
create table if not exists public.stok (
  id                uuid primary key default gen_random_uuid(),
  malzeme_adi       text not null unique,   -- normalize edilmiş (tr-TR küçük harf, trim)
  durum             text not null default 'cok'
                    check (durum in ('cok', 'orta', 'az', 'bitti')),
  guncelleme_tarihi timestamptz not null default now()
);

-- ---------- 3. MARKET LİSTESİ (günlük alışveriş) ----------
create table if not exists public.market_listesi (
  id             uuid primary key default gen_random_uuid(),
  malzeme_adi    text not null unique,      -- normalize edilmiş
  alindi         boolean not null default false,
  eklenme_tarihi timestamptz not null default now()
);

-- ---------- 4. GEÇMİŞ ----------
create table if not exists public.gecmis (
  id         uuid primary key default gen_random_uuid(),
  tarih      timestamptz not null default now(),
  yemek_adi  text not null,
  yapan_kisi text not null,
  tarif_id   uuid references public.tarifler(id) on delete set null
);

create index if not exists gecmis_tarih_idx on public.gecmis (tarih desc);

-- ---------- stok.guncelleme_tarihi otomatik güncellensin ----------
create or replace function public.stok_guncelleme_tarihi()
returns trigger
language plpgsql
as $$
begin
  new.guncelleme_tarihi := now();
  return new;
end;
$$;

drop trigger if exists stok_guncelleme_tarihi_trg on public.stok;
create trigger stok_guncelleme_tarihi_trg
  before update on public.stok
  for each row execute function public.stok_guncelleme_tarihi();

-- =====================================================================
-- ROW LEVEL SECURITY: sadece giriş yapmış (authenticated) kullanıcılar
-- =====================================================================
alter table public.tarifler       enable row level security;
alter table public.stok           enable row level security;
alter table public.market_listesi enable row level security;
alter table public.gecmis         enable row level security;

do $$
declare
  t   text;
  cmd text;
begin
  foreach t in array array['tarifler', 'stok', 'market_listesi', 'gecmis'] loop
    foreach cmd in array array['select', 'insert', 'update', 'delete'] loop
      execute format('drop policy if exists %I on public.%I', t || '_' || cmd || '_auth', t);
    end loop;

    execute format(
      'create policy %I on public.%I for select to authenticated using (true)',
      t || '_select_auth', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (true)',
      t || '_insert_auth', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using (true) with check (true)',
      t || '_update_auth', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (true)',
      t || '_delete_auth', t);
  end loop;
end;
$$;

-- anon rolünün hiçbir yetkisi olmasın (RLS zaten engeller, bu ekstra güvenlik)
revoke all on public.tarifler, public.stok, public.market_listesi, public.gecmis from anon;
grant select, insert, update, delete
  on public.tarifler, public.stok, public.market_listesi, public.gecmis
  to authenticated;

-- =====================================================================
-- REALTIME: değişiklikler tüm telefonlara anında gitsin
-- =====================================================================
do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;

  foreach t in array array['tarifler', 'stok', 'market_listesi', 'gecmis'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
