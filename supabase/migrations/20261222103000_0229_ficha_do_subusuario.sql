-- Ficha do subusuário: o convite deixa de ser só um e-mail.
-- Nome, telefone, cargo e endereço opcional ficam no convite e, no aceite,
-- na membership desta empresa. Convite antigo sem esses campos continua válido.

alter table public.team_invites
  add column if not exists full_name text;
alter table public.team_invites
  add column if not exists phone text;
alter table public.team_invites
  add column if not exists job_title text;
alter table public.team_invites
  add column if not exists address text;

alter table public.user_organizations
  add column if not exists display_name text;
alter table public.user_organizations
  add column if not exists phone text;
alter table public.user_organizations
  add column if not exists job_title text;
alter table public.user_organizations
  add column if not exists address text;

comment on column public.team_invites.full_name is
  'Nome da pessoa convidada. Convite antigo pode estar vazio.';
comment on column public.user_organizations.job_title is
  'O que esta pessoa faz nesta empresa. Não é o papel de acesso.';

alter table public.member_grants
  drop constraint if exists member_grants_capability_check;
alter table public.member_grants
  add constraint member_grants_capability_check
  check (capability in ('ai.agents.manage', 'ai.bots.manage', 'team.manage'));
