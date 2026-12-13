-- Ligação que ninguém atendeu fica marcada na conversa, para a aba Ligações.
-- A resposta (qualquer saída) tira a marca. Atender no celular também tira.
-- Não manda mensagem: número novo com texto automático é o formato de spam.

create or replace function public.fn_mark_conversation_message(
  p_conv uuid, p_direction text, p_preview text, p_at timestamptz
) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set
    status = case
      when p_direction = 'inbound' and status in ('closed', 'archived', 'resolved') then 'open'
      else status
    end,
    status_changed_at = case
      when p_direction = 'inbound' and status in ('closed', 'archived', 'resolved') then now()
      else status_changed_at
    end,
    assigned_to_user_id = case
      when p_direction = 'inbound' and status in ('closed', 'archived', 'resolved') then null
      else assigned_to_user_id
    end,
    assignee_kind = case
      when p_direction = 'inbound' and status in ('closed', 'archived', 'resolved') then null
      else assignee_kind
    end,
    assigned_at = case
      when p_direction = 'inbound' and status in ('closed', 'archived', 'resolved') then null
      else assigned_at
    end,
    last_message_at = p_at,
    last_message_preview = p_preview,
    last_inbound_at  = case when p_direction = 'inbound'  then p_at else last_inbound_at  end,
    last_outbound_at = case when p_direction = 'outbound' then p_at else last_outbound_at end,
    unread_count_for_assignee = case
      when p_direction = 'inbound'  then unread_count_for_assignee + 1
      when p_direction = 'outbound' then 0
      else unread_count_for_assignee
    end,
    metadata = case
      when p_direction = 'outbound' then coalesce(metadata, '{}'::jsonb) - 'ligacao_perdida_em'
      else metadata
    end,
    updated_at = now()
  where id = p_conv;
end; $$;

comment on function public.fn_mark_conversation_message is
  'Atualiza agregados da conversa. Inbound incrementa unread e, se a conversa estava encerrada, devolve ela para a fila. Outbound zera unread e tira a ligação perdida da aba Ligações.';

revoke execute on function public.fn_mark_conversation_message(uuid, text, text, timestamptz) from public, anon;
grant execute on function public.fn_mark_conversation_message(uuid, text, text, timestamptz) to service_role;

create index if not exists idx_conversations_ligacao_perdida
  on public.conversations (organization_id, last_inbound_at)
  where metadata ? 'ligacao_perdida_em';

-- Chamadas já gravadas: a última fase é encerrada, ninguém atendeu essa chamada
-- e ninguém escreveu depois. Idempotente: quem já respondeu não volta para a lista.
update public.conversations c
   set metadata = coalesce(c.metadata, '{}'::jsonb) || jsonb_build_object('ligacao_perdida_em', m.sent_at)
  from (
    select distinct on (conversation_id)
           conversation_id,
           sent_at,
           metadata->>'evento' as evento,
           substring(external_id from '^call:(.*):call\.[a-z]+$') as call_id
      from public.messages
     where coalesce(metadata->>'ligacao', '') = 'true'
     order by conversation_id, sent_at desc
  ) m
 where c.id = m.conversation_id
   and m.evento = 'call.rejected'
   and m.call_id is not null
   and not exists (
     select 1
       from public.messages a
      where a.conversation_id = c.id
        and coalesce(a.metadata->>'ligacao', '') = 'true'
        and a.metadata->>'evento' = 'call.accepted'
        and substring(a.external_id from '^call:(.*):call\.[a-z]+$') = m.call_id
   )
   and not exists (
     select 1
       from public.messages o
      where o.conversation_id = c.id
        and o.direction = 'outbound'
        and o.sent_at > m.sent_at
   );
