-- 0226: o impersonate opera a empresa do cliente por inteiro
--
-- A rota já trata o dono da instalação, dentro da empresa e sem ser membro,
-- como admin. O editor do assistente lê `ai_agent_versions` com o JWT da
-- sessão: a policy só aceitava membro, então a ficha abria sem versão e o
-- salvamento não via o rascunho. O mesmo furo existia na escrita da chave,
-- nos roteadores, nos casos, na memória, nas skills e em outras tabelas
-- que a 0150 e as seguintes isolaram por membership e esqueceram o
-- `fn_is_platform_admin()` que o funil e o canal já tinham.
--
-- O membro continua na regra de antes. Papel de admin/agent, onde a policy
-- pedia, continua. Quem não é membro e não é dono da instalação segue de fora.


drop policy if exists tenant_isolation_agent_case_events_select on public.agent_case_events;
create policy tenant_isolation_agent_case_events_select on public.agent_case_events
  for select using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_agent_case_events_insert on public.agent_case_events;
create policy tenant_isolation_agent_case_events_insert on public.agent_case_events
  for insert with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_ai_agent_versions_select on public.ai_agent_versions;
create policy tenant_isolation_ai_agent_versions_select on public.ai_agent_versions
  for select using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_ai_agent_versions_write on public.ai_agent_versions;
create policy tenant_isolation_ai_agent_versions_write on public.ai_agent_versions
  for all
  using (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
    or public.fn_is_platform_admin()
  )
  with check (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_ai_provider_credentials_write on public.ai_provider_credentials;
create policy tenant_isolation_ai_provider_credentials_write on public.ai_provider_credentials
  for all
  using (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
    or public.fn_is_platform_admin()
  )
  with check (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_ai_purpose_bindings_select on public.ai_purpose_bindings;
create policy tenant_isolation_ai_purpose_bindings_select on public.ai_purpose_bindings
  for select using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_ai_purpose_bindings_write on public.ai_purpose_bindings;
create policy tenant_isolation_ai_purpose_bindings_write on public.ai_purpose_bindings
  for all
  using (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
    or public.fn_is_platform_admin()
  )
  with check (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_ai_routers_select on public.ai_routers;
create policy tenant_isolation_ai_routers_select on public.ai_routers
  for select using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_ai_routers_write on public.ai_routers;
create policy tenant_isolation_ai_routers_write on public.ai_routers
  for all
  using (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
    or public.fn_is_platform_admin()
  )
  with check (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_ai_router_members_select on public.ai_router_members;
create policy tenant_isolation_ai_router_members_select on public.ai_router_members
  for select using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_ai_router_members_write on public.ai_router_members;
create policy tenant_isolation_ai_router_members_write on public.ai_router_members
  for all
  using (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
    or public.fn_is_platform_admin()
  )
  with check (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'admin')
    )
    or public.fn_is_platform_admin()
  );

drop policy if exists conversation_notes_write on public.conversation_notes;
create policy conversation_notes_write on public.conversation_notes
  for all
  using (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'agent')
    )
    or public.fn_is_platform_admin()
  )
  with check (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'agent')
    )
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_agent_cases_all on public.agent_cases;
create policy tenant_isolation_agent_cases_all on public.agent_cases
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_agent_inbox_items_all on public.agent_inbox_items;
create policy tenant_isolation_agent_inbox_items_all on public.agent_inbox_items
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_ai_agent_runs_all on public.ai_agent_runs;
create policy tenant_isolation_ai_agent_runs_all on public.ai_agent_runs
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_ai_faq_items_all on public.ai_faq_items;
create policy tenant_isolation_ai_faq_items_all on public.ai_faq_items
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_ai_router_decisions_all on public.ai_router_decisions;
create policy tenant_isolation_ai_router_decisions_all on public.ai_router_decisions
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_before_send_traces_all on public.before_send_traces;
create policy tenant_isolation_before_send_traces_all on public.before_send_traces
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_channel_knobs_all on public.channel_knobs;
create policy tenant_isolation_channel_knobs_all on public.channel_knobs
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_channel_session_health_all on public.channel_session_health;
create policy tenant_isolation_channel_session_health_all on public.channel_session_health
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_contact_field_proposals_all on public.contact_field_proposals;
create policy tenant_isolation_contact_field_proposals_all on public.contact_field_proposals
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_crm_lead_reactivations_all on public.crm_lead_reactivations;
create policy tenant_isolation_crm_lead_reactivations_all on public.crm_lead_reactivations
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_crm_lead_risk_states_all on public.crm_lead_risk_states;
create policy tenant_isolation_crm_lead_risk_states_all on public.crm_lead_risk_states
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_crm_lead_scores_all on public.crm_lead_scores;
create policy tenant_isolation_crm_lead_scores_all on public.crm_lead_scores
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_cron_jobs_all on public.cron_jobs;
create policy tenant_isolation_cron_jobs_all on public.cron_jobs
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_demanda_conversas_all on public.demanda_conversas;
create policy tenant_isolation_demanda_conversas_all on public.demanda_conversas
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_demandas_all on public.demandas;
create policy tenant_isolation_demandas_all on public.demandas
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_disclosure_template_pointers_all on public.disclosure_template_pointers;
create policy tenant_isolation_disclosure_template_pointers_all on public.disclosure_template_pointers
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_disclosure_template_versions_all on public.disclosure_template_versions;
create policy tenant_isolation_disclosure_template_versions_all on public.disclosure_template_versions
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_flywheel_distiller_proposals_all on public.flywheel_distiller_proposals;
create policy tenant_isolation_flywheel_distiller_proposals_all on public.flywheel_distiller_proposals
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_flywheel_judge_verdicts_all on public.flywheel_judge_verdicts;
create policy tenant_isolation_flywheel_judge_verdicts_all on public.flywheel_judge_verdicts
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists idempotency_tenant on public.idempotency_keys;
create policy idempotency_tenant on public.idempotency_keys
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_job_queue_all on public.job_queue;
create policy tenant_isolation_job_queue_all on public.job_queue
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_judge_alignment_pool_all on public.judge_alignment_pool;
create policy tenant_isolation_judge_alignment_pool_all on public.judge_alignment_pool
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_knowledge_searches_all on public.knowledge_searches;
create policy tenant_isolation_knowledge_searches_all on public.knowledge_searches
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_lead_checkpoints_all on public.lead_checkpoints;
create policy tenant_isolation_lead_checkpoints_all on public.lead_checkpoints
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_lead_notes_all on public.lead_notes;
create policy tenant_isolation_lead_notes_all on public.lead_notes
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_lead_state_all on public.lead_state;
create policy tenant_isolation_lead_state_all on public.lead_state
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_lead_state_transitions_all on public.lead_state_transitions;
create policy tenant_isolation_lead_state_transitions_all on public.lead_state_transitions
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_llm_calls_all on public.llm_calls;
create policy tenant_isolation_llm_calls_all on public.llm_calls
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_mcp_oauth_codes_all on public.mcp_oauth_codes;
create policy tenant_isolation_mcp_oauth_codes_all on public.mcp_oauth_codes
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_mcp_oauth_refresh_all on public.mcp_oauth_refresh;
create policy tenant_isolation_mcp_oauth_refresh_all on public.mcp_oauth_refresh
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_meta_templates_all on public.meta_templates;
create policy tenant_isolation_meta_templates_all on public.meta_templates
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_metrics_all on public.metrics;
create policy tenant_isolation_metrics_all on public.metrics
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_org_memory_entries_all on public.org_memory_entries;
create policy tenant_isolation_org_memory_entries_all on public.org_memory_entries
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_org_memory_pointers_all on public.org_memory_pointers;
create policy tenant_isolation_org_memory_pointers_all on public.org_memory_pointers
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_org_memory_versions_all on public.org_memory_versions;
create policy tenant_isolation_org_memory_versions_all on public.org_memory_versions
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_outbound_copies_all on public.outbound_copies;
create policy tenant_isolation_outbound_copies_all on public.outbound_copies
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_pacing_ledger_all on public.pacing_ledger;
create policy tenant_isolation_pacing_ledger_all on public.pacing_ledger
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_playbook_pointers_all on public.playbook_pointers;
create policy tenant_isolation_playbook_pointers_all on public.playbook_pointers
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_playbook_versions_all on public.playbook_versions;
create policy tenant_isolation_playbook_versions_all on public.playbook_versions
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_promise_table_pointers_all on public.promise_table_pointers;
create policy tenant_isolation_promise_table_pointers_all on public.promise_table_pointers
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_promise_table_versions_all on public.promise_table_versions;
create policy tenant_isolation_promise_table_versions_all on public.promise_table_versions
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_reentry_knob_pointers_all on public.reentry_knob_pointers;
create policy tenant_isolation_reentry_knob_pointers_all on public.reentry_knob_pointers
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_reentry_knob_versions_all on public.reentry_knob_versions;
create policy tenant_isolation_reentry_knob_versions_all on public.reentry_knob_versions
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_reentry_template_pointers_all on public.reentry_template_pointers;
create policy tenant_isolation_reentry_template_pointers_all on public.reentry_template_pointers
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_reentry_template_versions_all on public.reentry_template_versions;
create policy tenant_isolation_reentry_template_versions_all on public.reentry_template_versions
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_send_ledger_all on public.send_ledger;
create policy tenant_isolation_send_ledger_all on public.send_ledger
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_skill_activations_all on public.skill_activations;
create policy tenant_isolation_skill_activations_all on public.skill_activations
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_skill_pointers_all on public.skill_pointers;
create policy tenant_isolation_skill_pointers_all on public.skill_pointers
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_skill_versions_all on public.skill_versions;
create policy tenant_isolation_skill_versions_all on public.skill_versions
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

drop policy if exists tenant_isolation_storage_redaction_queue_all on public.storage_redaction_queue;
create policy tenant_isolation_storage_redaction_queue_all on public.storage_redaction_queue
  for all
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  )
  with check (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

-- Storage: o caminho começa pelo id da empresa. Sem membership o dono da
-- instalação não lia a política de IA, o export LGPD nem o asset da skill.
drop policy if exists "tenant_read_ai_policy" on storage.objects;
create policy "tenant_read_ai_policy" on storage.objects for select
  using (
    bucket_id = 'ai-policy'
    and (
      public.fn_is_platform_admin()
      or exists (
        select 1 from public.user_organizations uo
        where uo.user_id = auth.uid()
          and uo.revoked_at is null
          and uo.organization_id = (split_part(name, '/', 1))::uuid
      )
    )
  );

drop policy if exists "tenant_write_ai_policy" on storage.objects;
create policy "tenant_write_ai_policy" on storage.objects for insert
  with check (
    bucket_id = 'ai-policy'
    and (
      public.fn_is_platform_admin()
      or exists (
        select 1 from public.user_organizations uo
        where uo.user_id = auth.uid()
          and uo.revoked_at is null
          and uo.organization_id = (split_part(name, '/', 1))::uuid
      )
    )
  );

drop policy if exists "tenant_delete_ai_policy" on storage.objects;
create policy "tenant_delete_ai_policy" on storage.objects for delete
  using (
    bucket_id = 'ai-policy'
    and (
      public.fn_is_platform_admin()
      or exists (
        select 1 from public.user_organizations uo
        where uo.user_id = auth.uid()
          and uo.revoked_at is null
          and uo.organization_id = (split_part(name, '/', 1))::uuid
      )
    )
  );

drop policy if exists "tenant_read_lgpd_exports" on storage.objects;
create policy "tenant_read_lgpd_exports" on storage.objects for select
  using (
    bucket_id = 'lgpd-exports'
    and (
      public.fn_is_platform_admin()
      or exists (
        select 1 from public.user_organizations uo
        where uo.user_id = auth.uid()
          and uo.revoked_at is null
          and uo.organization_id = (split_part(name, '/', 1))::uuid
      )
    )
  );

drop policy if exists "skill_assets_read" on storage.objects;
create policy "skill_assets_read" on storage.objects for select to authenticated
  using (
    bucket_id = 'skill-assets'
    and (
      split_part(name, '/', 1) = 'platform'
      or public.fn_is_platform_admin()
      or exists (
        select 1 from public.user_organizations uo
        where uo.user_id = auth.uid() and uo.revoked_at is null
          and uo.organization_id = (split_part(name, '/', 1))::uuid
      )
    )
  );

notify pgrst, 'reload schema';
