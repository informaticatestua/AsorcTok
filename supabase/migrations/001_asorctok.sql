-- AsorcTok · progreso de cada estudiante.
--
-- Proyecto de Supabase propio («AsorcTok»), separado de las demás webs.
-- Cuatro tablas. El contenido (vídeos y preguntas) NO está en la base de datos: vive en
-- el repositorio. Aquí solo se guarda lo que hace cada usuario.
--
-- Seguridad: RLS activado en todas; cada usuario ve y escribe únicamente sus filas.

create table if not exists public.asorctok_lessons (
  user_id       uuid        not null references auth.users (id) on delete cascade,
  lesson_id     text        not null,
  views         integer     not null default 0 check (views >= 0),
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  done          boolean     not null default false,
  saved_at      timestamptz,
  updated_at    timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
comment on table public.asorctok_lessons is 'Historial de vídeos vistos y vídeos guardados (saved_at no nulo).';

create table if not exists public.asorctok_questions (
  user_id      uuid        not null references auth.users (id) on delete cascade,
  question_id  text        not null,
  box          smallint    not null default 0 check (box between 0 and 4),
  due_at       timestamptz not null,
  attempts     integer     not null default 0 check (attempts >= 0),
  correct      integer     not null default 0 check (correct >= 0),
  last_correct boolean     not null,
  answered_at  timestamptz not null default now(),
  primary key (user_id, question_id)
);
comment on table public.asorctok_questions is 'Estado de repaso espaciado (caja de Leitner) de cada pregunta respondida.';

create table if not exists public.asorctok_attempts (
  id         uuid        primary key,
  user_id    uuid        not null references auth.users (id) on delete cascade,
  unit_id    text        not null,
  correct    integer     not null check (correct >= 0),
  wrong      integer     not null check (wrong >= 0),
  blank      integer     not null check (blank >= 0),
  total      integer     not null check (total > 0),
  score      numeric(4,2) not null check (score between 0 and 10),
  created_at timestamptz not null default now()
);
comment on table public.asorctok_attempts is 'Tests de tema y simulacros terminados. unit_id = «mock» en los simulacros.';
create index if not exists asorctok_attempts_user_idx on public.asorctok_attempts (user_id, created_at desc);

create table if not exists public.asorctok_days (
  user_id uuid    not null references auth.users (id) on delete cascade,
  day     date    not null,
  lessons integer not null default 0 check (lessons >= 0),
  answers integer not null default 0 check (answers >= 0),
  primary key (user_id, day)
);
comment on table public.asorctok_days is 'Actividad por día, para la racha y la meta diaria.';

alter table public.asorctok_lessons   enable row level security;
alter table public.asorctok_questions enable row level security;
alter table public.asorctok_attempts  enable row level security;
alter table public.asorctok_days      enable row level security;

-- `(select auth.uid())` en vez de `auth.uid()`: Postgres lo evalúa una vez por consulta y no una por fila.
do $$
declare t text;
begin
  foreach t in array array['asorctok_lessons', 'asorctok_questions', 'asorctok_attempts', 'asorctok_days'] loop
    execute format('drop policy if exists %I on public.%I', t || '_own', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t || '_own', t
    );
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
