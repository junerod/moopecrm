-- Login do ChatGPT nesta instalação.
-- O cliente é da instalação (o ChatGPT se registra antes de existir empresa).
-- O código e o refresh nascem depois do login e carregam a empresa de quem entrou.

create table if not exists public.mcp_oauth_clients (
  client_id text primary key,
  client_name text not null,
  redirect_uris text[] not null,
  created_at timestamptz not null default now(),
  constraint mcp_oauth_clients_nome check (char_length(client_name) between 1 and 120),
  constraint mcp_oauth_clients_uris check (cardinality(redirect_uris) between 1 and 5)
);

create table if not exists public.mcp_oauth_codes (
  code_hash bytea primary key,
  client_id text not null,
  redirect_uri text not null,
  code_challenge text not null,
  user_id uuid not null,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  constraint mcp_oauth_codes_role_check check (role in ('viewer', 'agent', 'manager', 'admin'))
);

create index if not exists idx_mcp_oauth_codes_org
  on public.mcp_oauth_codes (organization_id);

create table if not exists public.mcp_oauth_refresh (
  token_hash bytea primary key,
  api_token_id uuid not null references public.api_tokens(id) on delete cascade,
  client_id text not null,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null,
  role text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  constraint mcp_oauth_refresh_role_check check (role in ('viewer', 'agent', 'manager', 'admin'))
);

create index if not exists idx_mcp_oauth_refresh_org
  on public.mcp_oauth_refresh (organization_id);

alter table public.mcp_oauth_clients enable row level security;
alter table public.mcp_oauth_codes enable row level security;
alter table public.mcp_oauth_refresh enable row level security;

drop policy if exists tenant_isolation_mcp_oauth_codes_all on public.mcp_oauth_codes;
create policy tenant_isolation_mcp_oauth_codes_all
  on public.mcp_oauth_codes
  for all
  using (organization_id in (select public.fn_user_org_ids()))
  with check (organization_id in (select public.fn_user_org_ids()));

drop policy if exists tenant_isolation_mcp_oauth_refresh_all on public.mcp_oauth_refresh;
create policy tenant_isolation_mcp_oauth_refresh_all
  on public.mcp_oauth_refresh
  for all
  using (organization_id in (select public.fn_user_org_ids()))
  with check (organization_id in (select public.fn_user_org_ids()));

revoke all on table public.mcp_oauth_clients from public, anon, authenticated;
revoke all on table public.mcp_oauth_codes from public, anon, authenticated;
revoke all on table public.mcp_oauth_refresh from public, anon, authenticated;
grant select, insert, update, delete on table public.mcp_oauth_clients to service_role;
grant select, insert, update, delete on table public.mcp_oauth_codes to service_role;
grant select, insert, update, delete on table public.mcp_oauth_refresh to service_role;

comment on table public.mcp_oauth_clients is
  'Cliente OAuth do ChatGPT, da instalação. Ainda não sabe a empresa: o login é que escolhe.';
comment on table public.mcp_oauth_codes is
  'Código de uso único, depois do login. A empresa é a de quem autorizou.';
