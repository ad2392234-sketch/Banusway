-- DoubtDesk schema: multi-tenant (every row carries institute_id).
-- The Next.js server talks to the database with the service-role key and always
-- filters by the institute of the verified session. RLS is enabled on every table
-- as defence in depth: the public anon key can read nothing except what a signed-in
-- staff member of the same institute is allowed to see.

create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------------
-- Plans and institutes
-- ---------------------------------------------------------------------------
create table public.plans (
  id text primary key,
  name text not null,
  monthly_doubt_limit integer not null,
  monthly_test_limit integer not null,
  price_inr_per_month integer not null default 0
);

insert into public.plans (id, name, monthly_doubt_limit, monthly_test_limit, price_inr_per_month) values
  ('trial',   'Free trial', 300,   10,  0),
  ('starter', 'Starter',    3000,  50,  2999),
  ('growth',  'Growth',     12000, 200, 7999),
  ('scale',   'Scale',      40000, 1000, 19999);

create table public.institutes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  city text,
  plan_id text not null default 'trial' references public.plans(id),
  -- Free-text description of how the institute's teachers explain things.
  -- Injected into every answer prompt so replies sound like "our" teachers.
  answer_style text not null default '',
  created_at timestamptz not null default now()
);

create table public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  institute_id uuid not null references public.institutes(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('owner', 'teacher')),
  subject text,
  created_at timestamptz not null default now()
);
create index staff_institute_idx on public.staff(institute_id);

-- ---------------------------------------------------------------------------
-- Batches and students
-- ---------------------------------------------------------------------------
create table public.batches (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  name text not null,
  course text not null default 'JEE' check (course in ('JEE', 'NEET', 'Other')),
  class_level text,
  -- Students sign in with this code. Globally unique so the code alone identifies
  -- the institute and batch.
  access_code text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (institute_id, name)
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete cascade,
  name text not null,
  roll_no text not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (batch_id, roll_no)
);
create index students_institute_idx on public.students(institute_id);

-- ---------------------------------------------------------------------------
-- Study material: subject > chapter > material (PDF) > chunks
-- ---------------------------------------------------------------------------
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (institute_id, name)
);

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  name text not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (subject_id, name)
);
create index chapters_institute_idx on public.chapters(institute_id);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  kind text not null check (kind in ('notes', 'question_bank')),
  title text not null,
  storage_path text not null,
  page_count integer,
  chunk_count integer not null default 0,
  status text not null default 'uploading' check (status in ('uploading', 'processing', 'ready', 'failed')),
  error text,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index materials_institute_idx on public.materials(institute_id, chapter_id);

-- voyage-3.5 embeddings are 1024-dimensional. Embeddings are optional: without a
-- VOYAGE_API_KEY the app falls back to full-text search only.
create table public.chunks (
  id bigint generated always as identity primary key,
  institute_id uuid not null references public.institutes(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  kind text not null check (kind in ('notes', 'question_bank')),
  page_number integer not null,
  content text not null,
  embedding extensions.vector(1024),
  fts tsvector generated always as (to_tsvector('english', content)) stored
);
create index chunks_institute_idx on public.chunks(institute_id, chapter_id);
create index chunks_fts_idx on public.chunks using gin(fts);
create index chunks_embedding_idx on public.chunks using hnsw (embedding extensions.vector_cosine_ops);

-- ---------------------------------------------------------------------------
-- Doubts and teacher answers
-- ---------------------------------------------------------------------------
create table public.doubts (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  question_text text not null default '',
  image_path text,
  -- What the model understood the question to be (from the text and/or photo), in English.
  interpreted_question text,
  language text check (language in ('english', 'hindi', 'hinglish')),
  chapter_id uuid references public.chapters(id) on delete set null,
  status text not null default 'answered' check (status in ('answered', 'flagged', 'teacher_answered')),
  flag_reason text,
  ai_answer text,
  citations jsonb not null default '[]'::jsonb,
  teacher_answer text,
  answered_by uuid references auth.users(id) on delete set null,
  answered_at timestamptz,
  model text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  created_at timestamptz not null default now()
);
create index doubts_institute_created_idx on public.doubts(institute_id, created_at desc);
create index doubts_status_idx on public.doubts(institute_id, status);
create index doubts_student_idx on public.doubts(student_id, created_at desc);

-- Teacher answers are saved here and retrieved for similar future doubts.
create table public.teacher_answers (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  chapter_id uuid references public.chapters(id) on delete set null,
  doubt_id uuid references public.doubts(id) on delete set null,
  question text not null,
  answer text not null,
  teacher_id uuid references auth.users(id) on delete set null,
  teacher_name text,
  embedding extensions.vector(1024),
  fts tsvector generated always as (to_tsvector('english', question || ' ' || answer)) stored,
  created_at timestamptz not null default now()
);
create index teacher_answers_institute_idx on public.teacher_answers(institute_id);
create index teacher_answers_fts_idx on public.teacher_answers using gin(fts);

-- ---------------------------------------------------------------------------
-- Practice tests and usage
-- ---------------------------------------------------------------------------
create table public.practice_tests (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  title text not null,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard', 'mixed')),
  questions jsonb not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index practice_tests_institute_idx on public.practice_tests(institute_id, created_at desc);

create table public.usage_events (
  id bigint generated always as identity primary key,
  institute_id uuid not null references public.institutes(id) on delete cascade,
  kind text not null check (kind in ('doubt', 'practice_test', 'ingest')),
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  created_at timestamptz not null default now()
);
create index usage_events_institute_idx on public.usage_events(institute_id, kind, created_at);

-- ---------------------------------------------------------------------------
-- Search functions (hybrid: full-text + optional vector, merged with RRF)
-- ---------------------------------------------------------------------------

-- Turn free text into an OR tsquery so partial matches still rank.
create or replace function public.or_tsquery(q text)
returns tsquery
language sql immutable
as $$
  select case
    when coalesce(trim(q), '') = '' then null
    else (
      select to_tsquery('english', string_agg(quote_literal(w) || ':*', ' | '))
      from (
        select distinct w
        from regexp_split_to_table(lower(regexp_replace(q, '[^a-zA-Z0-9]+', ' ', 'g')), '\s+') as w
        where length(w) > 2
      ) words
    )
  end
$$;

create or replace function public.match_chunks(
  p_institute_id uuid,
  p_query text,
  p_embedding extensions.vector(1024) default null,
  p_kinds text[] default array['notes', 'question_bank'],
  p_chapter_id uuid default null,
  p_limit integer default 8
)
returns table (
  id bigint,
  material_id uuid,
  chapter_id uuid,
  kind text,
  page_number integer,
  content text,
  score double precision
)
language sql stable
set search_path = public, extensions
as $$
  with q as (select public.or_tsquery(p_query) as tsq),
  fts as (
    select c.id, row_number() over (order by ts_rank_cd(c.fts, q.tsq) desc) as rnk
    from public.chunks c, q
    where c.institute_id = p_institute_id
      and c.kind = any(p_kinds)
      and (p_chapter_id is null or c.chapter_id = p_chapter_id)
      and q.tsq is not null
      and c.fts @@ q.tsq
    order by ts_rank_cd(c.fts, q.tsq) desc
    limit 40
  ),
  vec as (
    select c.id, row_number() over (order by c.embedding <=> p_embedding) as rnk
    from public.chunks c
    where p_embedding is not null
      and c.institute_id = p_institute_id
      and c.kind = any(p_kinds)
      and (p_chapter_id is null or c.chapter_id = p_chapter_id)
      and c.embedding is not null
    order by c.embedding <=> p_embedding
    limit 40
  ),
  merged as (
    select coalesce(fts.id, vec.id) as id,
           coalesce(1.0 / (60 + fts.rnk), 0) + coalesce(1.0 / (60 + vec.rnk), 0) as score
    from fts full outer join vec on fts.id = vec.id
  )
  select c.id, c.material_id, c.chapter_id, c.kind, c.page_number, c.content, m.score
  from merged m
  join public.chunks c on c.id = m.id
  order by m.score desc
  limit p_limit
$$;

create or replace function public.match_teacher_answers(
  p_institute_id uuid,
  p_query text,
  p_embedding extensions.vector(1024) default null,
  p_limit integer default 3
)
returns table (
  id uuid,
  chapter_id uuid,
  question text,
  answer text,
  teacher_name text,
  score double precision
)
language sql stable
set search_path = public, extensions
as $$
  with q as (select public.or_tsquery(p_query) as tsq),
  fts as (
    select t.id, row_number() over (order by ts_rank_cd(t.fts, q.tsq) desc) as rnk
    from public.teacher_answers t, q
    where t.institute_id = p_institute_id and q.tsq is not null and t.fts @@ q.tsq
    order by ts_rank_cd(t.fts, q.tsq) desc
    limit 20
  ),
  vec as (
    select t.id, row_number() over (order by t.embedding <=> p_embedding) as rnk
    from public.teacher_answers t
    where p_embedding is not null and t.institute_id = p_institute_id and t.embedding is not null
      -- only reuse genuinely similar answers
      and (t.embedding <=> p_embedding) < 0.45
    order by t.embedding <=> p_embedding
    limit 20
  ),
  merged as (
    select coalesce(fts.id, vec.id) as id,
           coalesce(1.0 / (60 + fts.rnk), 0) + coalesce(1.0 / (60 + vec.rnk), 0) as score
    from fts full outer join vec on fts.id = vec.id
  )
  select t.id, t.chapter_id, t.question, t.answer, t.teacher_name, m.score
  from merged m join public.teacher_answers t on t.id = m.id
  order by m.score desc
  limit p_limit
$$;

-- "Most asked topics this week": doubt counts per chapter since a timestamp.
create or replace function public.topic_counts(p_institute_id uuid, p_since timestamptz)
returns table (chapter_id uuid, chapter_name text, subject_name text, total bigint, flagged bigint)
language sql stable
as $$
  select d.chapter_id,
         coalesce(ch.name, 'Unclassified') as chapter_name,
         coalesce(s.name, '') as subject_name,
         count(*) as total,
         count(*) filter (where d.status = 'flagged') as flagged
  from public.doubts d
  left join public.chapters ch on ch.id = d.chapter_id
  left join public.subjects s on s.id = ch.subject_id
  where d.institute_id = p_institute_id and d.created_at >= p_since
  group by d.chapter_id, ch.name, s.name
  order by total desc
$$;

-- ---------------------------------------------------------------------------
-- Row level security (defence in depth; the server uses the service role)
-- ---------------------------------------------------------------------------
create or replace function public.current_institute_id()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select institute_id from public.staff where user_id = auth.uid()
$$;

alter table public.plans enable row level security;
alter table public.institutes enable row level security;
alter table public.staff enable row level security;
alter table public.batches enable row level security;
alter table public.students enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.materials enable row level security;
alter table public.chunks enable row level security;
alter table public.doubts enable row level security;
alter table public.teacher_answers enable row level security;
alter table public.practice_tests enable row level security;
alter table public.usage_events enable row level security;

create policy "plans are public" on public.plans for select using (true);
create policy "staff read own institute" on public.institutes for select using (id = public.current_institute_id());
create policy "staff read colleagues" on public.staff for select using (institute_id = public.current_institute_id());
create policy "staff read batches" on public.batches for select using (institute_id = public.current_institute_id());
create policy "staff read students" on public.students for select using (institute_id = public.current_institute_id());
create policy "staff read subjects" on public.subjects for select using (institute_id = public.current_institute_id());
create policy "staff read chapters" on public.chapters for select using (institute_id = public.current_institute_id());
create policy "staff read materials" on public.materials for select using (institute_id = public.current_institute_id());
create policy "staff read chunks" on public.chunks for select using (institute_id = public.current_institute_id());
create policy "staff read doubts" on public.doubts for select using (institute_id = public.current_institute_id());
create policy "staff read teacher answers" on public.teacher_answers for select using (institute_id = public.current_institute_id());
create policy "staff read tests" on public.practice_tests for select using (institute_id = public.current_institute_id());
create policy "staff read usage" on public.usage_events for select using (institute_id = public.current_institute_id());

-- Search functions are only for the server.
revoke execute on function public.match_chunks from anon, authenticated, public;
revoke execute on function public.match_teacher_answers from anon, authenticated, public;
revoke execute on function public.topic_counts from anon, authenticated, public;

-- ---------------------------------------------------------------------------
-- Storage buckets (private). Object paths always start with the institute id.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('materials', 'materials', false, 52428800, array['application/pdf']),
  ('doubt-images', 'doubt-images', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
