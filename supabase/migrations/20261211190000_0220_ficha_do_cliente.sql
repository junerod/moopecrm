-- Ficha do cliente: qualificação explícita, endereços por papel e proposta
-- que a equipe ajusta. Nada é obrigatório. A proposta não dispara mensagem.

alter table public.contacts
  add column if not exists qualificado boolean not null default false;

comment on column public.contacts.qualificado is
  'A equipe marcou esta pessoa como qualificada. Nasce falso. Não é inferido.';

create table if not exists public.contact_addresses (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  papel text not null,
  mesmo_que text,
  cep text,
  logradouro text,
  numero text,
  complemento text,
  bairro text,
  cidade text,
  uf text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contact_addresses_papel_check
    check (papel in ('residencial', 'empresa', 'cobranca', 'entrega')),
  constraint contact_addresses_mesmo_que_check
    check (mesmo_que is null or mesmo_que in ('residencial', 'empresa', 'cobranca', 'entrega')),
  constraint contact_addresses_uf_len check (uf is null or char_length(uf) = 2)
);

create unique index if not exists contact_addresses_org_contact_papel
  on public.contact_addresses (organization_id, contact_id, papel);

create index if not exists idx_contact_addresses_org
  on public.contact_addresses (organization_id, contact_id);

alter table public.contact_addresses enable row level security;

drop policy if exists tenant_isolation_contact_addresses_all
  on public.contact_addresses;
create policy tenant_isolation_contact_addresses_all
  on public.contact_addresses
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

comment on table public.contact_addresses is
  'Endereço da ficha, um papel por contato. Cobrança e entrega podem apontar para outro papel. CEP sugere; número e complemento são da pessoa.';

create table if not exists public.proposal_templates (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  nome text not null,
  corpo text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint proposal_templates_nome_len check (char_length(nome) between 1 and 140)
);

create index if not exists idx_proposal_templates_org
  on public.proposal_templates (organization_id, created_at desc);

alter table public.proposal_templates enable row level security;

drop policy if exists tenant_isolation_proposal_templates_all
  on public.proposal_templates;
create policy tenant_isolation_proposal_templates_all
  on public.proposal_templates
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

comment on table public.proposal_templates is
  'Modelo de proposta comercial da equipe. Não é a fila de melhoria da IA.';

create table if not exists public.contact_proposals (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  template_id uuid references public.proposal_templates(id) on delete set null,
  titulo text,
  corpo text not null default '',
  status text not null default 'rascunho',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contact_proposals_status_check
    check (status in ('rascunho', 'pronta', 'enviada', 'recusada'))
);

create index if not exists idx_contact_proposals_org
  on public.contact_proposals (organization_id, contact_id, created_at desc);

alter table public.contact_proposals enable row level security;

drop policy if exists tenant_isolation_contact_proposals_all
  on public.contact_proposals;
create policy tenant_isolation_contact_proposals_all
  on public.contact_proposals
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

comment on table public.contact_proposals is
  'Proposta da ficha. A equipe edita e marca enviada depois de mandar ela mesma. O sistema não dispara.';
