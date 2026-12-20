import { beforeAll, describe, expect, it } from "vitest";

import {
  GOV_ADMIN,
  GOV_AGENT_A,
  GOV_MANAGER,
  GOV_ORG,
  countAs,
  seedGov,
  sql,
  writeCountAs,
} from "./gov-helpers";

/**
 * 0225 — o dono da instalação, dentro da empresa do cliente e sem ser membro,
 * gravava funil e não gravava o menu do bot nem a resposta rápida da equipe.
 *
 * A rota de impersonate trata essa pessoa como admin. O INSERT usa o JWT dela.
 * Sem `fn_is_platform_admin()` na policy, o Postgres recusa a linha e a tela
 * mostra erro interno.
 *
 * Tirar o `or fn_is_platform_admin()` deixa o primeiro caso em 0. Abrir a
 * resposta compartilhada para o agente deixa o caso do agente em 1.
 */

const DONO = "dddddddd-1111-4000-8000-000000000099";
const ESTRANHO = "dddddddd-1111-4000-8000-000000000098";
const NOME_DO_BOT = "Dono 0225 bot";
const TITULO_DO_DONO = "Dono 0225 compartilhada";

beforeAll(() => {
  seedGov();
  sql(`
    insert into auth.users (id, email)
      values ('${DONO}', 'dono-0225@invariant.test')
      on conflict do nothing;
    insert into public.platform_admins (user_id, granted_by, reason)
      values ('${DONO}', '${GOV_ADMIN}', 'invariante do menu e da resposta rápida')
      on conflict (user_id) do nothing;
  `);
});

describe("0225 — dono da instalação grava menu e resposta rápida", () => {
  it("grava o bot na empresa em que entrou, sem ser membro", () => {
    expect(
      writeCountAs(
        DONO,
        `insert into public.followup_flow_pointers (organization_id, name, purpose, trigger_config)
           values ('${GOV_ORG}', '${NOME_DO_BOT}', 'bot', '{"kind":"inbound"}'::jsonb)`,
      ),
    ).toBe(1);
    expect(
      countAs(
        DONO,
        `select count(*) from public.followup_flow_pointers
          where organization_id = '${GOV_ORG}' and name = '${NOME_DO_BOT}';`,
      ),
    ).toBe(1);
  });

  it("grava a resposta rápida da equipe (sem dono pessoal)", () => {
    expect(
      writeCountAs(
        DONO,
        `insert into public.message_templates (organization_id, owner_user_id, title, body, created_by_user_id)
           values ('${GOV_ORG}', null, '${TITULO_DO_DONO}', 'Olá', '${DONO}')`,
      ),
    ).toBe(1);
    expect(
      countAs(
        DONO,
        `select count(*) from public.message_templates
          where organization_id = '${GOV_ORG}' and title = '${TITULO_DO_DONO}';`,
      ),
    ).toBe(1);
  });

  it("quem não é membro e não é dono da instalação continua de fora", () => {
    expect(
      writeCountAs(
        ESTRANHO,
        `insert into public.followup_flow_pointers (organization_id, name, purpose)
           values ('${GOV_ORG}', 'Estranho 0225 bot', 'bot')`,
      ),
    ).toBe(0);
    expect(
      writeCountAs(
        ESTRANHO,
        `insert into public.message_templates (organization_id, owner_user_id, title, body)
           values ('${GOV_ORG}', null, 'Estranho 0225', 'oi')`,
      ),
    ).toBe(0);
  });

  it("o agente da empresa continua sem gravar resposta da equipe", () => {
    expect(
      writeCountAs(
        GOV_AGENT_A,
        `insert into public.message_templates (organization_id, owner_user_id, title, body)
           values ('${GOV_ORG}', null, 'Agente 0225 compartilhada', 'oi')`,
      ),
    ).toBe(0);
  });

  it("CONTROLE: o gerente da empresa grava a resposta da equipe", () => {
    expect(
      writeCountAs(
        GOV_MANAGER,
        `insert into public.message_templates (organization_id, owner_user_id, title, body)
           values ('${GOV_ORG}', null, 'Gerente 0225 compartilhada', 'oi')`,
      ),
    ).toBe(1);
  });
});
