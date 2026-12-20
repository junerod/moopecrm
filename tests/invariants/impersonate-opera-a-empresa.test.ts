import { beforeAll, describe, expect, it } from "vitest";

import {
  GOV_ADMIN,
  GOV_AGENT_A,
  GOV_ORG,
  GOV_SESSION,
  countAs,
  seedGov,
  sql,
  writeCountAs,
} from "./gov-helpers";

/**
 * 0226 — o dono da instalação, dentro da empresa e sem ser membro, abria a
 * ficha do assistente e a lista de versões vinha vazia. A rota já o tratava
 * como admin; a RLS de `ai_agent_versions` só aceitava membership.
 *
 * Tirar o `or fn_is_platform_admin()` da SELECT deixa o primeiro caso em 0.
 * Abrir a escrita para o agente da empresa deixa o caso do agente em 1.
 */

const DONO = "dddddddd-2222-4000-8000-000000000099";
const ESTRANHO = "dddddddd-2222-4000-8000-000000000098";
const AGENTE = "dddddddd-2222-4000-8000-000000000001";
const VERSAO = "dddddddd-2222-4000-8000-000000000002";

beforeAll(() => {
  seedGov();
  sql(`
    insert into auth.users (id, email)
      values
        ('${DONO}', 'dono-0226@invariant.test'),
        ('${ESTRANHO}', 'estranho-0226@invariant.test')
      on conflict do nothing;
    insert into public.platform_admins (user_id, granted_by, reason)
      values ('${DONO}', '${GOV_ADMIN}', 'invariante do impersonate na empresa')
      on conflict (user_id) do nothing;
    insert into public.ai_agents (id, organization_id, name, system_prompt)
      values ('${AGENTE}', '${GOV_ORG}', 'Agente 0226', 'prompt')
      on conflict do nothing;
    insert into public.ai_agent_versions
      (id, organization_id, agent_id, version_number, system_prompt, provider, model, channel_session_id, status)
      values ('${VERSAO}', '${GOV_ORG}', '${AGENTE}', 1, 'prompt 0226', 'anthropic', 'claude-sonnet-4-6', '${GOV_SESSION}', 'draft')
      on conflict do nothing;
  `);
});

describe("0226 — dono da instalação opera o assistente da empresa", () => {
  it("lê a versão do assistente sem ser membro", () => {
    expect(
      countAs(
        DONO,
        `select count(*) from public.ai_agent_versions where id = '${VERSAO}';`,
      ),
    ).toBe(1);
  });

  it("grava rascunho novo do assistente", () => {
    expect(
      writeCountAs(
        DONO,
        `insert into public.ai_agent_versions
           (organization_id, agent_id, version_number, system_prompt, provider, model, channel_session_id, status)
         values ('${GOV_ORG}', '${AGENTE}', 2, 'rascunho do suporte', 'anthropic', 'claude-sonnet-4-6', '${GOV_SESSION}', 'draft')`,
      ),
    ).toBe(1);
  });

  it("quem não é membro e não é dono da instalação continua de fora", () => {
    expect(
      countAs(
        ESTRANHO,
        `select count(*) from public.ai_agent_versions where id = '${VERSAO}';`,
      ),
    ).toBe(0);
    expect(
      writeCountAs(
        ESTRANHO,
        `insert into public.ai_agent_versions
           (organization_id, agent_id, version_number, system_prompt, provider, model, channel_session_id, status)
         values ('${GOV_ORG}', '${AGENTE}', 9, 'rascunho estranho', 'anthropic', 'claude-sonnet-4-6', '${GOV_SESSION}', 'draft')`,
      ),
    ).toBe(0);
  });

  it("o agente da empresa continua sem gravar versão", () => {
    expect(
      writeCountAs(
        GOV_AGENT_A,
        `insert into public.ai_agent_versions
           (organization_id, agent_id, version_number, system_prompt, provider, model, channel_session_id, status)
         values ('${GOV_ORG}', '${AGENTE}', 8, 'rascunho do agente', 'anthropic', 'claude-sonnet-4-6', '${GOV_SESSION}', 'draft')`,
      ),
    ).toBe(0);
  });

  it("CONTROLE: o admin da empresa lê a versão", () => {
    expect(
      countAs(
        GOV_ADMIN,
        `select count(*) from public.ai_agent_versions where id = '${VERSAO}';`,
      ),
    ).toBe(1);
  });
});
