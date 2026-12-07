-- 0215 — o preço de introdução do Sonnet 5 venceu em 31/08/2026.
--
-- O catálogo 0104 já dizia o que vinha depois: US$ 3 por milhão de entrada e
-- US$ 15 de saída (300/1500 centavos). A data passou e as duas tabelas
-- continuaram no preço de introdução, então a tela e o catálogo mentiam o
-- gasto. Idempotente: o update fixa o valor vigente, a segunda passagem não muda.

update public.ai_models
   set input_price_per_million_cents = 300,
       output_price_per_million_cents = 1500,
       description = 'Alto desempenho para atendimento e agentes. Desde 01/09/2026: US$ 3 por milhão de tokens de entrada e US$ 15 de saída.'
 where provider = 'anthropic'
   and model_id = 'claude-sonnet-5';

insert into public.ai_pricing
  (model, prompt_cents_per_million_tokens, completion_cents_per_million_tokens, notes)
values
  ('claude-sonnet-5', 300, 1500, 'catálogo 0215 — depois de 31/08/2026, 300/1500')
on conflict (model) do update set
  prompt_cents_per_million_tokens = excluded.prompt_cents_per_million_tokens,
  completion_cents_per_million_tokens = excluded.completion_cents_per_million_tokens,
  notes = excluded.notes,
  superseded_at = null;
