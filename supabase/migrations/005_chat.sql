-- =====================================================
-- KostFinder: 2-Way Realtime Chat (Conversations & Messages)
-- File: 005_chat.sql
-- =====================================================

-- 1. TABEL CONVERSATIONS (Wadah / Room Obrolan) ----------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  seeker_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  last_message text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  -- Mencegah duplikasi room untuk pencari, pemilik, dan kost yang sama
  unique (listing_id, seeker_id, owner_id)
);

create index conversations_seeker_idx on public.conversations (seeker_id, updated_at desc);
create index conversations_owner_idx on public.conversations (owner_id, updated_at desc);

-- 2. TABEL MESSAGES (Isi Gelembung Chat) ----------------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (trim(content) <> ''),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index messages_conversation_idx on public.messages (conversation_id, created_at asc);

-- 3. TRIGGER: Update pratinjau pesan terakhir otomatis ---
create or replace function public.handle_new_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations
  set
    last_message = new.content,
    updated_at = new.created_at
  where id = new.conversation_id;
  return new;
end $$;

create trigger on_message_inserted
after insert on public.messages
for each row execute function public.handle_new_message();

-- 4. ROW LEVEL SECURITY (RLS) ---------------------------
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

-- Conversations: hanya seeker atau owner yang terlibat yang bisa melihat & membuat room
create policy "conv_read" on public.conversations for select
  using (auth.uid() = seeker_id or auth.uid() = owner_id);

create policy "conv_insert" on public.conversations for insert
  with check (auth.uid() = seeker_id);

create policy "conv_update" on public.conversations for update
  using (auth.uid() = seeker_id or auth.uid() = owner_id);

-- Messages: hanya anggota percakapan yang bisa membaca & mengirim pesan
create policy "msg_read" on public.messages for select
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.seeker_id = auth.uid() or c.owner_id = auth.uid())
    )
  );

create policy "msg_insert" on public.messages for insert
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.seeker_id = auth.uid() or c.owner_id = auth.uid())
    )
  );

-- Mengizinkan lawan bicara menandai pesan sebagai sudah dibaca (is_read = true)
create policy "msg_update_read" on public.messages for update
  using (
    sender_id <> auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.seeker_id = auth.uid() or c.owner_id = auth.uid())
    )
  );

-- 5. MIGRASI DATA LAMA DARI TABEL INQUIRIES -------------
-- Memindahkan pesan lama (seperti pesan dari "john") agar tidak hilang
do $$
declare
  inq record;
  conv_id uuid;
  listing_owner uuid;
begin
  for inq in select * from public.inquiries order by created_at asc loop
    select owner_id into listing_owner from public.listings where id = inq.listing_id;
    
    if listing_owner is not null then
      insert into public.conversations (listing_id, seeker_id, owner_id, created_at, updated_at)
      values (inq.listing_id, inq.seeker_id, listing_owner, inq.created_at, inq.created_at)
      on conflict (listing_id, seeker_id, owner_id) do update set updated_at = excluded.updated_at
      returning id into conv_id;

      insert into public.messages (conversation_id, sender_id, content, created_at)
      values (conv_id, inq.seeker_id, inq.message, inq.created_at);
    end if;
  end loop;
end $$;

-- 6. AKTIFKAN SUPABASE REALTIME -------------------------
alter publication supabase_realtime add table public.conversations;
alter publication supabase_realtime add table public.messages;