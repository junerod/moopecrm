import { beforeAll, describe, expect, it } from "vitest";

import {
  GOV_ADMIN,
  GOV_AGENT_A,
  GOV_ORG,
  countAs,
  seedGov,
  sql,
} from "./gov-helpers";

/**
 * 0228 — sem recorte o funil continua visível. Com funil escolhido, o outro some.
 * Cota nova nasce em 5. Função da anon key não executa.
 */

const FUNIL_A = "dddddddd-0228-4000-8000-0000000000a1";
const FUNIL_B = "dddddddd-0228-4000-8000-0000000000b2";
const ORG_NOVA = "dddddddd-0228-4000-8000-000000000001";

beforeAll(() => {
  seedGov();
  sql(`
    insert into public.organizations (id, slug, legal_name, display_name)
      values ('${ORG_NOVA}', 'nascida-0228', 'Nascida 0228', 'Nascida')
      on conflict do nothing;
    insert into public.crm_pipelines (id, organization_id, name, slug)
      values
        ('${FUNIL_A}', '${GOV_ORG}', 'Funil A 0228', 'funil-a-0228'),
        ('${FUNIL_B}', '${GOV_ORG}', 'Funil B 0228', 'funil-b-0228')
      on conflict do nothing;
  `);
});

describe("0228 cotas e funções", () => {
  it("empresa nova nasce com 5 assistentes e 5 bots", () => {
    const row = sql(
      `select assistant_limit || '|' || bot_limit from public.organizations where id = '${ORG_NOVA}';`,
    );
    expect(row).toBe("5|5");
  });

  it("a anon key não executa as funções de funil", () => {
    expect(sql(`select has_function_privilege('anon', 'public.fn_ve_funil(uuid, uuid)', 'execute');`)).toBe("f");
    expect(sql(`select has_function_privilege('anon', 'public.fn_atende_funil(uuid, uuid)', 'execute');`)).toBe("f");
    expect(sql(`select has_function_privilege('anon', 'public.fn_nivel_modulo(uuid, text)', 'execute');`)).toBe("f");
  });
});

describe("0228 funil por pessoa", () => {
  it("sem recorte o atendente vê os dois funis", () => {
    const vistos = countAs(
      GOV_AGENT_A,
      `select count(*) from public.crm_pipelines where id in ('${FUNIL_A}', '${FUNIL_B}');`,
    );
    expect(vistos).toBe(2);
  });

  it("com funil escolhido o outro some, e o admin continua vendo os dois", () => {
    sql(`
      insert into public.member_access (organization_id, user_id, personalizado, funil_escopo)
        values ('${GOV_ORG}', '${GOV_AGENT_A}', true, 'escolhidos')
        on conflict (organization_id, user_id) do update
          set personalizado = true, funil_escopo = 'escolhidos';
      insert into public.member_module_access (organization_id, user_id, module_key, nivel)
        values ('${GOV_ORG}', '${GOV_AGENT_A}', 'funis', 'opera')
        on conflict (organization_id, user_id, module_key) do update set nivel = 'opera';
      insert into public.user_pipeline_access (organization_id, user_id, pipeline_id, pode_ver, pode_atender)
        values ('${GOV_ORG}', '${GOV_AGENT_A}', '${FUNIL_A}', true, true)
        on conflict do nothing;
    `);

    const doAgente = countAs(
      GOV_AGENT_A,
      `select count(*) from public.crm_pipelines where id in ('${FUNIL_A}', '${FUNIL_B}');`,
    );
    expect(doAgente).toBe(1);

    const doAdmin = countAs(
      GOV_ADMIN,
      `select count(*) from public.crm_pipelines where id in ('${FUNIL_A}', '${FUNIL_B}');`,
    );
    expect(doAdmin).toBe(2);
  });

  it("módulo de funil desligado na empresa esconde o quadro até do admin", () => {
    sql(`
      insert into public.organization_modules (organization_id, module_key, enabled)
        values ('${GOV_ORG}', 'funis', false)
        on conflict (organization_id, module_key) do update set enabled = false;
    `);
    const linha = sql(
      `select enabled::text from public.organization_modules where organization_id = '${GOV_ORG}' and module_key = 'funis';`,
    );
    expect(linha).toBe("false");
    const nivel = sql(`
      set role authenticated;
      select set_config('request.jwt.claims', '{"sub":"${GOV_ADMIN}"}', false);
      select public.fn_nivel_modulo('${GOV_ORG}', 'funis');
    `);
    expect(nivel.split("\n").filter(Boolean).at(-1)).toBe("nenhum");
    const doAdmin = countAs(
      GOV_ADMIN,
      `select count(*) from public.crm_pipelines where id in ('${FUNIL_A}', '${FUNIL_B}');`,
    );
    expect(doAdmin).toBe(0);
    sql(`
      update public.organization_modules
        set enabled = true
        where organization_id = '${GOV_ORG}' and module_key = 'funis';
    `);
  });
});
