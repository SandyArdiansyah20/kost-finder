-- =====================================================
-- Hunian Saya: tagihan bulanan, peraturan kos, keluhan
-- Jalankan di SQL Editor setelah 001-005 (butuh tabel bookings dari 003). Aman dijalankan ulang.
-- =====================================================

-- 1. Peraturan kos (ditulis pemilik per kos)
alter table public.listings add column if not exists house_rules text;

-- 2. Tabel ------------------------------------------------
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  seq integer not null,
  label text not null,
  due_date date not null,
  amount integer not null check (amount >= 0),
  status text not null default 'unpaid' check (status in ('unpaid','waiting','paid')),
  tenant_note text,
  reported_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (booking_id, seq)
);
create index if not exists invoices_booking_idx on public.invoices (booking_id);

create table if not exists public.maintenance_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  description text,
  status text not null default 'open' check (status in ('open','in_progress','resolved')),
  owner_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists maintenance_booking_idx on public.maintenance_requests (booking_id);

-- 3. Buat tagihan bulanan otomatis (internal, tidak bisa dipanggil dari client) --
--    total_price dibagi rata per bulan; sisa pembagian ditambahkan ke tagihan pertama.
create or replace function public.generate_invoices(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bookings%rowtype;
begin
  select * into b from public.bookings where id = p_booking_id;
  if not found then return; end if;
  insert into public.invoices (booking_id, seq, label, due_date, amount)
  select b.id, g, 'Sewa bulan ke-' || g,
         (b.start_date + make_interval(months => g - 1))::date,
         b.total_price / b.months + case when g = 1 then b.total_price % b.months else 0 end
  from generate_series(1, b.months) g
  on conflict (booking_id, seq) do nothing;
end $$;
revoke execute on function public.generate_invoices(uuid) from public, anon, authenticated;

-- 4. Saat booking DITERIMA, tagihan otomatis dibuat (menggantikan fungsi dari 003) ----
create or replace function public.update_booking_status(p_booking_id uuid, p_status text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  b public.bookings%rowtype;
  l public.listings%rowtype;
begin
  if v_uid is null then raise exception 'Silakan login terlebih dahulu'; end if;

  select * into b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Booking tidak ditemukan'; end if;
  select * into l from public.listings where id = b.listing_id for update;

  if p_status = 'cancelled' then
    if b.tenant_id <> v_uid then raise exception 'Tidak diizinkan'; end if;
    if b.status <> 'pending' then
      raise exception 'Hanya booking yang menunggu konfirmasi yang bisa dibatalkan';
    end if;
  elsif p_status in ('confirmed', 'rejected') then
    if not (l.owner_id = v_uid or public.is_admin()) then raise exception 'Tidak diizinkan'; end if;
    if b.status <> 'pending' then raise exception 'Booking ini sudah diproses'; end if;
    if p_status = 'confirmed' then
      if l.room_available < 1 then raise exception 'Kamar sudah penuh'; end if;
      update public.listings
         set room_available = room_available - 1,
             status = case when room_available - 1 = 0 then 'full' else status end
       where id = l.id;
    end if;
  else
    raise exception 'Status tidak valid';
  end if;

  update public.bookings set status = p_status where id = p_booking_id;
  if p_status = 'confirmed' then perform public.generate_invoices(p_booking_id); end if;
end $$;

-- Booking yang sudah terlanjur diterima sebelum migrasi ini
select public.generate_invoices(id) from public.bookings where status = 'confirmed';

-- 5. Penyewa melapor sudah membayar (unpaid -> waiting) --------
create or replace function public.report_invoice_payment(p_invoice_id uuid, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); i public.invoices%rowtype; b public.bookings%rowtype;
begin
  if v_uid is null then raise exception 'Silakan login terlebih dahulu'; end if;
  select * into i from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Tagihan tidak ditemukan'; end if;
  select * into b from public.bookings where id = i.booking_id;
  if b.tenant_id <> v_uid then raise exception 'Tidak diizinkan'; end if;
  if i.status <> 'unpaid' then raise exception 'Tagihan ini sudah diproses'; end if;
  update public.invoices
     set status = 'waiting', tenant_note = left(nullif(trim(p_note), ''), 300), reported_at = now()
   where id = i.id;
end $$;

-- 6. Pemilik memverifikasi / mengubah status tagihan ---------------
create or replace function public.set_invoice_status(p_invoice_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); i public.invoices%rowtype; v_owner uuid;
begin
  if v_uid is null then raise exception 'Silakan login terlebih dahulu'; end if;
  if p_status not in ('paid', 'unpaid') then raise exception 'Status tidak valid'; end if;
  select * into i from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Tagihan tidak ditemukan'; end if;
  select l.owner_id into v_owner from public.bookings b join public.listings l on l.id = b.listing_id where b.id = i.booking_id;
  if not (v_owner = v_uid or public.is_admin()) then raise exception 'Tidak diizinkan'; end if;
  update public.invoices
     set status = p_status,
         paid_at = case when p_status = 'paid' then now() else null end
   where id = i.id;
end $$;

-- 7. Keluhan / permintaan perawatan --------------------------------
create or replace function public.create_maintenance_request(
  p_booking_id uuid, p_title text, p_description text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); b public.bookings%rowtype; v_id uuid;
begin
  if v_uid is null then raise exception 'Silakan login terlebih dahulu'; end if;
  select * into b from public.bookings where id = p_booking_id;
  if not found or b.tenant_id <> v_uid then raise exception 'Tidak diizinkan'; end if;
  if b.status <> 'confirmed' then raise exception 'Keluhan hanya bisa dikirim untuk sewa yang aktif'; end if;
  if char_length(trim(coalesce(p_title, ''))) < 3 then raise exception 'Judul keluhan minimal 3 karakter'; end if;
  insert into public.maintenance_requests (booking_id, title, description)
  values (p_booking_id, left(trim(p_title), 120), left(nullif(trim(p_description), ''), 1000))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.update_maintenance_request(
  p_request_id uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_owner uuid;
begin
  if v_uid is null then raise exception 'Silakan login terlebih dahulu'; end if;
  if p_status not in ('open', 'in_progress', 'resolved') then raise exception 'Status tidak valid'; end if;
  select l.owner_id into v_owner
    from public.maintenance_requests m
    join public.bookings b on b.id = m.booking_id
    join public.listings l on l.id = b.listing_id
   where m.id = p_request_id;
  if v_owner is null then raise exception 'Keluhan tidak ditemukan'; end if;
  if not (v_owner = v_uid or public.is_admin()) then raise exception 'Tidak diizinkan'; end if;
  update public.maintenance_requests
     set status = p_status, owner_note = left(nullif(trim(p_note), ''), 500), updated_at = now()
   where id = p_request_id;
end $$;

-- 8. RLS: hanya bisa DIBACA langsung; semua perubahan lewat fungsi di atas -----
alter table public.invoices enable row level security;
alter table public.maintenance_requests enable row level security;

-- subquery ke bookings ikut aturan RLS bookings (penyewa, pemilik kos, atau admin)
drop policy if exists "invoices_read" on public.invoices;
create policy "invoices_read" on public.invoices for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));
drop policy if exists "maintenance_read" on public.maintenance_requests;
create policy "maintenance_read" on public.maintenance_requests for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));

-- 9. Hak eksekusi ---------------------------------------------
revoke execute on function public.update_booking_status(uuid, text) from public, anon;
revoke execute on function public.report_invoice_payment(uuid, text) from public, anon;
revoke execute on function public.set_invoice_status(uuid, text) from public, anon;
revoke execute on function public.create_maintenance_request(uuid, text, text) from public, anon;
revoke execute on function public.update_maintenance_request(uuid, text, text) from public, anon;
grant execute on function public.update_booking_status(uuid, text) to authenticated;
grant execute on function public.report_invoice_payment(uuid, text) to authenticated;
grant execute on function public.set_invoice_status(uuid, text) to authenticated;
grant execute on function public.create_maintenance_request(uuid, text, text) to authenticated;
grant execute on function public.update_maintenance_request(uuid, text, text) to authenticated;
