-- Community Rep — Grátis: 6 pesquisas POR SEMANA; Pro: 10 pesquisas POR DIA.
-- Acrescenta o período 'week' (semana de segunda a domingo, hora de Lisboa). Idempotente.

alter table public.plans drop constraint if exists plans_period_check;
alter table public.plans add constraint plans_period_check check (period in ('day', 'week', 'month'));
update public.plans set monthly_searches = 6, period = 'week' where id = 'free';
update public.plans set monthly_searches = 10, period = 'day' where id = 'pro';

create or replace function public.quota_period_start(p_period text) returns timestamptz
language sql stable set search_path = public as $$
  select date_trunc(case p_period when 'day' then 'day' when 'week' then 'week' else 'month' end,
                    now() at time zone 'Europe/Lisbon') at time zone 'Europe/Lisbon';
$$;

create or replace function public.quota_period_end(p_period text) returns timestamptz
language sql stable set search_path = public as $$
  select (date_trunc(case p_period when 'day' then 'day' when 'week' then 'week' else 'month' end,
                     now() at time zone 'Europe/Lisbon')
          + case p_period when 'day' then interval '1 day' when 'week' then interval '7 days' else interval '1 month' end)
         at time zone 'Europe/Lisbon';
$$;

revoke all on function public.quota_period_start(text) from public, anon;
revoke all on function public.quota_period_end(text) from public, anon;
grant execute on function public.quota_period_start(text) to authenticated;
grant execute on function public.quota_period_end(text) to authenticated;
