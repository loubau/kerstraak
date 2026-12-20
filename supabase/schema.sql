-- Kerstraak 2026 — Supabase Database Schema
-- Voer dit script eenmalig uit in je Supabase SQL Editor (https://supabase.com/dashboard).
-- Geen wachtwoord of login nodig: open RLS zodat de hele familie via de gedeelde link kan bewerken.

create table if not exists public.kerstraak_state (
  id text primary key default 'kerst-2026',
  state jsonb not null,
  updated_at timestamptz not null default now()
);

-- Open lees- en schrijfrechten voor de gedeelde familielink (anon & authenticated)
alter table public.kerstraak_state enable row level security;

drop policy if exists "Kerstraak open read" on public.kerstraak_state;
create policy "Kerstraak open read"
  on public.kerstraak_state
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Kerstraak open insert" on public.kerstraak_state;
create policy "Kerstraak open insert"
  on public.kerstraak_state
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Kerstraak open update" on public.kerstraak_state;
create policy "Kerstraak open update"
  on public.kerstraak_state
  for update
  to anon, authenticated
  using (true)
  with check (true);

-- Real-time updates inschakelen zodat wijzigingen direct bij anderen zichtbaar zijn
alter publication supabase_realtime add table public.kerstraak_state;
