-- Limites de uso (rate limit) para as rotas que gastam dinheiro em APIs pagas.
-- Conta pedidos por utilizador (ou por IP, sem conta) numa janela de tempo.
-- O site chama rate_hit(...) antes de gastar; se devolver false, responde "muitos pedidos".

create table if not exists public.rate_hits (
  id bigserial primary key,
  k text not null,          -- "u:<uid>" ou "ip:<hash do IP>"
  bucket text not null,     -- ex.: "produto:h", "produto:d"
  at timestamptz not null default now()
);
create index if not exists rate_hits_k_bucket_at on public.rate_hits (k, bucket, at desc);
alter table public.rate_hits enable row level security;  -- sem políticas: ninguém lê nem escreve diretamente

create or replace function public.rate_hit(p_bucket text, p_max int, p_window_s int, p_ip text default null)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  key text;
  used int;
begin
  if auth.uid() is not null then key := 'u:' || auth.uid()::text;
  elsif p_ip is not null and length(p_ip) between 8 and 80 then key := 'ip:' || p_ip;
  else return false;
  end if;
  if p_max < 1 or p_window_s < 1 or p_window_s > 2 * 86400 then return false; end if;

  -- evita que dois pedidos ao mesmo tempo passem o limite
  perform pg_advisory_xact_lock(hashtext(key || '|' || p_bucket));
  select count(*) into used from public.rate_hits
   where k = key and bucket = left(p_bucket, 40) and at > now() - make_interval(secs => p_window_s);
  if used >= p_max then return false; end if;

  insert into public.rate_hits (k, bucket) values (key, left(p_bucket, 40));
  -- limpeza ocasional (registos com mais de 2 dias)
  if random() < 0.01 then delete from public.rate_hits where at < now() - interval '2 days'; end if;
  return true;
end $$;

revoke all on function public.rate_hit(text, int, int, text) from public;
grant execute on function public.rate_hit(text, int, int, text) to anon, authenticated;
