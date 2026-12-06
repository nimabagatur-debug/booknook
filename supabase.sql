-- BookNook / Номын тавиур — run in Supabase → SQL Editor → New query → Run
-- Safe to run again: it only adds what is missing.

create table if not exists public.books (
  id bigint generated always as identity primary key,
  title_mn text not null check (char_length(title_mn) between 1 and 200),
  title_en text not null default '',
  author_mn text not null default '',
  author_en text not null default '',
  genre text not null default 'fiction',
  price int not null check (price > 0 and price <= 5000),
  copies int not null default 1 check (copies >= 0),
  color text not null default '#7a1f2b',
  light boolean not null default false,
  cover_url text,
  pop int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.books add column if not exists cover_url text;

create table if not exists public.rentals (
  id bigint generated always as identity primary key,
  book_id bigint not null references public.books(id) on delete cascade,
  due_date date not null,
  note text,                       -- order code, renter name / phone (admin only)
  returned boolean not null default false,
  returned_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.requests (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 200),
  author text check (char_length(author) <= 200),
  name text check (char_length(name) <= 100),
  phone text check (char_length(phone) <= 30),
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id bigint generated always as identity primary key,
  code text not null check (char_length(code) <= 20),
  name text not null check (char_length(name) between 1 and 100),
  phone text not null check (char_length(phone) <= 30),
  method text not null check (method in ('d', 'p')),   -- d = delivery to city centre, p = pickup point
  district text check (char_length(district) <= 60),
  place text check (char_length(place) <= 400),
  pickup_point text check (char_length(pickup_point) <= 100),
  pickup_day date,
  pickup_time text check (char_length(pickup_time) <= 10),
  plan text check (plan in ('Reader', 'Family')),
  items jsonb not null default '[]',
  total int not null default 0,
  status text not null default 'new' check (status in ('new', 'paid', 'handed', 'cancelled')),
  lang text,
  created_at timestamptz not null default now()
);

alter table public.books enable row level security;
alter table public.rentals enable row level security;
alter table public.requests enable row level security;
alter table public.orders enable row level security;

drop policy if exists "catalog is public" on public.books;
drop policy if exists "admin manages books" on public.books;
drop policy if exists "admin manages rentals" on public.rentals;
drop policy if exists "anyone can request a book" on public.requests;
drop policy if exists "admin manages requests" on public.requests;
drop policy if exists "anyone can place an order" on public.orders;
drop policy if exists "admin manages orders" on public.orders;

-- Everyone can read the catalog; only the signed-in admin can change it
create policy "catalog is public" on public.books for select using (true);
create policy "admin manages books" on public.books for all to authenticated using (true) with check (true);
-- Rentals (with renter notes) are admin-only
create policy "admin manages rentals" on public.rentals for all to authenticated using (true) with check (true);
-- Visitors can send book requests and orders; only the admin can read or change them
create policy "anyone can request a book" on public.requests for insert to anon, authenticated with check (true);
create policy "admin manages requests" on public.requests for all to authenticated using (true) with check (true);
create policy "anyone can place an order" on public.orders for insert to anon, authenticated with check (status = 'new');
create policy "admin manages orders" on public.orders for all to authenticated using (true) with check (true);

-- Public availability: copies out and the earliest return date (no renter details)
create or replace view public.book_status as
  select book_id, count(*)::int as rented, min(due_date) as next_due
  from public.rentals where not returned group by book_id;
grant select on public.book_status to anon, authenticated;

-- Cover photos: public bucket, only the admin can upload or delete
insert into storage.buckets (id, name, public) values ('covers', 'covers', true) on conflict (id) do nothing;
drop policy if exists "admin uploads covers" on storage.objects;
drop policy if exists "admin changes covers" on storage.objects;
drop policy if exists "admin deletes covers" on storage.objects;
create policy "admin uploads covers" on storage.objects for insert to authenticated with check (bucket_id = 'covers');
create policy "admin changes covers" on storage.objects for update to authenticated using (bucket_id = 'covers');
create policy "admin deletes covers" on storage.objects for delete to authenticated using (bucket_id = 'covers');
