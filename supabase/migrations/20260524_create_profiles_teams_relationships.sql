begin;

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.gerar_codigo_atleta()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_codigo text;
  v_existe boolean;
begin
  loop
    v_codigo := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));

    if to_regclass('public.perfis') is null then
      return v_codigo;
    end if;

    execute 'select exists(select 1 from public.perfis where codigo_atleta = $1)'
      into v_existe
      using v_codigo;

    exit when not v_existe;
  end loop;

  return v_codigo;
end;
$$;

create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  email text,
  tipo_perfil text not null default 'atleta',
  codigo_atleta text not null default public.gerar_codigo_atleta(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint perfis_tipo_perfil_check
    check (tipo_perfil in ('atleta', 'profissional', 'ambos'))
);

alter table public.perfis add column if not exists nome text;
alter table public.perfis add column if not exists email text;
alter table public.perfis add column if not exists tipo_perfil text default 'atleta';
alter table public.perfis add column if not exists codigo_atleta text default public.gerar_codigo_atleta();
alter table public.perfis add column if not exists created_at timestamptz not null default now();
alter table public.perfis add column if not exists updated_at timestamptz not null default now();
alter table public.perfis alter column tipo_perfil set default 'atleta';
alter table public.perfis alter column codigo_atleta set default public.gerar_codigo_atleta();
alter table public.perfis alter column created_at set default now();
alter table public.perfis alter column updated_at set default now();

update public.perfis
set codigo_atleta = public.gerar_codigo_atleta()
where codigo_atleta is null;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'perfis'
      and column_name = 'codigo_atleta'
  )
  and not exists (select 1 from public.perfis where codigo_atleta is null) then
    alter table public.perfis alter column codigo_atleta set not null;
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'perfis'
      and column_name = 'tipo_perfil'
  )
  and not exists (select 1 from public.perfis where tipo_perfil is null) then
    alter table public.perfis alter column tipo_perfil set not null;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.perfis'::regclass
      and conname = 'perfis_id_fkey'
  ) then
    alter table public.perfis
      add constraint perfis_id_fkey
      foreign key (id) references auth.users(id) on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.perfis'::regclass
      and conname = 'perfis_tipo_perfil_check'
  ) then
    alter table public.perfis
      add constraint perfis_tipo_perfil_check
      check (tipo_perfil in ('atleta', 'profissional', 'ambos'));
  end if;
end;
$$;

create unique index if not exists perfis_email_unique_idx
  on public.perfis (email)
  where email is not null;

create unique index if not exists perfis_codigo_atleta_unique_idx
  on public.perfis (codigo_atleta);

create index if not exists perfis_tipo_perfil_idx
  on public.perfis (tipo_perfil);

create table if not exists public.equipes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  descricao text,
  owner_id uuid not null references public.perfis(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.equipes add column if not exists descricao text;
alter table public.equipes add column if not exists owner_id uuid;
alter table public.equipes add column if not exists created_at timestamptz not null default now();
alter table public.equipes add column if not exists updated_at timestamptz not null default now();
alter table public.equipes alter column id set default gen_random_uuid();
alter table public.equipes alter column created_at set default now();
alter table public.equipes alter column updated_at set default now();

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'equipes'
      and column_name = 'owner_id'
  )
  and not exists (select 1 from public.equipes where owner_id is null) then
    alter table public.equipes alter column owner_id set not null;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.equipes'::regclass
      and conname = 'equipes_owner_id_fkey'
  ) then
    alter table public.equipes
      add constraint equipes_owner_id_fkey
      foreign key (owner_id) references public.perfis(id) on delete cascade;
  end if;
end;
$$;

create index if not exists equipes_owner_id_idx
  on public.equipes (owner_id);

create index if not exists equipes_created_at_idx
  on public.equipes (created_at desc);

create table if not exists public.equipe_profissionais (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid not null references public.equipes(id) on delete cascade,
  profissional_id uuid not null references public.perfis(id) on delete cascade,
  papel text not null default 'profissional',
  status text not null default 'ativo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint equipe_profissionais_papel_check
    check (papel in ('dono', 'profissional')),
  constraint equipe_profissionais_status_check
    check (status in ('pendente', 'ativo', 'inativo', 'removido'))
);

alter table public.equipe_profissionais add column if not exists equipe_id uuid;
alter table public.equipe_profissionais add column if not exists profissional_id uuid;
alter table public.equipe_profissionais add column if not exists papel text default 'profissional';
alter table public.equipe_profissionais add column if not exists status text default 'ativo';
alter table public.equipe_profissionais add column if not exists created_at timestamptz not null default now();
alter table public.equipe_profissionais add column if not exists updated_at timestamptz not null default now();
alter table public.equipe_profissionais alter column id set default gen_random_uuid();
alter table public.equipe_profissionais alter column papel set default 'profissional';
alter table public.equipe_profissionais alter column status set default 'ativo';
alter table public.equipe_profissionais alter column created_at set default now();
alter table public.equipe_profissionais alter column updated_at set default now();

do $$
begin
  if not exists (select 1 from public.equipe_profissionais where equipe_id is null) then
    alter table public.equipe_profissionais alter column equipe_id set not null;
  end if;

  if not exists (select 1 from public.equipe_profissionais where profissional_id is null) then
    alter table public.equipe_profissionais alter column profissional_id set not null;
  end if;

  if not exists (select 1 from public.equipe_profissionais where papel is null) then
    alter table public.equipe_profissionais alter column papel set not null;
  end if;

  if not exists (select 1 from public.equipe_profissionais where status is null) then
    alter table public.equipe_profissionais alter column status set not null;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.equipe_profissionais'::regclass
      and conname = 'equipe_profissionais_equipe_id_fkey'
  ) then
    alter table public.equipe_profissionais
      add constraint equipe_profissionais_equipe_id_fkey
      foreign key (equipe_id) references public.equipes(id) on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.equipe_profissionais'::regclass
      and conname = 'equipe_profissionais_profissional_id_fkey'
  ) then
    alter table public.equipe_profissionais
      add constraint equipe_profissionais_profissional_id_fkey
      foreign key (profissional_id) references public.perfis(id) on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.equipe_profissionais'::regclass
      and conname = 'equipe_profissionais_papel_check'
  ) then
    alter table public.equipe_profissionais
      add constraint equipe_profissionais_papel_check
      check (papel in ('dono', 'profissional'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.equipe_profissionais'::regclass
      and conname = 'equipe_profissionais_status_check'
  ) then
    alter table public.equipe_profissionais
      add constraint equipe_profissionais_status_check
      check (status in ('pendente', 'ativo', 'inativo', 'removido'));
  end if;
end;
$$;

create unique index if not exists equipe_profissionais_equipe_profissional_unique_idx
  on public.equipe_profissionais (equipe_id, profissional_id);

create index if not exists equipe_profissionais_profissional_id_idx
  on public.equipe_profissionais (profissional_id);

create index if not exists equipe_profissionais_equipe_id_idx
  on public.equipe_profissionais (equipe_id);

create index if not exists equipe_profissionais_status_idx
  on public.equipe_profissionais (status);

create table if not exists public.equipe_atletas (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid not null references public.equipes(id) on delete cascade,
  atleta_user_id uuid not null references public.perfis(id) on delete cascade,
  adicionado_por uuid not null references public.perfis(id) on delete cascade,
  status text not null default 'pendente',
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint equipe_atletas_status_check
    check (status in ('pendente', 'ativo', 'recusado', 'removido'))
);

alter table public.equipe_atletas add column if not exists equipe_id uuid;
alter table public.equipe_atletas add column if not exists atleta_user_id uuid;
alter table public.equipe_atletas add column if not exists adicionado_por uuid;
alter table public.equipe_atletas add column if not exists status text default 'pendente';
alter table public.equipe_atletas add column if not exists created_at timestamptz not null default now();
alter table public.equipe_atletas add column if not exists accepted_at timestamptz;
alter table public.equipe_atletas add column if not exists updated_at timestamptz not null default now();
alter table public.equipe_atletas alter column id set default gen_random_uuid();
alter table public.equipe_atletas alter column status set default 'pendente';
alter table public.equipe_atletas alter column created_at set default now();
alter table public.equipe_atletas alter column updated_at set default now();

do $$
begin
  if not exists (select 1 from public.equipe_atletas where equipe_id is null) then
    alter table public.equipe_atletas alter column equipe_id set not null;
  end if;

  if not exists (select 1 from public.equipe_atletas where atleta_user_id is null) then
    alter table public.equipe_atletas alter column atleta_user_id set not null;
  end if;

  if not exists (select 1 from public.equipe_atletas where adicionado_por is null) then
    alter table public.equipe_atletas alter column adicionado_por set not null;
  end if;

  if not exists (select 1 from public.equipe_atletas where status is null) then
    alter table public.equipe_atletas alter column status set not null;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.equipe_atletas'::regclass
      and conname = 'equipe_atletas_equipe_id_fkey'
  ) then
    alter table public.equipe_atletas
      add constraint equipe_atletas_equipe_id_fkey
      foreign key (equipe_id) references public.equipes(id) on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.equipe_atletas'::regclass
      and conname = 'equipe_atletas_atleta_user_id_fkey'
  ) then
    alter table public.equipe_atletas
      add constraint equipe_atletas_atleta_user_id_fkey
      foreign key (atleta_user_id) references public.perfis(id) on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.equipe_atletas'::regclass
      and conname = 'equipe_atletas_adicionado_por_fkey'
  ) then
    alter table public.equipe_atletas
      add constraint equipe_atletas_adicionado_por_fkey
      foreign key (adicionado_por) references public.perfis(id) on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.equipe_atletas'::regclass
      and conname = 'equipe_atletas_status_check'
  ) then
    alter table public.equipe_atletas
      add constraint equipe_atletas_status_check
      check (status in ('pendente', 'ativo', 'recusado', 'removido'));
  end if;
end;
$$;

create unique index if not exists equipe_atletas_equipe_atleta_unique_idx
  on public.equipe_atletas (equipe_id, atleta_user_id);

create index if not exists equipe_atletas_equipe_id_idx
  on public.equipe_atletas (equipe_id);

create index if not exists equipe_atletas_atleta_user_id_idx
  on public.equipe_atletas (atleta_user_id);

create index if not exists equipe_atletas_adicionado_por_idx
  on public.equipe_atletas (adicionado_por);

create index if not exists equipe_atletas_status_idx
  on public.equipe_atletas (status);

alter table public.avaliacoes add column if not exists client_id text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.avaliacoes'::regclass
      and conname = 'avaliacoes_atleta_id_fkey'
  ) then
    alter table public.avaliacoes
      add constraint avaliacoes_atleta_id_fkey
      foreign key (atleta_id) references public.atletas(id) on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.avaliacoes'::regclass
      and conname = 'avaliacoes_user_id_fkey'
  ) then
    alter table public.avaliacoes
      add constraint avaliacoes_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
end;
$$;

create unique index if not exists avaliacoes_user_client_id_unique_idx
  on public.avaliacoes (user_id, client_id)
  where client_id is not null;

create index if not exists avaliacoes_user_id_idx
  on public.avaliacoes (user_id);

create index if not exists avaliacoes_atleta_id_idx
  on public.avaliacoes (atleta_id);

create index if not exists avaliacoes_data_idx
  on public.avaliacoes (data desc);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_nome text;
  v_tipo text;
begin
  v_nome := nullif(trim(coalesce(new.raw_user_meta_data ->> 'nome', new.raw_user_meta_data ->> 'name', '')), '');
  v_tipo := coalesce(
    new.raw_user_meta_data ->> 'tipo_perfil',
    new.raw_user_meta_data ->> 'perfil',
    'atleta'
  );

  if v_tipo = 'nutricionista' then
    v_tipo := 'profissional';
  end if;

  if v_tipo not in ('atleta', 'profissional', 'ambos') then
    v_tipo := 'atleta';
  end if;

  insert into public.perfis (id, nome, email, tipo_perfil)
  values (
    new.id,
    coalesce(v_nome, nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Atleta'),
    new.email,
    v_tipo
  )
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.buscar_atleta_por_codigo(p_codigo text)
returns table (
  id uuid,
  nome text,
  codigo_atleta text
)
language sql
security definer
set search_path = public
stable
as $$
  select p.id, p.nome, p.codigo_atleta
  from public.perfis p
  where p.codigo_atleta = upper(trim(p_codigo))
    and p.tipo_perfil in ('atleta', 'ambos')
  limit 1;
$$;

create or replace function public.is_equipe_owner(p_equipe_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.equipes e
    where e.id = p_equipe_id
      and e.owner_id = auth.uid()
  );
$$;

create or replace function public.is_profissional_ativo(p_equipe_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.is_equipe_owner(p_equipe_id)
    or exists (
      select 1
      from public.equipe_profissionais ep
      where ep.equipe_id = p_equipe_id
        and ep.profissional_id = auth.uid()
        and ep.status = 'ativo'
    );
$$;

create or replace function public.profissional_pode_ver_atleta(p_atleta_user_id text)
returns boolean
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_atleta_user_id uuid;
begin
  begin
    v_atleta_user_id := p_atleta_user_id::uuid;
  exception
    when invalid_text_representation then
      return false;
  end;

  return exists (
    select 1
    from public.equipe_atletas ea
    where ea.atleta_user_id = v_atleta_user_id
      and ea.status = 'ativo'
      and (
        public.is_equipe_owner(ea.equipe_id)
        or public.is_profissional_ativo(ea.equipe_id)
      )
  );
end;
$$;

drop trigger if exists trg_perfis_updated_at on public.perfis;
create trigger trg_perfis_updated_at
before update on public.perfis
for each row execute function public.set_updated_at();

drop trigger if exists trg_equipes_updated_at on public.equipes;
create trigger trg_equipes_updated_at
before update on public.equipes
for each row execute function public.set_updated_at();

drop trigger if exists trg_equipe_profissionais_updated_at on public.equipe_profissionais;
create trigger trg_equipe_profissionais_updated_at
before update on public.equipe_profissionais
for each row execute function public.set_updated_at();

drop trigger if exists trg_equipe_atletas_updated_at on public.equipe_atletas;
create trigger trg_equipe_atletas_updated_at
before update on public.equipe_atletas
for each row execute function public.set_updated_at();

drop trigger if exists trg_avaliacoes_updated_at on public.avaliacoes;
create trigger trg_avaliacoes_updated_at
before update on public.avaliacoes
for each row execute function public.set_updated_at();

alter table public.perfis enable row level security;
alter table public.equipes enable row level security;
alter table public.equipe_profissionais enable row level security;
alter table public.equipe_atletas enable row level security;
alter table public.avaliacoes enable row level security;

drop policy if exists perfis_select_proprio_ou_vinculado on public.perfis;
create policy perfis_select_proprio_ou_vinculado
on public.perfis
for select
to authenticated
using (
  id = auth.uid()
  or public.profissional_pode_ver_atleta(id::text)
);

drop policy if exists perfis_insert_proprio on public.perfis;
create policy perfis_insert_proprio
on public.perfis
for insert
to authenticated
with check (id = auth.uid());

drop policy if exists perfis_update_proprio on public.perfis;
create policy perfis_update_proprio
on public.perfis
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists equipes_select_membro on public.equipes;
create policy equipes_select_membro
on public.equipes
for select
to authenticated
using (
  owner_id = auth.uid()
  or public.is_profissional_ativo(id)
);

drop policy if exists equipes_insert_owner on public.equipes;
create policy equipes_insert_owner
on public.equipes
for insert
to authenticated
with check (owner_id = auth.uid());

drop policy if exists equipes_update_owner on public.equipes;
create policy equipes_update_owner
on public.equipes
for update
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists equipes_delete_owner on public.equipes;
create policy equipes_delete_owner
on public.equipes
for delete
to authenticated
using (owner_id = auth.uid());

drop policy if exists equipe_profissionais_select_membro on public.equipe_profissionais;
create policy equipe_profissionais_select_membro
on public.equipe_profissionais
for select
to authenticated
using (
  profissional_id = auth.uid()
  or public.is_equipe_owner(equipe_id)
  or public.is_profissional_ativo(equipe_id)
);

drop policy if exists equipe_profissionais_insert_owner on public.equipe_profissionais;
create policy equipe_profissionais_insert_owner
on public.equipe_profissionais
for insert
to authenticated
with check (public.is_equipe_owner(equipe_id));

drop policy if exists equipe_profissionais_update_owner on public.equipe_profissionais;
create policy equipe_profissionais_update_owner
on public.equipe_profissionais
for update
to authenticated
using (public.is_equipe_owner(equipe_id))
with check (public.is_equipe_owner(equipe_id));

drop policy if exists equipe_profissionais_delete_owner on public.equipe_profissionais;
create policy equipe_profissionais_delete_owner
on public.equipe_profissionais
for delete
to authenticated
using (public.is_equipe_owner(equipe_id));

drop policy if exists equipe_atletas_select_membro on public.equipe_atletas;
create policy equipe_atletas_select_membro
on public.equipe_atletas
for select
to authenticated
using (
  atleta_user_id = auth.uid()
  or public.is_equipe_owner(equipe_id)
  or public.is_profissional_ativo(equipe_id)
);

drop policy if exists equipe_atletas_insert_profissional on public.equipe_atletas;
create policy equipe_atletas_insert_profissional
on public.equipe_atletas
for insert
to authenticated
with check (
  adicionado_por = auth.uid()
  and (
    public.is_equipe_owner(equipe_id)
    or public.is_profissional_ativo(equipe_id)
  )
);

drop policy if exists equipe_atletas_update_membro on public.equipe_atletas;
create policy equipe_atletas_update_membro
on public.equipe_atletas
for update
to authenticated
using (
  atleta_user_id = auth.uid()
  or public.is_equipe_owner(equipe_id)
  or public.is_profissional_ativo(equipe_id)
)
with check (
  atleta_user_id = auth.uid()
  or public.is_equipe_owner(equipe_id)
  or public.is_profissional_ativo(equipe_id)
);

drop policy if exists equipe_atletas_delete_membro on public.equipe_atletas;
create policy equipe_atletas_delete_membro
on public.equipe_atletas
for delete
to authenticated
using (
  atleta_user_id = auth.uid()
  or public.is_equipe_owner(equipe_id)
  or public.is_profissional_ativo(equipe_id)
);

drop policy if exists avaliacoes_select_proprio_ou_profissional on public.avaliacoes;
create policy avaliacoes_select_proprio_ou_profissional
on public.avaliacoes
for select
to authenticated
using (
  user_id = auth.uid()
  or public.profissional_pode_ver_atleta(user_id::text)
);

drop policy if exists avaliacoes_insert_proprio on public.avaliacoes;
create policy avaliacoes_insert_proprio
on public.avaliacoes
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists avaliacoes_update_proprio on public.avaliacoes;
create policy avaliacoes_update_proprio
on public.avaliacoes
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists avaliacoes_delete_proprio on public.avaliacoes;
create policy avaliacoes_delete_proprio
on public.avaliacoes
for delete
to authenticated
using (user_id = auth.uid());

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on table public.perfis to authenticated;
grant select, insert, update, delete on table public.equipes to authenticated;
grant select, insert, update, delete on table public.equipe_profissionais to authenticated;
grant select, insert, update, delete on table public.equipe_atletas to authenticated;
grant select, insert, update, delete on table public.avaliacoes to authenticated;

grant all on table public.perfis to service_role;
grant all on table public.equipes to service_role;
grant all on table public.equipe_profissionais to service_role;
grant all on table public.equipe_atletas to service_role;
grant all on table public.avaliacoes to service_role;

grant execute on function public.gerar_codigo_atleta() to authenticated, service_role;
grant execute on function public.buscar_atleta_por_codigo(text) to authenticated, service_role;
grant execute on function public.is_equipe_owner(uuid) to authenticated, service_role;
grant execute on function public.is_profissional_ativo(uuid) to authenticated, service_role;
grant execute on function public.profissional_pode_ver_atleta(text) to authenticated, service_role;
grant execute on function public.handle_new_user() to service_role;
grant execute on function public.set_updated_at() to service_role;

commit;

notify pgrst, 'reload schema';
