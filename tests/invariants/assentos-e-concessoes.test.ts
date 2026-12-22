import { beforeAll, describe, expect, it } from "vitest";

import {
  GOV_ADMIN,
  GOV_AGENT_A,
  GOV_ORG,
  seedGov,
  sql,
  writeCountAs,
} from "./gov-helpers";

/**
 * 0227 — a empresa nasce com 5 subusuários e a concessão soma poder.
 * Medido no Postgres que o kit aplica (baseline), com JWT de verdade.
 */

const ORG_NASCIDA = "dddddddd-0227-4000-8000-000000000001";
const ORG_CHEIA = "dddddddd-0227-4000-8000-000000000002";
const DONO = "dddddddd-0227-4000-8000-000000000010";
const EXTRA = [
  "dddddddd-0227-4000-8000-000000000011",
  "dddddddd-0227-4000-8000-000000000012",
  "dddddddd-0227-4000-8000-000000000013",
];

beforeAll(() => {
  seedGov();
  sql(`
    insert into auth.users (id, email) values
      ('${DONO}', 'dono-0227@invariant.test'),
      ('${EXTRA[0]}', 'extra1-0227@invariant.test'),
      ('${EXTRA[1]}', 'extra2-0227@invariant.test'),
      ('${EXTRA[2]}', 'extra3-0227@invariant.test')
    on conflict do nothing;
    insert into public.organizations (id, slug, legal_name, display_name)
      values ('${ORG_NASCIDA}', 'nascida-0227', 'Nascida 0227', 'Nascida')
      on conflict do nothing;
    insert into public.organizations (id, slug, legal_name, display_name, seat_limit)
      values ('${ORG_CHEIA}', 'cheia-0227', 'Cheia 0227', 'Cheia', 1)
      on conflict (id) do update set seat_limit = 1;
    insert into public.user_organizations (user_id, organization_id, role, accepted_at)
      values
        ('${DONO}', '${ORG_CHEIA}', 'admin', now()),
        ('${EXTRA[0]}', '${ORG_CHEIA}', 'agent', now()),
        ('${EXTRA[1]}', '${ORG_CHEIA}', 'agent', now()),
        ('${EXTRA[2]}', '${ORG_CHEIA}', 'viewer', now())
      on conflict do nothing;
  `);
});

describe("0227 assentos", () => {
  it("empresa nova nasce com 5 subusuários e assistentes ligados", () => {
    const linha = sql(`
      select seat_limit::text || '|' || assistentes_habilitados::text
      from public.organizations where id = '${ORG_NASCIDA}';
    `);
    expect(linha).toBe("5|true");
  });

  it("quem já tem mais gente não fica preso no 1", () => {
    sql(`
      update public.organizations o
      set seat_limit = greatest(
        o.seat_limit,
        greatest(0, (
          select count(*)::int from public.user_organizations u
          where u.organization_id = o.id and u.revoked_at is null
        ) - 1)
      )
      where o.id = '${ORG_CHEIA}';
    `);
    expect(sql(`select seat_limit::text from public.organizations where id = '${ORG_CHEIA}';`)).toBe("3");
  });

  it("recusa teto negativo e capacidade que não existe", () => {
    expect(() =>
      sql(`update public.organizations set seat_limit = -1 where id = '${ORG_NASCIDA}';`),
    ).toThrow(/organizations_seat_limit_check/);
    expect(() =>
      sql(`
        insert into public.member_grants (organization_id, user_id, capability)
        values ('${GOV_ORG}', '${GOV_AGENT_A}', 'ai.credentials.manage');
      `),
    ).toThrow(/member_grants_capability_check/);
  });

  it("dois convites pendentes do mesmo e-mail não ocupam duas vagas", () => {
    sql(`
      insert into public.team_invites (organization_id, email, role, expires_at)
      values ('${ORG_NASCIDA}', 'um@invariant.test', 'agent', now() + interval '1 day');
    `);
    expect(() =>
      sql(`
        insert into public.team_invites (organization_id, email, role, expires_at)
        values ('${ORG_NASCIDA}', 'um@invariant.test', 'agent', now() + interval '1 day');
      `),
    ).toThrow(/idx_team_invites_email_pendente/);
  });
});

describe("0227 concessões na RLS", () => {
  it("a anon key não executa as funções novas", () => {
    const tem = sql(
      `select has_function_privilege('anon', 'public.fn_tem_concessao(uuid, text)', 'execute');`,
    );
    const ligados = sql(
      `select has_function_privilege('anon', 'public.fn_assistentes_ligados(uuid)', 'execute');`,
    );
    expect(tem).toBe("f");
    expect(ligados).toBe("f");
  });

  it("atendente não grava assistente; a concessão libera; desligar a empresa fecha de novo", () => {
    const sem = writeCountAs(
      GOV_AGENT_A,
      `insert into public.ai_agents (organization_id, name, system_prompt)
       values ('${GOV_ORG}', 'Sem concessao', 'x')`,
    );
    expect(sem).toBe(0);

    const admin = writeCountAs(
      GOV_ADMIN,
      `insert into public.ai_agents (organization_id, name, system_prompt)
       values ('${GOV_ORG}', 'Do admin', 'x')`,
    );
    expect(admin).toBe(1);

    const grant = writeCountAs(
      GOV_ADMIN,
      `insert into public.member_grants (organization_id, user_id, capability)
       values ('${GOV_ORG}', '${GOV_AGENT_A}', 'ai.agents.manage')`,
    );
    expect(grant).toBe(1);

    const com = writeCountAs(
      GOV_AGENT_A,
      `insert into public.ai_agents (organization_id, name, system_prompt)
       values ('${GOV_ORG}', 'Com concessao', 'x')`,
    );
    expect(com).toBe(1);

    sql(`update public.organizations set assistentes_habilitados = false where id = '${GOV_ORG}';`);
    const fechado = writeCountAs(
      GOV_AGENT_A,
      `insert into public.ai_agents (organization_id, name, system_prompt)
       values ('${GOV_ORG}', 'Fechado', 'x')`,
    );
    const adminFechado = writeCountAs(
      GOV_ADMIN,
      `insert into public.ai_agents (organization_id, name, system_prompt)
       values ('${GOV_ORG}', 'Admin fechado', 'x')`,
    );
    expect(fechado).toBe(0);
    expect(adminFechado).toBe(0);
    sql(`update public.organizations set assistentes_habilitados = true where id = '${GOV_ORG}';`);
  });

  it("atendente não concede poder, e a credencial de IA não entrou na policy", () => {
    const negado = writeCountAs(
      GOV_AGENT_A,
      `insert into public.member_grants (organization_id, user_id, capability)
       values ('${GOV_ORG}', '${GOV_AGENT_A}', 'ai.bots.manage')`,
    );
    expect(negado).toBe(0);
    const credencial = sql(`
      select count(*)::text from pg_policies
      where schemaname = 'public'
        and tablename = 'ai_provider_credentials'
        and (coalesce(qual, '') || coalesce(with_check, '')) like '%fn_tem_concessao%';
    `);
    expect(credencial).toBe("0");
  });
});
