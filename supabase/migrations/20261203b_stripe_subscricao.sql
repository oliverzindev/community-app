-- Subscrição Pro pela Stripe.
-- Só o servidor (webhook da Stripe, com a chave service_role) muda o plano por pagamento.
-- Cada pessoa lê o estado da sua subscrição (RLS de leitura já existente em profiles).
alter table public.profiles
  add column if not exists stripe_subscription_id text,
  add column if not exists subscription_status text,
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists first_paid_at timestamptz;

create unique index if not exists profiles_stripe_customer on public.profiles (stripe_customer_id) where stripe_customer_id is not null;

create or replace function public.stripe_sync(
  p_user uuid, p_customer text, p_sub text, p_status text, p_period_end timestamptz, p_cancel boolean
) returns void
language plpgsql security definer set search_path = public as $$
declare
  ativo boolean := p_status in ('active', 'trialing', 'past_due');
begin
  insert into public.profiles (user_id) values (p_user) on conflict do nothing;
  update public.profiles set
    stripe_customer_id   = coalesce(p_customer, stripe_customer_id),
    stripe_subscription_id = p_sub,
    subscription_status  = p_status,
    plan_renews_at       = p_period_end,
    cancel_at_period_end = coalesce(p_cancel, false),
    first_paid_at        = case when ativo and first_paid_at is null then now() else first_paid_at end,
    -- o pagamento manda no plano pro/free; outros planos dados à mão (ex.: admin) não são tocados
    plan = case when ativo then 'pro' when plan = 'pro' then 'free' else plan end
  where user_id = p_user;
end $$;

revoke all on function public.stripe_sync(uuid, text, text, text, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.stripe_sync(uuid, text, text, text, timestamptz, boolean) to service_role;
