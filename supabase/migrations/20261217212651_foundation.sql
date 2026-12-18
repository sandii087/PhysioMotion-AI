-- PhysioMotion AI initial local schema.
-- Prepared locally only. Do not apply to the hosted project until reviewed and approved.
-- No sample anatomy records are inserted by this migration.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 80),
  education_stage text check (education_stage is null or char_length(education_stage) <= 80),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'hi')),
  preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(preferences) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Roles are provisioned only through trusted administrative tooling/migrations.
-- Authenticated users can read their own role row but cannot assign or change roles.
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('student', 'content_admin', 'administrator')),
  created_at timestamptz not null default now(),
  unique (user_id, role),
  unique (id, user_id)
);

create table public.body_regions (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 100),
  description text,
  content_status text not null default 'draft'
    check (content_status in ('draft', 'pending_review', 'approved', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.bones (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  body_region_slug text references public.body_regions (slug) on delete set null,
  description text,
  content_status text not null default 'draft'
    check (content_status in ('draft', 'pending_review', 'approved', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.joints (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  body_region_slug text references public.body_regions (slug) on delete set null,
  description text,
  content_status text not null default 'draft'
    check (content_status in ('draft', 'pending_review', 'approved', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.muscles (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  body_region_slug text references public.body_regions (slug) on delete set null,
  function_description text,
  content_status text not null default 'draft'
    check (content_status in ('draft', 'pending_review', 'approved', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.movements (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  anatomical_name text not null check (char_length(anatomical_name) between 1 and 180),
  short_description text not null check (char_length(short_description) <= 500),
  academic_explanation text,
  category text not null check (char_length(category) between 1 and 80),
  body_region_slug text references public.body_regions (slug) on delete set null,
  joint_slug text references public.joints (slug) on delete set null,
  starting_position text,
  ending_position text,
  direction text,
  anatomical_plane text,
  axis_of_rotation text,
  functional_relevance text,
  educational_relevance text,
  common_errors text,
  precautions text,
  difficulty smallint check (difficulty is null or difficulty between 1 and 5),
  search_terms text[] not null default '{}',
  content_status text not null default 'draft'
    check (content_status in ('draft', 'imported', 'pending_review', 'reviewed', 'approved', 'published', 'rejected')),
  review_notes text,
  reviewed_at timestamptz,
  reviewer_id uuid references auth.users (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  published_at timestamptz,
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(anatomical_name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(short_description, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(category, '')), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.movement_synonyms (
  id uuid primary key default gen_random_uuid(),
  movement_id uuid not null references public.movements (id) on delete cascade,
  synonym text not null check (char_length(synonym) between 1 and 180),
  normalized_synonym text not null check (char_length(normalized_synonym) between 1 and 180),
  content_status text not null default 'draft'
    check (content_status in ('draft', 'pending_review', 'approved', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  unique (movement_id, normalized_synonym)
);

create table public.movement_bones (
  movement_id uuid not null references public.movements (id) on delete cascade,
  bone_slug text not null references public.bones (slug) on delete restrict,
  relationship_note text,
  content_status text not null default 'draft'
    check (content_status in ('draft', 'pending_review', 'approved', 'published', 'rejected')),
  primary key (movement_id, bone_slug)
);

create table public.movement_muscles (
  movement_id uuid not null references public.movements (id) on delete cascade,
  muscle_slug text not null references public.muscles (slug) on delete restrict,
  role text not null check (role in ('prime_mover', 'synergist', 'antagonist', 'stabilizer')),
  explanation text,
  content_status text not null default 'draft'
    check (content_status in ('draft', 'pending_review', 'approved', 'published', 'rejected')),
  primary key (movement_id, muscle_slug, role)
);

create table public.movement_sources (
  id uuid primary key default gen_random_uuid(),
  movement_id uuid not null references public.movements (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  canonical_url text not null,
  source_type text not null check (source_type in ('textbook', 'paper', 'dataset', 'university', 'api', 'other')),
  publisher text,
  authors text,
  license_name text,
  license_url text,
  attribution_text text,
  accessed_at date,
  license_status text not null default 'pending_review'
    check (license_status in ('pending_review', 'approved', 'restricted', 'rejected')),
  verification_notes text,
  created_at timestamptz not null default now(),
  unique (movement_id, canonical_url)
);

create table public.movement_rom_values (
  id uuid primary key default gen_random_uuid(),
  movement_id uuid not null references public.movements (id) on delete cascade,
  source_id uuid not null references public.movement_sources (id) on delete restrict,
  lower_value numeric(8, 3) check (lower_value is null or lower_value >= 0),
  upper_value numeric(8, 3) not null check (upper_value > 0),
  unit text not null check (char_length(unit) between 1 and 24),
  context text not null check (char_length(context) between 1 and 500),
  population_context text,
  content_status text not null default 'draft'
    check (content_status in ('draft', 'pending_review', 'approved', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  check (lower_value is null or lower_value <= upper_value)
);

create table public.movement_assets (
  id uuid primary key default gen_random_uuid(),
  movement_id uuid not null references public.movements (id) on delete cascade,
  asset_kind text not null check (asset_kind in ('model', 'animation', 'video', 'image')),
  storage_path text,
  external_url text,
  mime_type text,
  license_name text,
  license_url text,
  attribution_text text,
  license_status text not null default 'pending_review'
    check (license_status in ('pending_review', 'approved', 'restricted', 'rejected')),
  review_status text not null default 'draft'
    check (review_status in ('draft', 'pending_review', 'reviewed', 'approved', 'rejected')),
  review_notes text,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  animation_metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(animation_metadata) = 'object'),
  created_at timestamptz not null default now(),
  check (storage_path is not null or external_url is not null)
);

create table public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  movement_id uuid not null references public.movements (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, movement_id)
);

create table public.learning_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  movement_id uuid references public.movements (id) on delete set null,
  event_type text not null check (event_type in ('view', 'animation_play', 'comparison', 'quiz_complete', 'flashcard_review')),
  event_metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(event_metadata) = 'object'),
  created_at timestamptz not null default now()
);

create table public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  movement_id uuid references public.movements (id) on delete set null,
  question text not null check (char_length(question) between 1 and 2000),
  answer text not null check (char_length(answer) between 1 and 5000),
  source_kind text not null default 'user' check (source_kind in ('user', 'generated', 'movement')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.flashcard_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  flashcard_id uuid not null references public.flashcards (id) on delete cascade,
  reviewed_at timestamptz not null default now(),
  quality smallint not null check (quality between 0 and 5),
  next_review_at timestamptz,
  unique (user_id, flashcard_id, reviewed_at)
);

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  description text,
  topic text,
  difficulty smallint check (difficulty is null or difficulty between 1 and 5),
  content_status text not null default 'draft'
    check (content_status in ('draft', 'pending_review', 'approved', 'published', 'rejected')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  prompt text not null check (char_length(prompt) between 1 and 4000),
  question_type text not null check (question_type in ('multiple_choice', 'short_answer', 'identification')),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  source_id uuid references public.movement_sources (id) on delete set null,
  position integer not null check (position >= 0),
  content_status text not null default 'draft'
    check (content_status in ('draft', 'pending_review', 'approved', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  unique (quiz_id, position)
);

-- Correct answers are never exposed with the public question payload. Only
-- trusted server-side code and authorized content admins can read this table.
create table public.quiz_question_keys (
  question_id uuid primary key references public.quiz_questions (id) on delete cascade,
  answer_key jsonb not null check (jsonb_typeof(answer_key) = 'object'),
  explanation text,
  rubric jsonb not null default '{}'::jsonb check (jsonb_typeof(rubric) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  quiz_id uuid references public.quizzes (id) on delete set null,
  score numeric(6, 3) check (score is null or score between 0 and 100),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  answer_value jsonb not null default '{}'::jsonb check (jsonb_typeof(answer_value) in ('object', 'array', 'string', 'number', 'boolean')),
  is_correct boolean,
  answered_at timestamptz not null default now(),
  foreign key (attempt_id, user_id) references public.quiz_attempts (id, user_id) on delete cascade
);

create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 180),
  goal_date date,
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  movement_id uuid references public.movements (id) on delete set null,
  title text not null check (char_length(title) between 1 and 180),
  due_at timestamptz,
  completed_at timestamptz,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  foreign key (plan_id, user_id) references public.study_plans (id, user_id) on delete cascade
);

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text check (title is null or char_length(title) <= 180),
  provider text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'tool')),
  content text not null check (char_length(content) <= 20000),
  citations jsonb not null default '[]'::jsonb check (jsonb_typeof(citations) = 'array'),
  created_at timestamptz not null default now(),
  foreign key (conversation_id, user_id) references public.ai_conversations (id, user_id) on delete cascade
);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  movement_id uuid references public.movements (id) on delete set null,
  category text not null check (category in ('content', 'accessibility', 'bug', 'other')),
  message text not null check (char_length(message) between 1 and 3000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'closed')),
  created_at timestamptz not null default now()
);

-- Add indexes for common content, join, and per-user access paths. PostgreSQL
-- does not automatically index referencing-side foreign keys.
create index bones_region_idx on public.bones (body_region_slug);
create index joints_region_idx on public.joints (body_region_slug);
create index muscles_region_idx on public.muscles (body_region_slug);
create index movements_region_status_idx on public.movements (body_region_slug, content_status);
create index movements_joint_status_idx on public.movements (joint_slug, content_status);
create index movements_search_vector_idx on public.movements using gin (search_vector);
create index movement_synonyms_normalized_idx on public.movement_synonyms (normalized_synonym);
create index movement_bones_bone_idx on public.movement_bones (bone_slug);
create index movement_muscles_muscle_idx on public.movement_muscles (muscle_slug);
create index movement_sources_movement_idx on public.movement_sources (movement_id);
create index movement_rom_movement_idx on public.movement_rom_values (movement_id);
create index movement_rom_source_idx on public.movement_rom_values (source_id);
create index movement_assets_movement_review_idx on public.movement_assets (movement_id, review_status, license_status);
create index user_roles_user_role_idx on public.user_roles (user_id, role);
create index bookmarks_user_created_idx on public.bookmarks (user_id, created_at desc);
create index learning_events_user_created_idx on public.learning_events (user_id, created_at desc);
create index learning_events_movement_idx on public.learning_events (movement_id);
create index flashcards_user_created_idx on public.flashcards (user_id, created_at desc);
create index flashcard_reviews_user_next_idx on public.flashcard_reviews (user_id, next_review_at);
create index quiz_questions_quiz_position_idx on public.quiz_questions (quiz_id, position);
create index quiz_attempts_user_created_idx on public.quiz_attempts (user_id, created_at desc);
create index quiz_attempts_quiz_idx on public.quiz_attempts (quiz_id);
create index quiz_answers_user_attempt_idx on public.quiz_answers (user_id, attempt_id);
create index study_plans_user_status_idx on public.study_plans (user_id, status);
create index study_tasks_user_due_idx on public.study_tasks (user_id, due_at);
create index study_tasks_plan_position_idx on public.study_tasks (plan_id, position);
create index ai_conversations_user_updated_idx on public.ai_conversations (user_id, updated_at desc);
create index ai_messages_user_conversation_created_idx on public.ai_messages (user_id, conversation_id, created_at);
create index feedback_user_created_idx on public.feedback (user_id, created_at desc);

-- Lock down client grants explicitly. RLS policies below provide row-level rules.
revoke all on table
  public.profiles,
  public.user_roles,
  public.body_regions,
  public.bones,
  public.joints,
  public.muscles,
  public.movements,
  public.movement_synonyms,
  public.movement_bones,
  public.movement_muscles,
  public.movement_sources,
  public.movement_rom_values,
  public.movement_assets,
  public.bookmarks,
  public.learning_events,
  public.flashcards,
  public.flashcard_reviews,
  public.quizzes,
  public.quiz_questions,
  public.quiz_question_keys,
  public.quiz_attempts,
  public.quiz_answers,
  public.study_plans,
  public.study_tasks,
  public.ai_conversations,
  public.ai_messages,
  public.feedback
from PUBLIC, anon, authenticated;
grant usage on schema public to anon, authenticated;

grant select on
  public.body_regions,
  public.bones,
  public.joints,
  public.muscles,
  public.movements,
  public.movement_synonyms,
  public.movement_bones,
  public.movement_muscles,
  public.movement_sources,
  public.movement_rom_values,
  public.movement_assets,
  public.quizzes,
  public.quiz_questions
to anon, authenticated;

grant insert, update, delete on public.body_regions, public.bones, public.joints, public.muscles, public.movements, public.movement_synonyms, public.movement_bones, public.movement_muscles, public.movement_sources, public.movement_rom_values, public.movement_assets, public.quizzes, public.quiz_questions to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.user_roles to authenticated;
grant select, insert, delete on public.bookmarks to authenticated;
grant select, insert on public.learning_events to authenticated;
grant select, insert, update, delete on public.flashcards to authenticated;
grant select, insert on public.flashcard_reviews to authenticated;
grant select on public.quiz_attempts to authenticated;
grant insert (user_id, quiz_id) on public.quiz_attempts to authenticated;
grant update (completed_at) on public.quiz_attempts to authenticated;
grant update (score) on public.quiz_attempts to service_role;
grant select on public.quiz_attempts to service_role;
grant select on public.quiz_answers to authenticated;
grant insert (attempt_id, user_id, question_id, answer_value) on public.quiz_answers to authenticated;
grant update (is_correct) on public.quiz_answers to service_role;
grant select on public.quiz_answers, public.quiz_question_keys to service_role;
grant insert on public.ai_messages to service_role;
grant select, insert, update, delete on public.quiz_question_keys to authenticated;
grant select, insert, update, delete on public.quiz_question_keys to service_role;
grant select, insert, update, delete on public.study_plans to authenticated;
grant select, insert, update, delete on public.study_tasks to authenticated;
grant select, insert, update, delete on public.ai_conversations to authenticated;
grant select, insert on public.ai_messages to authenticated;
grant select, insert on public.feedback to authenticated;

-- Enable RLS on every application table in the exposed public schema.
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.body_regions enable row level security;
alter table public.bones enable row level security;
alter table public.joints enable row level security;
alter table public.muscles enable row level security;
alter table public.movements enable row level security;
alter table public.movement_synonyms enable row level security;
alter table public.movement_bones enable row level security;
alter table public.movement_muscles enable row level security;
alter table public.movement_sources enable row level security;
alter table public.movement_rom_values enable row level security;
alter table public.movement_assets enable row level security;
alter table public.bookmarks enable row level security;
alter table public.learning_events enable row level security;
alter table public.flashcards enable row level security;
alter table public.flashcard_reviews enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_question_keys enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.study_plans enable row level security;
alter table public.study_tasks enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.feedback enable row level security;

-- User role rows are provisioned outside the client. A user can only read their
-- own assignment; this table intentionally has no client INSERT/UPDATE/DELETE grant.
create policy "users read their own role assignments"
on public.user_roles for select to authenticated
using ((select auth.uid()) = user_id);

create policy "users read their own profile"
on public.profiles for select to authenticated
using ((select auth.uid()) = id);
create policy "users create their own profile"
on public.profiles for insert to authenticated
with check ((select auth.uid()) = id);
create policy "users update their own profile"
on public.profiles for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

-- Public reads are restricted to published records. No client role can edit
-- anatomical content; administrators are assigned through trusted tooling.
create policy "public read published body regions"
on public.body_regions for select to anon, authenticated
using (content_status = 'published');
create policy "content admins manage body regions"
on public.body_regions for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));

create policy "public read published bones"
on public.bones for select to anon, authenticated
using (content_status = 'published');
create policy "content admins manage bones"
on public.bones for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));

create policy "public read published joints"
on public.joints for select to anon, authenticated
using (content_status = 'published');
create policy "content admins manage joints"
on public.joints for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));

create policy "public read published muscles"
on public.muscles for select to anon, authenticated
using (content_status = 'published');
create policy "content admins manage muscles"
on public.muscles for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));

create policy "public read published movements"
on public.movements for select to anon, authenticated
using (content_status = 'published');
create policy "content admins manage movements"
on public.movements for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));

create policy "public read approved movement synonyms"
on public.movement_synonyms for select to anon, authenticated
using (content_status = 'published' and exists (
  select 1 from public.movements m where m.id = movement_id and m.content_status = 'published'
));
create policy "content admins manage movement synonyms"
on public.movement_synonyms for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));

create policy "public read approved movement bone links"
on public.movement_bones for select to anon, authenticated
using (content_status = 'published' and exists (
  select 1 from public.movements m where m.id = movement_id and m.content_status = 'published'
));
create policy "content admins manage movement bone links"
on public.movement_bones for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));

create policy "public read approved movement muscle links"
on public.movement_muscles for select to anon, authenticated
using (content_status = 'published' and exists (
  select 1 from public.movements m where m.id = movement_id and m.content_status = 'published'
));
create policy "content admins manage movement muscle links"
on public.movement_muscles for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));

create policy "public read approved movement sources"
on public.movement_sources for select to anon, authenticated
using (license_status = 'approved' and exists (
  select 1 from public.movements m where m.id = movement_id and m.content_status = 'published'
));
create policy "content admins manage movement sources"
on public.movement_sources for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));

create policy "public read sourced published ROM values"
on public.movement_rom_values for select to anon, authenticated
using (content_status = 'published' and exists (
  select 1 from public.movements m where m.id = movement_id and m.content_status = 'published'
) and exists (
  select 1 from public.movement_sources s where s.id = source_id and s.license_status = 'approved'
));
create policy "content admins manage ROM values"
on public.movement_rom_values for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));

create policy "public read reviewed licensed movement assets"
on public.movement_assets for select to anon, authenticated
using (review_status = 'approved' and license_status = 'approved' and exists (
  select 1 from public.movements m where m.id = movement_id and m.content_status = 'published'
));
create policy "content admins manage movement assets"
on public.movement_assets for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));

create policy "users manage their own bookmarks"
on public.bookmarks for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "users read their own learning events"
on public.learning_events for select to authenticated
using ((select auth.uid()) = user_id);
create policy "users add their own learning events"
on public.learning_events for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "users manage their own flashcards"
on public.flashcards for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy "users read their own flashcard reviews"
on public.flashcard_reviews for select to authenticated
using ((select auth.uid()) = user_id);
create policy "users add their own flashcard reviews"
on public.flashcard_reviews for insert to authenticated
with check ((select auth.uid()) = user_id and exists (
  select 1 from public.flashcards f where f.id = flashcard_id and f.user_id = (select auth.uid())
));

create policy "public read published quizzes"
on public.quizzes for select to anon, authenticated
using (content_status = 'published');
create policy "content admins manage quizzes"
on public.quizzes for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));
create policy "public read questions in published quizzes"
on public.quiz_questions for select to anon, authenticated
using (content_status = 'published' and exists (
  select 1 from public.quizzes q where q.id = quiz_id and q.content_status = 'published'
));
create policy "content admins manage quiz questions"
on public.quiz_questions for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));
create policy "content admins manage private quiz answer keys"
on public.quiz_question_keys for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('content_admin', 'administrator')));

create policy "users manage their own quiz attempts"
on public.quiz_attempts for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy "users read their own quiz answers"
on public.quiz_answers for select to authenticated
using ((select auth.uid()) = user_id);
create policy "users add answers to their own attempts"
on public.quiz_answers for insert to authenticated
with check ((select auth.uid()) = user_id and exists (
  select 1
  from public.quiz_attempts a
  join public.quiz_questions q on q.quiz_id = a.quiz_id
  where a.id = attempt_id
    and a.user_id = (select auth.uid())
    and q.id = question_id
    and q.content_status = 'published'
));

create policy "users manage their own study plans"
on public.study_plans for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy "users manage tasks in their own study plans"
on public.study_tasks for all to authenticated
using ((select auth.uid()) = user_id and exists (
  select 1 from public.study_plans p where p.id = plan_id and p.user_id = (select auth.uid())
))
with check ((select auth.uid()) = user_id and exists (
  select 1 from public.study_plans p where p.id = plan_id and p.user_id = (select auth.uid())
));

create policy "users manage their own AI conversations"
on public.ai_conversations for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy "users read their own AI messages"
on public.ai_messages for select to authenticated
using ((select auth.uid()) = user_id);
create policy "users add messages to their own conversations"
on public.ai_messages for insert to authenticated
with check ((select auth.uid()) = user_id and role = 'user' and exists (
  select 1 from public.ai_conversations c where c.id = conversation_id and c.user_id = (select auth.uid())
));

create policy "users read their own feedback"
on public.feedback for select to authenticated
using ((select auth.uid()) = user_id);
create policy "users submit their own feedback"
on public.feedback for insert to authenticated
with check ((select auth.uid()) = user_id);
create policy "admins review feedback"
on public.feedback for update to authenticated
using (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role = 'administrator'))
with check (exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role = 'administrator'));
