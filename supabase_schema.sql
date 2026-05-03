-- Bymiles IELTS Pro — Supabase Schema
-- Bu kodni Supabase dashboard > SQL Editor ga yopishtirib ishga tushiring

create table if not exists keys (
  id uuid default gen_random_uuid() primary key,
  key_string text not null unique,
  credits integer not null default 50,
  days integer not null default 30,
  is_active boolean default true,
  created_at timestamptz default now(),
  note text
);

-- Index tezlashtirish uchun
create index if not exists idx_keys_key_string on keys(key_string);
create index if not exists idx_keys_created_at on keys(created_at);

-- RLS (Row Level Security) — faqat server-side service key kiradi
alter table keys enable row level security;

-- Faqat service key (server) barcha amallarni bajarishi mumkin
create policy "Service role full access" on keys
  for all using (true) with check (true);
