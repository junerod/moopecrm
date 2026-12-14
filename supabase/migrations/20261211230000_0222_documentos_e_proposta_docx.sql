-- Proposta em Word, PDF fechado e documentos do cliente no R2.
-- Disponibilidade do catálogo é visível, sob encomenda ou fora de linha — não é estoque.
-- Anonimizar apaga o texto da proposta e o título do documento. O arquivo no R2
-- sai antes, no aplicativo, enquanto a chave ainda está na linha.

alter table public.catalog_items
  add column if not exists availability text not null default 'disponivel';

alter table public.catalog_items
  drop constraint if exists catalog_items_availability_check;
alter table public.catalog_items
  add constraint catalog_items_availability_check
  check (availability in ('disponivel', 'sob_encomenda', 'indisponivel'));

alter table public.contact_proposal_items
  add column if not exists availability text not null default 'disponivel';

alter table public.contact_proposal_items
  drop constraint if exists contact_proposal_items_availability_check;
alter table public.contact_proposal_items
  add constraint contact_proposal_items_availability_check
  check (availability in ('disponivel', 'sob_encomenda', 'indisponivel'));

alter table public.proposal_templates
  add column if not exists escopo text not null default 'geral';
alter table public.proposal_templates
  add column if not exists catalog_item_id uuid;
alter table public.proposal_templates
  add column if not exists origem text not null default 'texto';
alter table public.proposal_templates
  add column if not exists arquivo_key text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'proposal_templates_catalog_item_id_fkey'
  ) then
    alter table public.proposal_templates
      add constraint proposal_templates_catalog_item_id_fkey
      foreign key (catalog_item_id) references public.catalog_items(id) on delete set null;
  end if;
end $$;

alter table public.proposal_templates drop constraint if exists proposal_templates_escopo_check;
alter table public.proposal_templates
  add constraint proposal_templates_escopo_check
  check (escopo in ('geral', 'produto', 'servico'));

alter table public.proposal_templates drop constraint if exists proposal_templates_origem_check;
alter table public.proposal_templates
  add constraint proposal_templates_origem_check
  check (origem in ('texto', 'docx'));

alter table public.contact_proposals
  add column if not exists arquivo_docx_key text;
alter table public.contact_proposals
  add column if not exists arquivo_pdf_key text;

create table if not exists public.contact_documents (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  title text not null,
  mime text not null,
  byte_size integer not null,
  r2_key text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contact_documents_title_len check (char_length(title) between 1 and 180),
  constraint contact_documents_byte_size_check check (byte_size > 0 and byte_size <= 8388608)
);

create index if not exists idx_contact_documents_org
  on public.contact_documents (organization_id, contact_id, created_at desc);

alter table public.contact_documents enable row level security;

drop policy if exists tenant_isolation_contact_documents_all on public.contact_documents;
create policy tenant_isolation_contact_documents_all
  on public.contact_documents
  for all
  using (
    (organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'agent'))
    or public.fn_is_platform_admin()
  )
  with check (
    (organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'agent'))
    or public.fn_is_platform_admin()
  );

comment on table public.contact_documents is
  'Arquivo da ficha. O byte fica no R2, nesta linha só o caminho. Anonimizar zera o título e a chave.';

create or replace function public.fn_lgpd_cascade_redact_contact(
  p_organization_id uuid,
  p_contact_id uuid,
  p_request_id uuid
) returns jsonb
language plpgsql
security definer
set search_path to public
as $$
declare
  v_already bool;
  v_counts jsonb := '{}'::jsonb;
  v_media_paths text[] := '{}';
  v_anon_label text;
  v_count int;
begin
  select is_anonymized into v_already
    from contacts
    where id = p_contact_id and organization_id = p_organization_id;

  if not found then
    raise exception 'contact not found' using errcode = 'P0002';
  end if;

  if v_already then
    return jsonb_build_object('already_anonymized', true, 'counts', v_counts, 'media_paths', v_media_paths);
  end if;

  v_anon_label := 'Cliente Anonimizado #' || substring(p_contact_id::text from 1 for 8);

  select coalesce(array_agg(distinct media_storage_path) filter (where media_storage_path is not null), '{}')
    into v_media_paths
    from messages
    where organization_id = p_organization_id
      and conversation_id in (
        select id from conversations
          where contact_id = p_contact_id and organization_id = p_organization_id
      );

  update contacts set
    name = v_anon_label,
    display_name = v_anon_label,
    email = null,
    phone_number = null,
    cpf_encrypted = null,
    cpf_hash = null,
    birthdate = null,
    is_anonymized = true,
    anonymized_at = now(),
    consent = '{}'::jsonb,
    source_metadata = '{}'::jsonb,
    tags = '{}'::text[],
    updated_at = now()
  where id = p_contact_id and organization_id = p_organization_id;
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('contacts', v_count);

  update conversations set
    metadata = '{}'::jsonb,
    last_message_preview = null,
    updated_at = now()
  where contact_id = p_contact_id and organization_id = p_organization_id;
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('conversations', v_count);

  update messages set
    body = '[mensagem anonimizada]',
    media_url = null,
    media_mime = null,
    media_size_bytes = null,
    media_storage_path = null,
    metadata = '{}'::jsonb,
    updated_at = now()
  where organization_id = p_organization_id
    and conversation_id in (
      select id from conversations
        where contact_id = p_contact_id and organization_id = p_organization_id
    );
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('messages', v_count);

  update crm_lead_activities set
    payload = '{}'::jsonb,
    metadata = '{}'::jsonb,
    reason = null
  where organization_id = p_organization_id
    and (
      contact_id = p_contact_id
      or lead_id in (
        select lead_id from crm_lead_links
          where target_kind = 'contact'
            and target_id = p_contact_id
            and organization_id = p_organization_id
      )
      or lead_id in (
        select id from crm_leads
          where contact_id = p_contact_id and organization_id = p_organization_id
      )
    );
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('activities', v_count);

  update crm_leads set
    title = v_anon_label,
    description = null,
    custom_fields = '{}'::jsonb,
    source_metadata = '{}'::jsonb,
    tags = '{}'::text[],
    updated_at = now()
  where organization_id = p_organization_id
    and (
      contact_id = p_contact_id
      or id in (
        select lead_id from crm_lead_links
          where target_kind = 'contact'
            and target_id = p_contact_id
            and organization_id = p_organization_id
      )
    );
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('leads', v_count);

  update orders set
    payload = (coalesce(payload, '{}'::jsonb))
      - 'customer'
      - 'customer_name'
      - 'customer_email'
      - 'customer_phone'
      - 'shipping_address'
      - 'billing_address'
      - 'contact_identification',
    customer_external_id = null,
    contact_id = null,
    is_anonymized = true,
    updated_at = now()
  where organization_id = p_organization_id
    and contact_id = p_contact_id;
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('orders', v_count);

  update campaign_recipients set
    phone = null,
    destination = null,
    error = null
  where organization_id = p_organization_id
    and contact_id = p_contact_id;
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('campaign_recipients', v_count);

  update contact_proposals set
    titulo = null,
    corpo = '',
    arquivo_docx_key = null,
    arquivo_pdf_key = null,
    updated_at = now()
  where organization_id = p_organization_id
    and contact_id = p_contact_id;
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('contact_proposals', v_count);

  update contact_documents set
    title = 'Documento removido',
    r2_key = null,
    updated_at = now()
  where organization_id = p_organization_id
    and contact_id = p_contact_id;
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('contact_documents', v_count);

  if array_length(v_media_paths, 1) > 0 then
    insert into storage_redaction_queue (organization_id, request_id, bucket, object_path)
    select p_organization_id, p_request_id, 'whatsapp-media', path
      from unnest(v_media_paths) as path
      where path is not null and length(path) > 0
    on conflict (bucket, object_path) do nothing;
  end if;

  insert into api_audit_log (organization_id, action, actor_user_id, resource_type, resource_id, metadata, bypassed_rls)
  values (
    p_organization_id,
    'lgpd.redact_executed',
    null,
    'contact',
    p_contact_id,
    jsonb_build_object(
      'cascaded_to', v_counts,
      'media_queued', coalesce(array_length(v_media_paths, 1), 0),
      'request_id', p_request_id
    ),
    true
  );

  return jsonb_build_object(
    'already_anonymized', false,
    'counts', v_counts,
    'media_paths', v_media_paths
  );
end;
$$;

revoke execute on function public.fn_lgpd_cascade_redact_contact(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.fn_lgpd_cascade_redact_contact(uuid, uuid, uuid) to service_role;

notify pgrst, 'reload schema';
