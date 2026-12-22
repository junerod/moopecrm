-- 0227 — cada empresa nasce com 5 subusuários, e o admin dela pode
-- delegar gravar assistente e bot. Credencial de IA não entra aqui.
--
-- O responsável não consome vaga. Quem já tem mais gente do que 5 não
-- perde ninguém: o teto sobe até o que já está em uso. Convite pendente
-- ocupa vaga, senão dá para mandar vinte links e estourar na hora do aceite.

alter table public.organizations
  add column if not exists seat_limit integer not null default 5;

alter table public.organizations
  add column if not exists assistentes_habilitados boolean not null default true;

update public.organizations o
set seat_limit = greatest(
  o.seat_limit,
  greatest(
    0,
    (
      select count(*)::int
      from public.user_organizations u
      where u.organization_id = o.id
        and u.revoked_at is null
    ) - 1
  )
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'organizations_seat_limit_check'
  ) then
    alter table public.organizations
      add constraint organizations_seat_limit_check
      check (seat_limit >= 0 and seat_limit <= 10000);
  end if;
end $$;

comment on column public.organizations.seat_limit is
  'Quantos subusuários além do responsável. Default 5. O superadmin altera na ficha do tenant.';

comment on column public.organizations.assistentes_habilitados is
  'Se a empresa pode ter assistente e bot. Default verdadeiro, para não apagar o que já funciona. Desligar é ato do superadmin.';

create table if not exists public.team_invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role text not null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint team_invites_role_check
    check (role in ('viewer', 'agent', 'manager', 'admin'))
);

create index if not exists idx_team_invites_pendentes
  on public.team_invites (organization_id, expires_at)
  where accepted_at is null and revoked_at is null;

create unique index if not exists idx_team_invites_email_pendente
  on public.team_invites (organization_id, email)
  where accepted_at is null and revoked_at is null;

alter table public.team_invites enable row level security;

drop policy if exists team_invites_admin on public.team_invites;
create policy team_invites_admin on public.team_invites
  for all
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
  )
  with check (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
  );

comment on table public.team_invites is
  'Convite ainda não aceito. Conta como assento até expirar, ser aceito ou revogado.';

create table if not exists public.member_grants (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  capability text not null,
  created_at timestamptz not null default now(),
  created_by uuid,
  constraint member_grants_capability_check
    check (capability in ('ai.agents.manage', 'ai.bots.manage')),
  constraint member_grants_unica unique (organization_id, user_id, capability)
);

create index if not exists idx_member_grants_usuario
  on public.member_grants (organization_id, user_id);

alter table public.member_grants enable row level security;

drop policy if exists member_grants_select on public.member_grants;
create policy member_grants_select on public.member_grants
  for select
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and (
        user_id = auth.uid()
        or public.fn_role_at_least(organization_id, 'admin')
      )
    )
  );

drop policy if exists member_grants_write on public.member_grants;
create policy member_grants_write on public.member_grants
  for all
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
  )
  with check (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
  );

comment on table public.member_grants is
  'O que o admin da empresa delegou além do papel. Ausência de linha não tira poder que o papel já tinha.';

revoke all on table public.team_invites from anon;
revoke all on table public.member_grants from anon;
grant select, insert, update, delete on table public.team_invites to authenticated, service_role;
grant select, insert, update, delete on table public.member_grants to authenticated, service_role;

create or replace function public.fn_tem_concessao(p_org uuid, p_capability text)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
    from public.member_grants g
    where g.organization_id = p_org
      and g.user_id = auth.uid()
      and g.capability = p_capability
  );
$$;

create or replace function public.fn_assistentes_ligados(p_org uuid)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(
    (select o.assistentes_habilitados from public.organizations o where o.id = p_org),
    true
  );
$$;

revoke all on function public.fn_tem_concessao(uuid, text) from public;
revoke execute on function public.fn_tem_concessao(uuid, text) from anon;
grant execute on function public.fn_tem_concessao(uuid, text) to authenticated, service_role;

revoke all on function public.fn_assistentes_ligados(uuid) from public;
revoke execute on function public.fn_assistentes_ligados(uuid) from anon;
grant execute on function public.fn_assistentes_ligados(uuid) to authenticated, service_role;

-- Escrita de assistente: admin continua. Concessão soma. Credencial não muda.
drop policy if exists tenant_isolation_ai_agents_write on public.ai_agents;
create policy tenant_isolation_ai_agents_write on public.ai_agents
  for all
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_assistentes_ligados(organization_id)
      and (
        public.fn_role_at_least(organization_id, 'admin')
        or public.fn_tem_concessao(organization_id, 'ai.agents.manage')
      )
    )
  )
  with check (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_assistentes_ligados(organization_id)
      and (
        public.fn_role_at_least(organization_id, 'admin')
        or public.fn_tem_concessao(organization_id, 'ai.agents.manage')
      )
    )
  );

drop policy if exists tenant_isolation_ai_agent_versions_write on public.ai_agent_versions;
create policy tenant_isolation_ai_agent_versions_write on public.ai_agent_versions
  for all
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_assistentes_ligados(organization_id)
      and (
        public.fn_role_at_least(organization_id, 'admin')
        or public.fn_tem_concessao(organization_id, 'ai.agents.manage')
      )
    )
  )
  with check (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_assistentes_ligados(organization_id)
      and (
        public.fn_role_at_least(organization_id, 'admin')
        or public.fn_tem_concessao(organization_id, 'ai.agents.manage')
      )
    )
  );


notify pgrst, 'reload schema';
