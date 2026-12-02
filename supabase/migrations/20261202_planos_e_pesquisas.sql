-- Community Rep — planos, limite de pesquisas e registo de pesquisas (base do painel de admin).
-- Corre uma vez no SQL Editor do Supabase. Pode voltar a correr sem estragar nada (idempotente).
-- Toda a contagem é feita aqui, no servidor da base de dados: o browser não consegue mexer nela.

-- 1) Planos ------------------------------------------------------------------
create table if not exists public.plans (
  id text primary key,
  name text not null,
  monthly_searches int not null check (monthly_searches >= 0),
  price_eur numeric(8,2) not null default 0
);
insert into public.plans (id, name, monthly_searches, price_eur) values
  ('free', 'Grátis', 10, 0),
  ('pro', 'Pro', 100, 19.90)
on conflict (id) do update set name = excluded.name, monthly_searches = excluded.monthly_searches, price_eur = excluded.price_eur;

-- 2) Perfil de cada conta (plano atual) ---------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' references public.plans (id),
  created_at timestamptz not null default now(),
  stripe_customer_id text,
  plan_renews_at timestamptz
);

-- cria o perfil automaticamente quando alguém se regista
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
-- contas que já existiam antes desta migração
insert into public.profiles (user_id) select id from auth.users on conflict do nothing;

-- 3) Registo de pesquisas (contagem + métricas para o painel) -----------------
create table if not exists public.search_log (
  id bigserial primary key,
  user_id uuid references auth.users (id) on delete set null,
  q text not null,
  q_zh text,
  marketplace text not null default 'xianyu',
  kind text not null default 'text' check (kind in ('text', 'photo')),
  page int not null default 1,
  counted boolean not null default false,  -- true = gastou 1 pesquisa do plano
  items int,
  took_ms int,
  cost_cny numeric(8,3) not null default 0, -- custo estimado da API (¥)
  created_at timestamptz not null default now()
);
create index if not exists search_log_user_month on public.search_log (user_id, created_at) where counted;
create index if not exists search_log_created on public.search_log (created_at);

-- 4) Administradores (tu e o teu sócio) ----------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- 5) Segurança: RLS em tudo ----------------------------------------------------
alter table public.plans enable row level security;
alter table public.profiles enable row level security;
alter table public.search_log enable row level security;
alter table public.admins enable row level security;

drop policy if exists "planos visíveis a todos" on public.plans;
create policy "planos visíveis a todos" on public.plans for select to anon, authenticated using (true);
drop policy if exists "cada um vê o seu perfil" on public.profiles;
create policy "cada um vê o seu perfil" on public.profiles for select to authenticated using (user_id = auth.uid());
drop policy if exists "cada um vê as suas pesquisas" on public.search_log;
create policy "cada um vê as suas pesquisas" on public.search_log for select to authenticated using (user_id = auth.uid());
-- sem políticas de insert/update/delete: só as funções abaixo escrevem; admins não é legível por ninguém
-- privilégios explícitos: ler só o que as políticas deixam; escrever, nunca diretamente
grant select on public.plans to anon, authenticated;
grant select on public.profiles, public.search_log to authenticated;
revoke insert, update, delete, truncate on public.plans, public.profiles, public.search_log from anon, authenticated;
revoke all on public.admins from anon, authenticated;
revoke all on public.profiles, public.search_log from anon;

-- 6) Funções (a única forma de gastar pesquisas) -------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- quanto falta este mês (o mês recomeça no dia 1, hora de Lisboa)
create or replace function public.search_quota() returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  p record;
  used int;
  month_start timestamptz := date_trunc('month', now() at time zone 'Europe/Lisbon') at time zone 'Europe/Lisbon';
begin
  if uid is null then return null; end if;
  select pl.id, pl.name, pl.monthly_searches, pl.price_eur into p
    from public.profiles pr join public.plans pl on pl.id = pr.plan where pr.user_id = uid;
  if not found then
    insert into public.profiles (user_id) values (uid) on conflict do nothing;
    select id, name, monthly_searches, price_eur into p from public.plans where id = 'free';
  end if;
  select count(*) into used from public.search_log where user_id = uid and counted and created_at >= month_start;
  return json_build_object('plan', p.id, 'plan_name', p.name, 'limit', p.monthly_searches, 'used', used,
    'remaining', greatest(p.monthly_searches - used, 0),
    'resets_at', (date_trunc('month', now() at time zone 'Europe/Lisbon') + interval '1 month') at time zone 'Europe/Lisbon',
    'is_admin', public.is_admin());
end $$;

-- gasta 1 pesquisa (pesquisa nova, texto ou foto). Devolve o id do registo ou o motivo da recusa.
create or replace function public.consume_search(p_q text, p_kind text default 'text', p_marketplace text default 'xianyu') returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  lim int;
  used int;
  new_id bigint;
  month_start timestamptz := date_trunc('month', now() at time zone 'Europe/Lisbon') at time zone 'Europe/Lisbon';
begin
  if uid is null then return json_build_object('ok', false, 'reason', 'auth'); end if;
  insert into public.profiles (user_id) values (uid) on conflict do nothing;
  -- bloqueia o perfil: duas pesquisas ao mesmo tempo não passam o limite
  select pl.monthly_searches into lim from public.profiles pr join public.plans pl on pl.id = pr.plan
    where pr.user_id = uid for update of pr;
  -- admins não têm limite
  if public.is_admin() then lim := 1000000; end if;
  select count(*) into used from public.search_log where user_id = uid and counted and created_at >= month_start;
  if used >= lim then
    return json_build_object('ok', false, 'reason', 'limit', 'limit', lim, 'used', used);
  end if;
  insert into public.search_log (user_id, q, kind, marketplace, page, counted)
    values (uid, left(p_q, 200), case when p_kind = 'photo' then 'photo' else 'text' end, left(p_marketplace, 20), 1, true)
    returning id into new_id;
  return json_build_object('ok', true, 'log_id', new_id, 'limit', lim, 'used', used + 1, 'remaining', lim - used - 1);
end $$;

-- páginas seguintes da MESMA pesquisa (descer na lista): não gastam, mas só valem
-- para uma pesquisa que a pessoa pagou nas últimas 3 horas
create or replace function public.log_search_page(p_q text, p_page int, p_marketplace text default 'xianyu') returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  new_id bigint;
begin
  if uid is null then return json_build_object('ok', false, 'reason', 'auth'); end if;
  if not exists (select 1 from public.search_log where user_id = uid and counted and q = left(p_q, 200)
                 and created_at > now() - interval '3 hours') then
    return json_build_object('ok', false, 'reason', 'not_searched');
  end if;
  insert into public.search_log (user_id, q, marketplace, page, counted)
    values (uid, left(p_q, 200), left(p_marketplace, 20), greatest(p_page, 2), false)
    returning id into new_id;
  return json_build_object('ok', true, 'log_id', new_id);
end $$;

-- completa o registo com o resultado (só o dono do registo, nos primeiros 2 minutos)
create or replace function public.finish_search(p_log_id bigint, p_items int, p_took_ms int, p_q_zh text, p_cost_cny numeric) returns void
language sql volatile security definer set search_path = public as $$
  update public.search_log set items = p_items, took_ms = p_took_ms, q_zh = left(p_q_zh, 200), cost_cny = least(greatest(p_cost_cny, 0), 5)
   where id = p_log_id and user_id = auth.uid() and created_at > now() - interval '2 minutes';
$$;

-- 7) Permissões: só contas com sessão chamam as funções -------------------------
revoke all on function public.search_quota() from public, anon;
revoke all on function public.consume_search(text, text, text) from public, anon;
revoke all on function public.log_search_page(text, int, text) from public, anon;
revoke all on function public.finish_search(bigint, int, int, text, numeric) from public, anon;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.search_quota() to authenticated;
grant execute on function public.consume_search(text, text, text) to authenticated;
grant execute on function public.log_search_page(text, int, text) to authenticated;
grant execute on function public.finish_search(bigint, int, int, text, numeric) to authenticated;
grant execute on function public.is_admin() to authenticated;
