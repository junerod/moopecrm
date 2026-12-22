-- Recorte comercial: o convite já escolhe funis, o responsável pode ser
-- transferido, e a caixa só mostra conversa de funil que a pessoa vê.
-- Sem responsável gravado, continua valendo a pessoa mais antiga.

alter table public.organizations
  add column if not exists responsavel_user_id uuid references auth.users(id);

comment on column public.organizations.responsavel_user_id is
  'Quem responde pela empresa. Nulo = a membership ativa mais antiga.';

alter table public.team_invites
  add column if not exists funil_escopo text not null default 'todos';
alter table public.team_invites
  add column if not exists funis jsonb not null default '[]'::jsonb;

alter table public.team_invites
  drop constraint if exists team_invites_funil_escopo_check;
alter table public.team_invites
  add constraint team_invites_funil_escopo_check
  check (funil_escopo in ('todos', 'escolhidos'));

comment on column public.team_invites.funis is
  'Funis escolhidos no convite. Aplicados no aceite, junto com o preset.';

create or replace function public.fn_eh_responsavel(p_org uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_user is not null and p_user = coalesce(
    (
      select o.responsavel_user_id
      from public.organizations o
      join public.user_organizations uo
        on uo.organization_id = o.id
       and uo.user_id = o.responsavel_user_id
       and uo.revoked_at is null
      where o.id = p_org
    ),
    (
      select uo.user_id
      from public.user_organizations uo
      where uo.organization_id = p_org
        and uo.revoked_at is null
      order by coalesce(uo.accepted_at, uo.created_at), uo.user_id
      limit 1
    )
  );
$$;

revoke execute on function public.fn_eh_responsavel(uuid, uuid) from public, anon;
grant execute on function public.fn_eh_responsavel(uuid, uuid) to authenticated, service_role;

create or replace function public.fn_ve_contato_do_funil(p_org uuid, p_contact uuid)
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
  if v_user is null or p_org is null then
    return false;
  end if;
  if public.fn_user_role_in_org(p_org) is null then
    return false;
  end if;
  if public.fn_eh_responsavel(p_org, v_user) then
    return true;
  end if;
  v_nivel := public.fn_nivel_modulo(p_org, 'funis');
  if v_nivel = 'papel' then
    return true;
  end if;
  select a.personalizado, a.funil_escopo into v_personalizado, v_escopo
  from public.member_access a
  where a.organization_id = p_org and a.user_id = v_user;
  if v_personalizado is not true or coalesce(v_escopo, 'todos') = 'todos' then
    return v_nivel is distinct from 'nenhum' or not exists (
      select 1 from public.crm_leads l
      where l.organization_id = p_org and l.contact_id = p_contact
    );
  end if;
  -- Conversa ainda sem card continua na caixa: o contato novo chega antes do funil.
  if p_contact is null or not exists (
    select 1 from public.crm_leads l
    where l.organization_id = p_org and l.contact_id = p_contact
  ) then
    return true;
  end if;
  return exists (
    select 1
    from public.crm_leads l
    where l.organization_id = p_org
      and l.contact_id = p_contact
      and public.fn_ve_funil(p_org, l.pipeline_id)
  );
end;
$$;

revoke execute on function public.fn_ve_contato_do_funil(uuid, uuid) from public, anon;
grant execute on function public.fn_ve_contato_do_funil(uuid, uuid) to authenticated, service_role;

drop policy if exists "conversations_select" on public.conversations;
create policy "conversations_select" on public.conversations
  for select using (
    public.fn_can_view_conversation(organization_id, assigned_to_user_id)
    and public.fn_ve_contato_do_funil(organization_id, contact_id)
  );

drop policy if exists "conversations_agent_insert" on public.conversations;
create policy "conversations_agent_insert" on public.conversations
  for insert with check (
    public.fn_is_platform_admin()
    or (
      (organization_id in (select public.fn_user_org_ids()))
      and public.fn_role_at_least(organization_id, 'agent')
      and public.fn_ve_contato_do_funil(organization_id, contact_id)
    )
  );

drop policy if exists "conversations_agent_update" on public.conversations;
create policy "conversations_agent_update" on public.conversations
  for update using (
    public.fn_is_platform_admin()
    or (
      (organization_id in (select public.fn_user_org_ids()))
      and public.fn_role_at_least(organization_id, 'agent')
      and public.fn_ve_contato_do_funil(organization_id, contact_id)
    )
  ) with check (
    public.fn_is_platform_admin()
    or (
      (organization_id in (select public.fn_user_org_ids()))
      and public.fn_role_at_least(organization_id, 'agent')
      and public.fn_ve_contato_do_funil(organization_id, contact_id)
    )
  );

drop policy if exists "conversations_agent_delete" on public.conversations;
create policy "conversations_agent_delete" on public.conversations
  for delete using (
    public.fn_is_platform_admin()
    or (
      (organization_id in (select public.fn_user_org_ids()))
      and public.fn_role_at_least(organization_id, 'agent')
      and public.fn_ve_contato_do_funil(organization_id, contact_id)
    )
  );
