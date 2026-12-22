-- Acesso por módulo e por funil.
-- Sem linha de acesso personalizado, o papel continua valendo como hoje.
-- Cliente novo nasce com 5 atendentes, 5 assistentes e 5 bots.
-- Quem já passou disso fica com o teto no uso atual, para não perder o que existe.

alter table public.organizations
  add column if not exists assistant_limit integer not null default 5;
alter table public.organizations
  add column if not exists bot_limit integer not null default 5;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'organizations_assistant_limit_check'
  ) then
    alter table public.organizations
      add constraint organizations_assistant_limit_check
      check (assistant_limit >= 0 and assistant_limit <= 10000);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'organizations_bot_limit_check'
  ) then
    alter table public.organizations
      add constraint organizations_bot_limit_check
      check (bot_limit >= 0 and bot_limit <= 10000);
  end if;
end $$;

update public.organizations o
set
  assistant_limit = case
    when o.assistentes_habilitados is false then 0
    else greatest(
      o.assistant_limit,
      5,
      (select count(*)::int from public.ai_agents a
        where a.organization_id = o.id and a.archived_at is null)
    )
  end,
  bot_limit = case
    when o.assistentes_habilitados is false then 0
    else greatest(
      o.bot_limit,
      5,
      (select count(*)::int from public.followup_flow_pointers f
        where f.organization_id = o.id)
    )
  end;

create table if not exists public.organization_modules (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  module_key text not null,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (organization_id, module_key),
  constraint organization_modules_key_check check (module_key in (
    'atendimento','funis','contatos','catalogo','agenda','campanhas','radar',
    'assistentes','bots','conhecimento','analise'
  ))
);

create table if not exists public.member_access (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  personalizado boolean not null default false,
  funil_escopo text not null default 'todos',
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id),
  constraint member_access_funil_escopo_check check (funil_escopo in ('todos', 'escolhidos'))
);

create table if not exists public.member_module_access (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  module_key text not null,
  nivel text not null,
  primary key (organization_id, user_id, module_key),
  constraint member_module_access_key_check check (module_key in (
    'atendimento','funis','contatos','catalogo','agenda','campanhas','radar',
    'assistentes','bots','conhecimento','analise'
  )),
  constraint member_module_access_nivel_check check (nivel in ('nenhum', 'consulta', 'opera'))
);

create table if not exists public.user_pipeline_access (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  pipeline_id uuid not null references public.crm_pipelines(id) on delete cascade,
  pode_ver boolean not null default true,
  pode_atender boolean not null default false,
  primary key (organization_id, user_id, pipeline_id)
);

alter table public.team_invites
  add column if not exists preset text not null default 'papel';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'team_invites_preset_check'
  ) then
    alter table public.team_invites
      add constraint team_invites_preset_check
      check (preset in ('papel', 'atendimento', 'campanhas', 'atendimento_e_campanhas'));
  end if;
end $$;

alter table public.organization_modules enable row level security;
alter table public.member_access enable row level security;
alter table public.member_module_access enable row level security;
alter table public.user_pipeline_access enable row level security;

drop policy if exists organization_modules_select on public.organization_modules;
create policy organization_modules_select on public.organization_modules
  for select using (
    public.fn_is_platform_admin()
    or organization_id in (select public.fn_user_org_ids())
  );

drop policy if exists organization_modules_write on public.organization_modules;
create policy organization_modules_write on public.organization_modules
  for all using (public.fn_is_platform_admin())
  with check (public.fn_is_platform_admin());

drop policy if exists member_access_select on public.member_access;
create policy member_access_select on public.member_access
  for select using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and (user_id = auth.uid() or public.fn_role_at_least(organization_id, 'admin'))
    )
  );

drop policy if exists member_access_write on public.member_access;
create policy member_access_write on public.member_access
  for all using (
    public.fn_is_platform_admin()
    or public.fn_role_at_least(organization_id, 'admin')
  )
  with check (
    public.fn_is_platform_admin()
    or public.fn_role_at_least(organization_id, 'admin')
  );

drop policy if exists member_module_access_select on public.member_module_access;
create policy member_module_access_select on public.member_module_access
  for select using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and (user_id = auth.uid() or public.fn_role_at_least(organization_id, 'admin'))
    )
  );

drop policy if exists member_module_access_write on public.member_module_access;
create policy member_module_access_write on public.member_module_access
  for all using (
    public.fn_is_platform_admin()
    or public.fn_role_at_least(organization_id, 'admin')
  )
  with check (
    public.fn_is_platform_admin()
    or public.fn_role_at_least(organization_id, 'admin')
  );

drop policy if exists user_pipeline_access_select on public.user_pipeline_access;
create policy user_pipeline_access_select on public.user_pipeline_access
  for select using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and (user_id = auth.uid() or public.fn_role_at_least(organization_id, 'admin'))
    )
  );

drop policy if exists user_pipeline_access_write on public.user_pipeline_access;
create policy user_pipeline_access_write on public.user_pipeline_access
  for all using (
    public.fn_is_platform_admin()
    or public.fn_role_at_least(organization_id, 'admin')
  )
  with check (
    public.fn_is_platform_admin()
    or public.fn_role_at_least(organization_id, 'admin')
  );

revoke all on table public.organization_modules from anon;
revoke all on table public.member_access from anon;
revoke all on table public.member_module_access from anon;
revoke all on table public.user_pipeline_access from anon;
grant select, insert, update, delete on table public.organization_modules to authenticated, service_role;
grant select, insert, update, delete on table public.member_access to authenticated, service_role;
grant select, insert, update, delete on table public.member_module_access to authenticated, service_role;
grant select, insert, update, delete on table public.user_pipeline_access to authenticated, service_role;

create or replace function public.fn_eh_responsavel(p_org uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_user is not null and p_user = (
    select uo.user_id
    from public.user_organizations uo
    where uo.organization_id = p_org
      and uo.revoked_at is null
    order by coalesce(uo.accepted_at, uo.created_at), uo.user_id
    limit 1
  );
$$;

create or replace function public.fn_modulo_da_empresa(p_org uuid, p_modulo text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select m.enabled
      from public.organization_modules m
      where m.organization_id = p_org and m.module_key = p_modulo
    ),
    true
  );
$$;

create or replace function public.fn_nivel_modulo(p_org uuid, p_modulo text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_personalizado boolean;
  v_nivel text;
begin
  if public.fn_is_platform_admin() then
    return 'opera';
  end if;
  if v_user is null or public.fn_user_role_in_org(p_org) is null then
    return 'nenhum';
  end if;
  if not public.fn_modulo_da_empresa(p_org, p_modulo) then
    return 'nenhum';
  end if;
  if public.fn_eh_responsavel(p_org, v_user) then
    return 'opera';
  end if;
  select a.personalizado into v_personalizado
  from public.member_access a
  where a.organization_id = p_org and a.user_id = v_user;
  if v_personalizado is not true then
    return 'papel';
  end if;
  select m.nivel into v_nivel
  from public.member_module_access m
  where m.organization_id = p_org and m.user_id = v_user and m.module_key = p_modulo;
  return coalesce(v_nivel, 'nenhum');
end;
$$;

create or replace function public.fn_ve_funil(p_org uuid, p_pipeline uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_nivel text;
  v_escopo text;
  v_personalizado boolean;
begin
  if public.fn_is_platform_admin() then
    return true;
  end if;
  if v_user is null or p_pipeline is null then
    return false;
  end if;
  if public.fn_user_role_in_org(p_org) is null then
    return false;
  end if;
  v_nivel := public.fn_nivel_modulo(p_org, 'funis');
  if v_nivel = 'nenhum' then
    return false;
  end if;
  if public.fn_eh_responsavel(p_org, v_user) or v_nivel = 'papel' then
    return true;
  end if;
  select a.personalizado, a.funil_escopo into v_personalizado, v_escopo
  from public.member_access a
  where a.organization_id = p_org and a.user_id = v_user;
  if v_personalizado is not true or coalesce(v_escopo, 'todos') = 'todos' then
    return true;
  end if;
  return exists (
    select 1 from public.user_pipeline_access u
    where u.organization_id = p_org
      and u.user_id = v_user
      and u.pipeline_id = p_pipeline
      and u.pode_ver
  );
end;
$$;

create or replace function public.fn_atende_funil(p_org uuid, p_pipeline uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_nivel text;
  v_escopo text;
begin
  if not public.fn_ve_funil(p_org, p_pipeline) then
    return false;
  end if;
  if public.fn_is_platform_admin() then
    return true;
  end if;
  v_user := auth.uid();
  v_nivel := public.fn_nivel_modulo(p_org, 'funis');
  if v_nivel = 'consulta' then
    return false;
  end if;
  if public.fn_eh_responsavel(p_org, v_user) or v_nivel = 'papel' then
    return true;
  end if;
  select a.funil_escopo into v_escopo
  from public.member_access a
  where a.organization_id = p_org and a.user_id = v_user;
  if coalesce(v_escopo, 'todos') = 'todos' then
    return true;
  end if;
  return exists (
    select 1 from public.user_pipeline_access u
    where u.organization_id = p_org
      and u.user_id = v_user
      and u.pipeline_id = p_pipeline
      and u.pode_atender
  );
end;
$$;

revoke execute on function public.fn_eh_responsavel(uuid, uuid) from public, anon;
revoke execute on function public.fn_modulo_da_empresa(uuid, text) from public, anon;
revoke execute on function public.fn_nivel_modulo(uuid, text) from public, anon;
revoke execute on function public.fn_ve_funil(uuid, uuid) from public, anon;
revoke execute on function public.fn_atende_funil(uuid, uuid) from public, anon;
grant execute on function public.fn_eh_responsavel(uuid, uuid) to authenticated, service_role;
grant execute on function public.fn_modulo_da_empresa(uuid, text) to authenticated, service_role;
grant execute on function public.fn_nivel_modulo(uuid, text) to authenticated, service_role;
grant execute on function public.fn_ve_funil(uuid, uuid) to authenticated, service_role;
grant execute on function public.fn_atende_funil(uuid, uuid) to authenticated, service_role;

-- A policy de escrita antiga era FOR ALL e, por isso, também lia.
-- Gerente via o funil mesmo com o módulo desligado. Escrita fica só em insert/update/delete.
drop policy if exists "crm_pipelines_manager_write" on public.crm_pipelines;
drop policy if exists "crm_pipelines_manager_insert" on public.crm_pipelines;
drop policy if exists "crm_pipelines_manager_update" on public.crm_pipelines;
drop policy if exists "crm_pipelines_manager_delete" on public.crm_pipelines;

create policy "crm_pipelines_manager_insert" on public.crm_pipelines
  for insert with check (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
      and public.fn_nivel_modulo(organization_id, 'funis') in ('papel', 'opera')
    )
  );

create policy "crm_pipelines_manager_update" on public.crm_pipelines
  for update using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
      and public.fn_ve_funil(organization_id, id)
      and public.fn_nivel_modulo(organization_id, 'funis') in ('papel', 'opera')
    )
  ) with check (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
      and public.fn_nivel_modulo(organization_id, 'funis') in ('papel', 'opera')
    )
  );

create policy "crm_pipelines_manager_delete" on public.crm_pipelines
  for delete using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
      and public.fn_ve_funil(organization_id, id)
      and public.fn_nivel_modulo(organization_id, 'funis') in ('papel', 'opera')
    )
  );

drop policy if exists "crm_stages_manager_write" on public.crm_stages;
drop policy if exists "crm_stages_manager_insert" on public.crm_stages;
drop policy if exists "crm_stages_manager_update" on public.crm_stages;
drop policy if exists "crm_stages_manager_delete" on public.crm_stages;

create policy "crm_stages_manager_insert" on public.crm_stages
  for insert with check (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
      and public.fn_nivel_modulo(organization_id, 'funis') in ('papel', 'opera')
    )
  );

create policy "crm_stages_manager_update" on public.crm_stages
  for update using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
      and public.fn_ve_funil(organization_id, pipeline_id)
      and public.fn_nivel_modulo(organization_id, 'funis') in ('papel', 'opera')
    )
  ) with check (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
      and public.fn_ve_funil(organization_id, pipeline_id)
    )
  );

create policy "crm_stages_manager_delete" on public.crm_stages
  for delete using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
      and public.fn_ve_funil(organization_id, pipeline_id)
      and public.fn_nivel_modulo(organization_id, 'funis') in ('papel', 'opera')
    )
  );

drop policy if exists "crm_pipelines_select" on public.crm_pipelines;
create policy "crm_pipelines_select" on public.crm_pipelines
  for select using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_ve_funil(organization_id, id)
    )
  );

drop policy if exists "crm_stages_select" on public.crm_stages;
create policy "crm_stages_select" on public.crm_stages
  for select using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_ve_funil(organization_id, pipeline_id)
    )
  );

drop policy if exists "crm_leads_select" on public.crm_leads;
create policy "crm_leads_select" on public.crm_leads
  for select using (
    public.fn_can_view_lead(organization_id, owner_user_id)
    and public.fn_ve_funil(organization_id, pipeline_id)
  );

drop policy if exists "crm_leads_insert" on public.crm_leads;
create policy "crm_leads_insert" on public.crm_leads
  for insert with check (
    public.fn_atende_funil(organization_id, pipeline_id)
    and (
      public.fn_is_platform_admin()
      or ((organization_id in (select public.fn_user_org_ids()))
          and public.fn_role_at_least(organization_id, 'agent')
          and (public.fn_role_at_least(organization_id, 'manager')
               or public.fn_can_view_lead(organization_id, owner_user_id)))
    )
  );

drop policy if exists "crm_leads_update" on public.crm_leads;
create policy "crm_leads_update" on public.crm_leads
  for update using (
    public.fn_atende_funil(organization_id, pipeline_id)
    and (
      public.fn_is_platform_admin()
      or ((organization_id in (select public.fn_user_org_ids()))
          and public.fn_role_at_least(organization_id, 'agent')
          and (public.fn_role_at_least(organization_id, 'manager')
               or public.fn_can_view_lead(organization_id, owner_user_id)))
    )
  ) with check (
    public.fn_atende_funil(organization_id, pipeline_id)
    and (
      public.fn_is_platform_admin()
      or ((organization_id in (select public.fn_user_org_ids()))
          and public.fn_role_at_least(organization_id, 'agent')
          and (public.fn_role_at_least(organization_id, 'manager')
               or public.fn_can_view_lead(organization_id, owner_user_id)))
    )
  );

drop policy if exists "crm_leads_delete" on public.crm_leads;
create policy "crm_leads_delete" on public.crm_leads
  for delete using (
    public.fn_atende_funil(organization_id, pipeline_id)
    and (
      public.fn_is_platform_admin()
      or ((organization_id in (select public.fn_user_org_ids()))
          and public.fn_role_at_least(organization_id, 'agent')
          and (public.fn_role_at_least(organization_id, 'manager')
               or public.fn_can_view_lead(organization_id, owner_user_id)))
    )
  );

notify pgrst, 'reload schema';
