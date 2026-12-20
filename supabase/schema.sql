-- ============================================================================
--  PADECO 2026 — Skema database Supabase (PostgreSQL)
--  Jalankan seluruh isi file ini di Supabase Dashboard → SQL Editor → Run.
--  Panduan integrasi lengkap ada di README.md bagian "Menghubungkan ke Database".
-- ============================================================================

-- 1. Fungsi bantu: daftar nama harus berisi 1–12 nama, masing-masing 1–80 karakter.
create or replace function public.is_valid_member_list(list text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_length(list, 1), 0) between 1 and 12
     and array_position(list, null) is null
     and not exists (
       select 1
       from unnest(list) as member(name)
       where char_length(btrim(name)) not between 1 and 80
     );
$$;

comment on function public.is_valid_member_list(text[]) is
  'Validasi daftar anggota/tim untuk tabel public.submissions.';

-- 2. Tabel karya peserta.
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  members text[] not null,
  institution text not null,
  youtube_id text not null,
  youtube_url text not null,
  github_url text,
  deployment_url text,
  created_at timestamptz not null default now(),

  constraint submissions_members_valid
    check (public.is_valid_member_list(members)),
  constraint submissions_institution_length
    check (char_length(btrim(institution)) between 2 and 100),
  constraint submissions_youtube_id_format
    check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  constraint submissions_youtube_url_format
    check (youtube_url = 'https://www.youtube.com/watch?v=' || youtube_id),
  -- Nullable agar kompatibel dengan karya lama; kiriman baru wajib diisi lewat API.
  constraint submissions_github_url_format
    check (github_url is null or github_url ~ '^https://github\.com/[A-Za-z0-9-]+/[A-Za-z0-9._-]+$'),
  constraint submissions_deployment_url_format
    check (deployment_url is null or deployment_url ~ '^https?://')
);

comment on table public.submissions is
  'Karya peserta PADECO 2026. Diisi dari formulir publik; dibaca oleh galeri.';

create index if not exists submissions_created_at_idx
  on public.submissions (created_at desc);

-- 3. Keamanan tingkat baris (Row Level Security).
alter table public.submissions enable row level security;

drop policy if exists "Karya dapat dibaca publik" on public.submissions;
create policy "Karya dapat dibaca publik"
  on public.submissions
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Peserta dapat mengirim karya" on public.submissions;
create policy "Peserta dapat mengirim karya"
  on public.submissions
  for insert
  to anon, authenticated
  with check (
    public.is_valid_member_list(members)
    and char_length(btrim(institution)) between 2 and 100
    and youtube_id ~ '^[A-Za-z0-9_-]{11}$'
    and youtube_url = 'https://www.youtube.com/watch?v=' || youtube_id
    and (github_url is null or github_url ~ '^https://github\.com/[A-Za-z0-9-]+/[A-Za-z0-9._-]+$')
    and (deployment_url is null or deployment_url ~ '^https?://')
  );

-- Sengaja tidak ada policy UPDATE/DELETE: pengunjung anonim hanya bisa membaca
-- dan menambah karya. Moderasi/penghapusan dilakukan lewat dashboard Supabase
-- (service role) atau policy tambahan khusus admin.

-- 4. Hak akses kolom: klien hanya boleh mengisi kolom konten.
--    id dan created_at selalu diisi database sehingga tidak dapat dipalsukan.
revoke all on table public.submissions from anon, authenticated;
grant select on table public.submissions to anon, authenticated;
grant insert (members, institution, youtube_id, youtube_url, github_url, deployment_url)
  on table public.submissions to anon, authenticated;

-- ============================================================================
--  CATATAN OPERASIONAL
-- ============================================================================
--  • Menutup pengumpulan otomatis setelah tenggat (23 Des 2026 23.59 WIB):
--    tambahkan syarat berikut pada policy INSERT di atas:
--        and created_at <= timestamptz '2026-12-23 16:59:00+00'
--
--  • Uji cepat setelah dijalankan (sebagai anon dari aplikasi):
--        select id, members, institution, youtube_id, created_at
--        from public.submissions order by created_at desc;
--
--  • Untuk database yang sudah terlanjur dibuat sebelum kolom tautan ada:
--        alter table public.submissions add column if not exists github_url text;
--        alter table public.submissions add column if not exists deployment_url text;
--  • Tidak ada data contoh/dummy yang dimasukkan ke tabel ini.
-- ============================================================================
