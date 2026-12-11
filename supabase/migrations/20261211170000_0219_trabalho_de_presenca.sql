-- 0219 — rascunho de post e leitura de concorrente, com ok humano.
--
-- Não publica sozinho. A linha nasce aberta. Publicar é outro passo,
-- e só depois de aprovado. Sem isto o texto morre no refresh da tela.

create table if not exists public.instagram_trabalhos (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null,
  status text not null default 'aberto',
  titulo text not null,
  corpo text not null default '',
  contexto jsonb not null default '{}'::jsonb,
  created_by_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint instagram_trabalhos_kind_check
    check (kind in ('rascunho', 'concorrente')),
  constraint instagram_trabalhos_status_check
    check (status in ('aberto', 'aprovado', 'publicado', 'recusado', 'falhou')),
  constraint instagram_trabalhos_titulo_len
    check (char_length(titulo) between 1 and 140)
);

create index if not exists idx_instagram_trabalhos_org
  on public.instagram_trabalhos (organization_id, created_at desc);

alter table public.instagram_trabalhos enable row level security;

drop policy if exists tenant_isolation_instagram_trabalhos_all
  on public.instagram_trabalhos;
create policy tenant_isolation_instagram_trabalhos_all
  on public.instagram_trabalhos
  for all
  using (
    (organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'agent'))
    or public.fn_is_platform_admin()
  )
  with check (
    (organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager'))
    or public.fn_is_platform_admin()
  );

comment on table public.instagram_trabalhos is
  'Rascunho de post e leitura de concorrente. Publicar exige status aprovado e uma imagem pública. Não guarda alcance de terceiro.';
