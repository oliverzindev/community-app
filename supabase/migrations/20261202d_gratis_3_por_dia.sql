-- Community Rep — plano Grátis passa de 10 para 3 pesquisas por dia (Pro continua 100 por mês).
update public.plans set monthly_searches = 3, period = 'day' where id = 'free';
