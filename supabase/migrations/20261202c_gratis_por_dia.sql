-- Community Rep — plano Grátis passa a 10 pesquisas POR DIA; o Pro continua 100 por mês.
-- Corre uma vez no SQL Editor do Supabase. Pode voltar a correr (idempotente).

-- 1) Cada plano diz se o limite é por dia ou por mês
alter table public.plans add column if not exists period text not null default 'month';
alter table public.plans drop constraint if exists plans_period_check;
alter table public.plans add constraint plans_period_check check (period in ('day', 'month'));
update public.plans set monthly_searches = 10, period = 'day' where id = 'free';
update public.plans set monthly_searches = 100, period = 'month' where id = 'pro';

-- 2) Início do período atual (dia ou mês, hora de Lisboa)
create or replace function public.quota_period_start(p_period text) returns timestamptz
language sql stable set search_path = public as $$
  select date_trunc(case when p_period = 'day' then 'day' else 'month' end, now() at time zone 'Europe/Lisbon') at time zone 'Europe/Lisbon';
$$;
create or replace function public.quota_period_end(p_period text) returns timestamptz
language sql stable set search_path = public as $$
  select (date_trunc(case when p_period = 'day' then 'day' else 'month' end, now() at time zone 'Europe/Lisbon')
          + case when p_period = 'day' then interval '1 day' else interval '1 month' end) at time zone 'Europe/Lisbon';
$$;

-- 3) Quanto falta no período atual
create or replace function public.search_quota() returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  p record;
  used int;
begin
  if uid is null then return null; end if;
  select pl.id, pl.name, pl.monthly_searches, pl.price_eur, pl.period into p
    from public.profiles pr join public.plans pl on pl.id = pr.plan where pr.user_id = uid;
  if not found then
    insert into public.profiles (user_id) values (uid) on conflict do nothing;
    select id, name, monthly_searches, price_eur, period into p from public.plans where id = 'free';
  end if;
  select count(*) into used from public.search_log
    where user_id = uid and counted and created_at >= public.quota_period_start(p.period);
  return json_build_object('plan', p.id, 'plan_name', p.name, 'limit', p.monthly_searches, 'used', used,
    'remaining', greatest(p.monthly_searches - used, 0),
    'period', p.period,
    'resets_at', public.quota_period_end(p.period),
    'is_admin', public.is_admin());
end $$;

-- 4) Gasta 1 pesquisa (conta no período do plano)
create or replace function public.consume_search(p_q text, p_kind text default 'text', p_marketplace text default 'xianyu') returns json
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  lim int;
  per text;
  used int;
  new_id bigint;
begin
  if uid is null then return json_build_object('ok', false, 'reason', 'auth'); end if;
  insert into public.profiles (user_id) values (uid) on conflict do nothing;
  -- bloqueia o perfil: duas pesquisas ao mesmo tempo não passam o limite
  select pl.monthly_searches, pl.period into lim, per from public.profiles pr join public.plans pl on pl.id = pr.plan
    where pr.user_id = uid for update of pr;
  if public.is_admin() then lim := 1000000; end if;
  select count(*) into used from public.search_log
    where user_id = uid and counted and created_at >= public.quota_period_start(per);
  if used >= lim then
    return json_build_object('ok', false, 'reason', 'limit', 'limit', lim, 'used', used, 'period', per);
  end if;
  insert into public.search_log (user_id, q, kind, marketplace, page, counted)
    values (uid, left(p_q, 200), case when p_kind = 'photo' then 'photo' else 'text' end, left(p_marketplace, 20), 1, true)
    returning id into new_id;
  return json_build_object('ok', true, 'log_id', new_id, 'limit', lim, 'used', used + 1, 'remaining', lim - used - 1, 'period', per);
end $$;

revoke all on function public.quota_period_start(text) from public, anon;
revoke all on function public.quota_period_end(text) from public, anon;
revoke all on function public.search_quota() from public, anon;
revoke all on function public.consume_search(text, text, text) from public, anon;
grant execute on function public.quota_period_start(text) to authenticated;
grant execute on function public.quota_period_end(text) to authenticated;
grant execute on function public.search_quota() to authenticated;
grant execute on function public.consume_search(text, text, text) to authenticated;
