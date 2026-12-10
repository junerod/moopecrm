-- 0217: a chave salva voltava como "nenhuma chave"
--
-- O POST grava com service_role (bypassa RLS) e a tela responde "Credencial
-- salva". A lista lê com o JWT de quem está na sessão, pela view
-- `ai_provider_credentials_safe` (`security_invoker`). Desde a 0150 a única
-- policy que sobrou é FOR ALL exigindo membership E papel admin. O dono da
-- instalação, dentro da empresa do cliente pelo modo de suporte, não é
-- membro: a gravação passa, o SELECT devolve zero linhas, e a tela diz
-- "Nenhuma chave cadastrada ainda".
--
-- O mesmo vazio mente para o manager. A página deixa ele entrar
-- (`app/app/ai/credentials/page.tsx` exige manager para ver e admin para
-- gravar) e a policy exigia admin, então uma chave que o admin gravou some
-- para quem só gere.
--
-- SELECT volta, separado da escrita. Escrita continua só do admin da
-- empresa (a policy FOR ALL da 0150). Leitura: manager da empresa, ou o
-- dono da instalação (`fn_is_platform_admin`), no mesmo molde das outras
-- tabelas. As três colunas do segredo continuam sem GRANT para
-- `authenticated` — esta policy não as devolve.
--
-- Este bloco tem de ficar DEPOIS do da 0150 no baseline: aquele dá
-- `drop policy` nesta mesma policy. Reaplicar o arquivo inteiro derruba e
-- este apêndice recria. A ordem é o que deixa o estado final certo.

drop policy if exists tenant_isolation_ai_provider_credentials_select on public.ai_provider_credentials;
create policy tenant_isolation_ai_provider_credentials_select
  on public.ai_provider_credentials
  for select
  using (
    (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
    )
    or public.fn_is_platform_admin()
  );

notify pgrst, 'reload schema';
