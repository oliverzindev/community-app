-- Community Rep — painel de admin (só para as contas na tabela public.admins).
-- As funções verificam is_admin() lá dentro: quem não for admin recebe erro, mesmo chamando a API diretamente.

create or replace function public.admin_stats() returns json
language plpgsql stable security definer set search_path = public, auth as $$
declare
  tz text := 'Europe/Lisbon';
  today_start timestamptz := date_trunc('day', now() at time zone tz) at time zone tz;
  month_start timestamptz := date_trunc('month', now() at time zone tz) at time zone tz;
  since timestamptz := today_start - interval '29 days';
  out json;
begin
  if not public.is_admin() then
    raise exception 'apenas para administradores' using errcode = '42501';
  end if;
  select json_build_object(
    'generated_at', now(),
    'totals', json_build_object(
      'users', (select count(*) from auth.users),
      'users_confirmed', (select count(*) from auth.users where email_confirmed_at is not null),
      'users_7d', (select count(*) from auth.users where created_at >= today_start - interval '6 days'),
      'pro', (select count(*) from public.profiles where plan = 'pro'),
      'searches_today', (select count(*) from public.search_log where counted and created_at >= today_start),
      'searches_month', (select count(*) from public.search_log where counted and created_at >= month_start),
      'requests_month', (select count(*) from public.search_log where created_at >= month_start),
      'cost_today_cny', (select coalesce(sum(cost_cny), 0) from public.search_log where created_at >= today_start),
      'cost_month_cny', (select coalesce(sum(cost_cny), 0) from public.search_log where created_at >= month_start),
      'photo_month', (select count(*) from public.search_log where counted and kind = 'photo' and created_at >= month_start),
      'avg_ms_month', (select coalesce(round(avg(took_ms)), 0) from public.search_log where created_at >= month_start and took_ms > 0),
      'empty_month', (select count(*) from public.search_log where counted and items = 0 and created_at >= month_start)
    ),
    'daily', (
      select json_agg(json_build_object('day', d::date, 'signups', coalesce(s.n, 0), 'searches', coalesce(q.n, 0), 'cost_cny', coalesce(q.c, 0)) order by d)
      from generate_series(since at time zone tz, today_start at time zone tz, interval '1 day') d
      left join (select (created_at at time zone tz)::date as dia, count(*) n from auth.users where created_at >= since group by 1) s on s.dia = d::date
      left join (select (created_at at time zone tz)::date as dia, count(*) filter (where counted) n, sum(cost_cny) c from public.search_log where created_at >= since group by 1) q on q.dia = d::date
    ),
    'top_terms', (
      select coalesce(json_agg(t order by t.n desc), '[]'::json) from (
        select lower(q) as q, count(*) n, count(distinct user_id) people
        from public.search_log where counted and created_at >= since group by lower(q) order by count(*) desc limit 15
      ) t
    ),
    'users', (
      select coalesce(json_agg(u order by u.last_search desc nulls last, u.created_at desc), '[]'::json) from (
        select au.id, au.email, au.created_at, au.email_confirmed_at is not null as confirmed,
               coalesce(p.plan, 'free') plan, (a.user_id is not null) as admin,
               (select count(*) from public.search_log l where l.user_id = au.id and l.counted and l.created_at >= month_start) as month_searches,
               (select count(*) from public.search_log l where l.user_id = au.id and l.counted) as total_searches,
               (select coalesce(sum(cost_cny), 0) from public.search_log l where l.user_id = au.id and l.created_at >= month_start) as month_cost_cny,
               (select max(created_at) from public.search_log l where l.user_id = au.id) as last_search,
               pl.monthly_searches as plan_limit
        from auth.users au
        left join public.profiles p on p.user_id = au.id
        left join public.plans pl on pl.id = coalesce(p.plan, 'free')
        left join public.admins a on a.user_id = au.id
        order by au.created_at desc limit 500
      ) u
    ),
    'recent', (
      select coalesce(json_agg(r order by r.created_at desc), '[]'::json) from (
        select l.created_at, au.email, l.q, l.q_zh, l.kind, l.page, l.counted, l.items, l.took_ms, l.cost_cny
        from public.search_log l left join auth.users au on au.id = l.user_id
        order by l.created_at desc limit 60
      ) r
    )
  ) into out;
  return out;
end $$;

-- mudar o plano de uma conta à mão (ex.: dar Pro a alguém antes de o Stripe estar ligado)
create or replace function public.admin_set_plan(p_user uuid, p_plan text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'apenas para administradores' using errcode = '42501';
  end if;
  if not exists (select 1 from public.plans where id = p_plan) then
    raise exception 'plano desconhecido: %', p_plan;
  end if;
  insert into public.profiles (user_id, plan) values (p_user, p_plan)
    on conflict (user_id) do update set plan = excluded.plan;
end $$;

revoke all on function public.admin_stats() from public, anon;
revoke all on function public.admin_set_plan(uuid, text) from public, anon;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_set_plan(uuid, text) to authenticated;
