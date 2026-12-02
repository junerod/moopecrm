-- A mesma mensagem do WhatsApp estava gravada duas vezes.
--
-- O envio guarda o id cru (`3EB0…`) ou `true_<chat que usamos>_<3EB0…>`.
-- O webhook e o histórico guardam `true_<outro chat>_<3EB0…>` — @lid de um
-- lado, @c.us do outro. O unique (organization_id, external_id) não vê que
-- é a mesma mensagem, e a tela mostra a frase em dobro.
--
-- Aqui só sai a cópia que nasceu do aparelho (`external_device`) quando já
-- existe a linha do envio, ou a cópia mais nova quando as duas nasceram do
-- aparelho. A que o atendente mandou pelo CRM fica: é ela que tem autoria.
-- Rodar de novo não acha mais nada.

delete from public.messages as eco
where eco.id in (
  select m.id
  from public.messages m
  join public.messages o
    on o.organization_id = m.organization_id
   and o.conversation_id = m.conversation_id
   and o.id <> m.id
  where m.sent_via = 'external_device'
    and m.direction = 'outbound'
    and o.direction = 'outbound'
    and m.external_id is not null
    and o.external_id is not null
    and length(regexp_replace(m.external_id, '^.*_', '')) >= 8
    and regexp_replace(m.external_id, '^.*_', '') = regexp_replace(o.external_id, '^.*_', '')
    and (
      o.sent_via is distinct from 'external_device'
      or o.created_at < m.created_at
      or (o.created_at = m.created_at and o.id::text < m.id::text)
    )
);
