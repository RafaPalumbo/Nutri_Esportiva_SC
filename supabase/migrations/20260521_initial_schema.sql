begin;

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  email text not null unique,
  perfil text not null default 'atleta',
  criado_em timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_perfil_check
    check (perfil in ('atleta', 'nutricionista', 'profissional'))
);

create table if not exists public.equipes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  esporte text,
  criado_em timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.atletas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  data_nascimento date null,
  esporte text null,
  equipe_id uuid null references public.equipes(id) on delete set null,
  user_id uuid null unique references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  atleta_id uuid not null references public.atletas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  data timestamptz not null default now(),
  dados jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.consentimentos_lgpd (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  versao_politica text not null default 'v1.0',
  origem text not null default 'app',
  consentido_em timestamptz not null default now(),
  criado_em timestamptz not null default now()
);

alter table public.profiles disable row level security;
alter table public.equipes disable row level security;
alter table public.atletas disable row level security;
alter table public.avaliacoes disable row level security;
alter table public.consentimentos_lgpd disable row level security;

commit;

notify pgrst, 'reload schema';