-- 0216 — a resposta direta da gestão nasce desligada.
--
-- Pergunta de carro, preço, lugares ou volta que a API da locadora já fechou
-- pode sair no WhatsApp sem o modelo. Isso só vale para kind locadora, e só
-- depois que alguém liga na tela de integração. Facejus (juridico) e quem
-- atende na mão não têm este caminho. O default false deixa quem já atende
-- com a IA escrevendo até a ligação.

alter table public.moope_connections
  add column if not exists resposta_direta boolean not null default false;

comment on column public.moope_connections.resposta_direta is
  'Locadora: pergunta de frota fechada na API sai sem modelo. Nasce false. Jurídico ignora.';
