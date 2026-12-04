-- Segurança: a contagem dos limites passa a ser feita só pelo servidor (service_role).
-- Antes, qualquer pessoa com a chave pública podia chamar rate_hit com um limite à escolha
-- e encher a tabela (ou gastar o limite de outra pessoa).

create or replace function public.rate_hit_srv(p_key text, p_bucket text, p_max int, p_window_s int)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  used int;
begin
  if p_key is null or length(p_key) not between 3 and 100 then return false; end if;
  if p_max < 1 or p_window_s < 1 or p_window_s > 2 * 86400 then return false; end if;
  perform pg_advisory_xact_lock(hashtext(p_key || '|' || p_bucket));
  select count(*) into used from public.rate_hits
   where k = p_key and bucket = left(p_bucket, 40) and at > now() - make_interval(secs => p_window_s);
  if used >= p_max then return false; end if;
  insert into public.rate_hits (k, bucket) values (p_key, left(p_bucket, 40));
  if random() < 0.01 then delete from public.rate_hits where at < now() - interval '2 days'; end if;
  return true;
end $$;

revoke all on function public.rate_hit_srv(text, text, int, int) from public, anon, authenticated;
grant execute on function public.rate_hit_srv(text, text, int, int) to service_role;

-- a função antiga deixa de poder ser chamada pelo browser
revoke all on function public.rate_hit(text, int, int, text) from public, anon, authenticated;

-- limpa o registo de teste do teste de segurança
delete from public.rate_hits where k like 'ip:teste-seguranca%';
