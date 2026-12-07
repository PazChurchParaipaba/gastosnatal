-- Execute este SQL no SQL Editor do seu projeto Supabase:
-- https://supabase.com/dashboard/project/groezaseypdbpgymgpvo/sql/new

create table if not exists public.gastos_natal (
  id uuid primary key default gen_random_uuid(),
  descricao text not null,
  valor numeric(12, 2) not null check (valor > 0),
  data date not null,
  pago_por text default '',
  created_at timestamptz not null default now()
);

-- Habilita Row Level Security (RLS)
alter table public.gastos_natal enable row level security;

-- Garante acesso via Data API para a role anon
grant usage on schema public to anon;
grant select, insert, update, delete on table public.gastos_natal to anon;

-- Políticas de acesso para uso sem login (role anon)
create policy "Permitir leitura anon"
  on public.gastos_natal
  for select
  to anon
  using (true);

create policy "Permitir insercao anon"
  on public.gastos_natal
  for insert
  to anon
  with check (true);

create policy "Permitir atualizacao anon"
  on public.gastos_natal
  for update
  to anon
  using (true)
  with check (true);

create policy "Permitir exclusao anon"
  on public.gastos_natal
  for delete
  to anon
  using (true);
