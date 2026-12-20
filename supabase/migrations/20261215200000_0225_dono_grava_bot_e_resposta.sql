-- 0225: o dono da instalação grava o menu do bot e a resposta rápida
--
-- Quem entra na empresa do cliente pelo Modo Impersonate configura o funil,
-- o assistente e o canal: essas policies já aceitam fn_is_platform_admin().
-- O menu do bot (followup_flow_pointers) e a resposta rápida da equipe
-- (message_templates, owner nulo) não aceitavam. A rota deixa passar — o
-- impersonate vale como admin — e o INSERT morre na RLS:
-- "new row violates row-level security policy". A tela mostra erro interno
-- com o id do pedido.
--
-- O membro continua na regra de antes. A resposta compartilhada segue
-- exigindo manager. O agente segue gravando só a própria. O que entra é o
-- mesmo ou que o funil já usa: dono da instalação, sem ser membro.

drop policy if exists tenant_isolation_followup_flow_pointers_all on public.followup_flow_pointers;
create policy tenant_isolation_followup_flow_pointers_all
  on public.followup_flow_pointers
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_followup_flow_versions_all on public.followup_flow_versions;
create policy tenant_isolation_followup_flow_versions_all
  on public.followup_flow_versions
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_followup_enrollments_all on public.followup_enrollments;
create policy tenant_isolation_followup_enrollments_all
  on public.followup_enrollments
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_followup_enrollment_events_all on public.followup_enrollment_events;
create policy tenant_isolation_followup_enrollment_events_all
  on public.followup_enrollment_events
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists "message_templates_write" on public.message_templates;
create policy "message_templates_write"
  on public.message_templates
  for all
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and (
        (owner_user_id = auth.uid() and public.fn_role_at_least(organization_id, 'agent'))
        or (owner_user_id is null and public.fn_role_at_least(organization_id, 'manager'))
      )
    )
  )
  with check (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and (
        (owner_user_id = auth.uid() and public.fn_role_at_least(organization_id, 'agent'))
        or (owner_user_id is null and public.fn_role_at_least(organization_id, 'manager'))
      )
    )
  );

notify pgrst, 'reload schema';
