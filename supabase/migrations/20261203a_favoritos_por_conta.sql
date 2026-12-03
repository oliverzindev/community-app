-- Favoritos guardados na conta (iguais em todos os dispositivos).
-- Cada pessoa só vê, junta e apaga os seus (RLS). Máximo 500 por conta.
create table if not exists public.favorites (
  user_id     uuid not null references auth.users (id) on delete cascade,
  marketplace text not null,
  product_id  text not null,
  product     jsonb not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, marketplace, product_id),
  constraint favorites_product_size check (octet_length(product::text) <= 20000)
);
create index if not exists favorites_user_recent on public.favorites (user_id, created_at desc);

alter table public.favorites enable row level security;

drop policy if exists "favoritos: ver os meus" on public.favorites;
create policy "favoritos: ver os meus" on public.favorites
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "favoritos: juntar aos meus" on public.favorites;
create policy "favoritos: juntar aos meus" on public.favorites
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "favoritos: apagar os meus" on public.favorites;
create policy "favoritos: apagar os meus" on public.favorites
  for delete to authenticated using (user_id = auth.uid());

-- sem update: para mudar, apaga e junta de novo
revoke all on public.favorites from anon;
grant select, insert, delete on public.favorites to authenticated;

-- limite de 500 favoritos por conta
create or replace function public.favorites_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.favorites where user_id = new.user_id) >= 500 then
    raise exception 'FAVORITES_LIMIT' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists favorites_limit on public.favorites;
create trigger favorites_limit before insert on public.favorites
  for each row execute function public.favorites_limit();
