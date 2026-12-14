-- Catálogo da casa: produto e serviço que a empresa oferece.
-- O módulo nasce desligado (organizations.settings.modulos.catalogo).
-- Valor vazio não vira zero: sob consulta guarda price_cents nulo.
-- A proposta copia o valor na hora. Esta migration não emite cobrança.

create table if not exists public.catalog_items (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null,
  name text not null,
  description text not null default '',
  unit text,
  price_mode text not null,
  price_cents integer,
  currency text not null default 'BRL',
  image_path text,
  active boolean not null default true,
  position numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catalog_items_kind_check check (kind in ('produto', 'servico')),
  constraint catalog_items_name_len check (char_length(name) between 1 and 160),
  constraint catalog_items_price_mode_check check (price_mode in ('fixo', 'sob_consulta')),
  constraint catalog_items_preco_check check (
    (price_mode = 'sob_consulta' and price_cents is null)
    or (price_mode = 'fixo' and price_cents is not null and price_cents >= 0)
  ),
  constraint catalog_items_currency_len check (char_length(currency) = 3)
);

create index if not exists idx_catalog_items_org
  on public.catalog_items (organization_id, active, position);

alter table public.catalog_items enable row level security;

drop policy if exists tenant_isolation_catalog_items_all on public.catalog_items;
create policy tenant_isolation_catalog_items_all
  on public.catalog_items
  for all
  using (
    (organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'agent'))
    or public.fn_is_platform_admin()
  )
  with check (
    (organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'agent'))
    or public.fn_is_platform_admin()
  );

comment on table public.catalog_items is
  'Produto ou serviço da empresa. Não é a loja sincronizada nem a oferta da frota. O módulo começa desligado.';

create table if not exists public.contact_proposal_items (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  proposal_id uuid not null references public.contact_proposals(id) on delete cascade,
  catalog_item_id uuid references public.catalog_items(id) on delete set null,
  name text not null,
  kind text not null,
  unit text,
  price_mode text not null,
  price_cents integer,
  currency text not null default 'BRL',
  quantity numeric not null default 1,
  position numeric not null default 0,
  created_at timestamptz not null default now(),
  constraint contact_proposal_items_kind_check check (kind in ('produto', 'servico')),
  constraint contact_proposal_items_name_len check (char_length(name) between 1 and 160),
  constraint contact_proposal_items_price_mode_check check (price_mode in ('fixo', 'sob_consulta')),
  constraint contact_proposal_items_preco_check check (
    (price_mode = 'sob_consulta' and price_cents is null)
    or (price_mode = 'fixo' and price_cents is not null and price_cents >= 0)
  ),
  constraint contact_proposal_items_quantity_check check (quantity > 0 and quantity <= 9999)
);

create index if not exists idx_contact_proposal_items_org
  on public.contact_proposal_items (organization_id, proposal_id);

alter table public.contact_proposal_items enable row level security;

drop policy if exists tenant_isolation_contact_proposal_items_all
  on public.contact_proposal_items;
create policy tenant_isolation_contact_proposal_items_all
  on public.contact_proposal_items
  for all
  using (
    (organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'agent'))
    or public.fn_is_platform_admin()
  )
  with check (
    (organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'agent'))
    or public.fn_is_platform_admin()
  );

comment on table public.contact_proposal_items is
  'Linha da proposta com o valor copiado no momento em que a equipe guardou. Mudar o catálogo depois não altera a proposta já aberta.';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'catalogo-midia',
  'catalogo-midia',
  false,
  1572864,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

notify pgrst, 'reload schema';
