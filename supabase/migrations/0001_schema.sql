-- Learnora schema. Idempotent: safe to re-run in the Supabase SQL editor.
-- Completion rules (enforced by triggers, not by the client):
--   * a topic is complete when every REQUIRED checklist item is done
--   * a project is complete when every REQUIRED acceptance criterion is verified
--   * custom (user-added) tasks are never required, so they cannot change a
--     curriculum topic's completion.


-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('light','dark','system')),
  daily_target_minutes int not null default 60 check (daily_target_minutes between 5 and 1440),
  weekly_target_minutes int not null default 300 check (weekly_target_minutes between 5 and 10080),
  preferred_session_minutes int not null default 45 check (preferred_session_minutes between 5 and 480),
  sidebar_collapsed boolean not null default false,
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------- curriculum (global, read-only)
create table if not exists public.curriculum_topics (
  id text primary key,
  kind text not null check (kind in ('theory','bridge')),
  sort_order int not null,
  title text not null,
  description text not null,          -- ORIGINAL "Concepts to learn" text, verbatim
  tools text not null,                -- ORIGINAL "Tools / technologies", verbatim
  path text,                          -- ORIGINAL "Path" column (bridges)
  category text not null,             -- workspace grouping (supplementary)
  est_hours numeric(5,1),             -- supplementary estimate
  difficulty text,                    -- supplementary
  supplementary jsonb not null default '{}'::jsonb,
  suggested_related text[] not null default '{}'  -- suggestion only, never a dependency
);

create table if not exists public.curriculum_concepts (
  id text primary key,
  topic_id text not null references public.curriculum_topics(id) on delete cascade,
  sort_order int not null,
  text text not null                  -- ORIGINAL sentence, verbatim
);
create index if not exists curriculum_concepts_topic_idx on public.curriculum_concepts(topic_id, sort_order);

create table if not exists public.learning_checklist_items (
  id text primary key default gen_random_uuid()::text,
  topic_id text not null references public.curriculum_topics(id) on delete cascade,
  concept_id text references public.curriculum_concepts(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,  -- null = seeded
  sort_order int not null default 0,
  title text not null,
  detail text,
  is_required boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists lci_topic_idx on public.learning_checklist_items(topic_id, sort_order);
create index if not exists lci_user_idx on public.learning_checklist_items(user_id) where user_id is not null;

create table if not exists public.projects (
  id text primary key,
  sort_order int not null,
  title text not null,
  build text not null,                -- ORIGINAL "Sample build", verbatim
  evidence text not null,             -- ORIGINAL "Acceptance evidence", verbatim
  stack text[] not null default '{}',
  suggested_related text[] not null default '{}',
  depends_on text references public.projects(id),  -- stated in source ("Extend P01" ...)
  dependency_note text
);

create table if not exists public.project_checklist_items (
  id text primary key default gen_random_uuid()::text,
  project_id text not null references public.projects(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  sort_order int not null default 0,
  title text not null
);
create index if not exists pci_project_idx on public.project_checklist_items(project_id, sort_order);

create table if not exists public.project_acceptance_criteria (
  id text primary key,
  project_id text not null references public.projects(id) on delete cascade,
  sort_order int not null,
  text text not null,                 -- ORIGINAL sentence, verbatim
  required boolean not null default true
);
create index if not exists pac_project_idx on public.project_acceptance_criteria(project_id, sort_order);

-- ---------------------------------------------------------- per-user progress
create table if not exists public.topic_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id text not null references public.curriculum_topics(id) on delete cascade,
  started boolean not null default false,
  needs_revision boolean not null default false,
  bridge_flag text not null default 'unassessed' check (bridge_flag in ('unassessed','recommended','not_required')),
  self_rating smallint check (self_rating between 0 and 5),
  last_accessed_at timestamptz,
  completed_at timestamptz,           -- maintained by trigger
  updated_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);

create table if not exists public.checklist_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null references public.learning_checklist_items(id) on delete cascade,
  done boolean not null default false,
  completed_at timestamptz,
  note text,
  difficulty text check (difficulty in ('easy','medium','hard')),
  position int,
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table if not exists public.project_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  started boolean not null default false,
  repo_url text check (repo_url is null or repo_url ~* '^https?://'),
  last_accessed_at timestamptz,
  completed_at timestamptz,           -- maintained by trigger
  updated_at timestamptz not null default now(),
  primary key (user_id, project_id)
);

create table if not exists public.project_item_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null references public.project_checklist_items(id) on delete cascade,
  done boolean not null default false,
  completed_at timestamptz,
  primary key (user_id, item_id)
);

create table if not exists public.project_criteria_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  criterion_id text not null references public.project_acceptance_criteria(id) on delete cascade,
  verified boolean not null default false,
  verified_at timestamptz,
  comment text,
  primary key (user_id, criterion_id)
);

create table if not exists public.project_evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  criterion_id text references public.project_acceptance_criteria(id) on delete set null,
  type text not null check (type in ('commit','pull_request','test_report','screenshot','api_docs','diagram','other')),
  title text not null,
  url text,
  storage_path text,
  created_at timestamptz not null default now(),
  check (url is not null or storage_path is not null)
);
create index if not exists pe_project_idx on public.project_evidence(user_id, project_id);

-- ------------------------------------------------------------------ notes
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.notes(id) on delete cascade,
  kind text not null default 'note' check (kind in ('note','topic','project')),
  title text not null default 'Untitled',
  content text not null default '',
  is_folder boolean not null default false,
  pinned boolean not null default false,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notes_user_idx on public.notes(user_id, archived, updated_at desc);
create index if not exists notes_parent_idx on public.notes(parent_id);
create index if not exists notes_fts_idx on public.notes using gin (to_tsvector('english', title || ' ' || content));

create table if not exists public.note_tags (
  user_id uuid not null references auth.users(id) on delete cascade,
  note_id uuid not null references public.notes(id) on delete cascade,
  tag text not null check (length(tag) between 1 and 40),
  primary key (note_id, tag)
);
create index if not exists note_tags_user_idx on public.note_tags(user_id, tag);

create table if not exists public.note_relations (
  user_id uuid not null references auth.users(id) on delete cascade,
  note_id uuid not null references public.notes(id) on delete cascade,
  target_type text not null check (target_type in ('topic','project')),
  target_id text not null,
  primary key (note_id, target_type, target_id)
);
create index if not exists note_rel_target_idx on public.note_relations(user_id, target_type, target_id);

-- -------------------------------------------------------------- resources
create table if not exists public.learning_resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,   -- null = seeded reference
  title text not null,
  kind text not null check (kind in ('pdf','docx','image','markdown','text','youtube','github','link')),
  url text,
  storage_path text,
  file_name text,
  mime_type text,
  size_bytes bigint,
  category text,
  description text,
  tags text[] not null default '{}',
  topic_ids text[] not null default '{}',
  project_ids text[] not null default '{}',
  item_ids text[] not null default '{}',
  is_reference boolean not null default false,
  source_label text,                  -- ORIGINAL reference row label (e.g. "API reference")
  created_at timestamptz not null default now(),
  check (url is not null or storage_path is not null)
);
create index if not exists lr_user_idx on public.learning_resources(user_id, created_at desc);
create unique index if not exists lr_reference_url_uidx on public.learning_resources(url) where is_reference;

-- -------------------------------------------------------- activity & planning
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null default 'general' check (target_type in ('general','topic','project')),
  target_id text,
  status text not null default 'running' check (status in ('running','paused','finished')),
  started_at timestamptz not null default now(),
  last_resumed_at timestamptz,        -- set while running; paused time is never counted
  ended_at timestamptz,
  accumulated_seconds int not null default 0 check (accumulated_seconds >= 0),
  summary text,
  created_at timestamptz not null default now()
);
create index if not exists ss_user_started_idx on public.study_sessions(user_id, started_at desc);
create unique index if not exists ss_one_active_uidx on public.study_sessions(user_id) where status <> 'finished';

create table if not exists public.learning_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('topic','project')),
  target_id text not null,
  target_date date,
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('topic','project','note','resource')),
  target_id text not null,
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);

create table if not exists public.focus_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  focus_date date not null,
  target_type text not null check (target_type in ('topic','item','project')),
  target_id text not null,
  created_at timestamptz not null default now(),
  unique (user_id, focus_date, target_type, target_id)
);

create table if not exists public.recent_pages (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('topic','project','note')),
  ref_id text not null,
  accessed_at timestamptz not null default now(),
  primary key (user_id, kind, ref_id)
);
create index if not exists recent_idx on public.recent_pages(user_id, accessed_at desc);

-- ------------------------------------------------- completion triggers
create or replace function public.refresh_topic_completion(p_user uuid, p_topic text) returns void
language plpgsql security definer set search_path = public as $$
declare total int; done_ct int; complete boolean;
begin
  select count(*) into total from learning_checklist_items i
   where i.topic_id = p_topic and i.is_required and (i.user_id is null or i.user_id = p_user);
  select count(*) into done_ct from learning_checklist_items i
   join checklist_progress c on c.item_id = i.id and c.user_id = p_user and c.done
   where i.topic_id = p_topic and i.is_required and (i.user_id is null or i.user_id = p_user);
  complete := total > 0 and done_ct = total;
  insert into topic_progress (user_id, topic_id, completed_at, updated_at)
  values (p_user, p_topic, case when complete then now() end, now())
  on conflict (user_id, topic_id) do update
    set completed_at = case when complete then coalesce(topic_progress.completed_at, now()) else null end,
        updated_at = now();
end $$;

create or replace function public.trg_checklist_progress() returns trigger
language plpgsql security definer set search_path = public as $$
declare tid text; uid uuid; iid text;
begin
  if tg_op = 'DELETE' then uid := old.user_id; iid := old.item_id; else uid := new.user_id; iid := new.item_id; end if;
  select topic_id into tid from learning_checklist_items where id = iid;
  if tid is not null then perform refresh_topic_completion(uid, tid); end if;
  return null;
end $$;
drop trigger if exists checklist_progress_completion on public.checklist_progress;
create trigger checklist_progress_completion after insert or update or delete on public.checklist_progress
  for each row execute function public.trg_checklist_progress();

create or replace function public.refresh_project_completion(p_user uuid, p_project text) returns void
language plpgsql security definer set search_path = public as $$
declare total int; ok int; complete boolean;
begin
  select count(*) into total from project_acceptance_criteria where project_id = p_project and required;
  select count(*) into ok from project_acceptance_criteria a
   join project_criteria_progress c on c.criterion_id = a.id and c.user_id = p_user and c.verified
   where a.project_id = p_project and a.required;
  complete := total > 0 and ok = total;
  insert into project_progress (user_id, project_id, completed_at, updated_at)
  values (p_user, p_project, case when complete then now() end, now())
  on conflict (user_id, project_id) do update
    set completed_at = case when complete then coalesce(project_progress.completed_at, now()) else null end,
        updated_at = now();
end $$;

create or replace function public.trg_criteria_progress() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid text; uid uuid; cid text;
begin
  if tg_op = 'DELETE' then uid := old.user_id; cid := old.criterion_id; else uid := new.user_id; cid := new.criterion_id; end if;
  select project_id into pid from project_acceptance_criteria where id = cid;
  if pid is not null then perform refresh_project_completion(uid, pid); end if;
  return null;
end $$;
drop trigger if exists criteria_progress_completion on public.project_criteria_progress;
create trigger criteria_progress_completion after insert or update or delete on public.project_criteria_progress
  for each row execute function public.trg_criteria_progress();

-- Stamp updated_at on notes
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists notes_touch on public.notes;
create trigger notes_touch before update on public.notes for each row execute function public.touch_updated_at();

-- Prevent clients from forging completion timestamps: only the triggers set them.
create or replace function public.protect_completion() returns trigger
language plpgsql as $$
begin
  -- depth 1 = a direct client write; depth >= 2 = our completion triggers.
  if pg_trigger_depth() < 2 then
    if tg_op = 'INSERT' then new.completed_at := null;
    else new.completed_at := old.completed_at; end if;
  end if;
  return new;
end $$;
drop trigger if exists topic_progress_protect on public.topic_progress;
create trigger topic_progress_protect before insert or update on public.topic_progress
  for each row execute function public.protect_completion();
drop trigger if exists project_progress_protect on public.project_progress;
create trigger project_progress_protect before insert or update on public.project_progress
  for each row execute function public.protect_completion();

-- --------------------------------------------------------------------- RLS
do $$
declare t text;
begin
  -- user-owned tables
  foreach t in array array['profiles','user_preferences','topic_progress','checklist_progress','project_progress',
    'project_item_progress','project_criteria_progress','project_evidence','notes','note_tags','note_relations',
    'study_sessions','learning_milestones','bookmarks','focus_items','recent_pages'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- profiles keyed by id; everything else by user_id
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['user_preferences','topic_progress','checklist_progress','project_progress',
    'project_item_progress','project_criteria_progress','project_evidence','notes','note_tags','note_relations',
    'study_sessions','learning_milestones','bookmarks','focus_items','recent_pages'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- global curriculum: read-only to signed-in users
do $$
declare t text;
begin
  foreach t in array array['curriculum_topics','curriculum_concepts','projects','project_acceptance_criteria'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "read curriculum" on public.%I', t);
    execute format('create policy "read curriculum" on public.%I for select to authenticated using (true)', t);
  end loop;
end $$;

-- seeded + own rows for tables that mix global and personal content
alter table public.learning_checklist_items enable row level security;
drop policy if exists "read seeded or own" on public.learning_checklist_items;
drop policy if exists "write own" on public.learning_checklist_items;
create policy "read seeded or own" on public.learning_checklist_items for select to authenticated
  using (user_id is null or user_id = auth.uid());
create policy "write own" on public.learning_checklist_items for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and is_required = false);

alter table public.project_checklist_items enable row level security;
drop policy if exists "read seeded or own" on public.project_checklist_items;
drop policy if exists "write own" on public.project_checklist_items;
create policy "read seeded or own" on public.project_checklist_items for select to authenticated
  using (user_id is null or user_id = auth.uid());
create policy "write own" on public.project_checklist_items for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.learning_resources enable row level security;
drop policy if exists "read seeded or own" on public.learning_resources;
drop policy if exists "write own" on public.learning_resources;
create policy "read seeded or own" on public.learning_resources for select to authenticated
  using (user_id is null or user_id = auth.uid());
create policy "write own" on public.learning_resources for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and is_reference = false);

-- --------------------------------------------------------------- Storage
insert into storage.buckets (id, name, public, file_size_limit)
values ('learnora-files', 'learnora-files', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "own files read" on storage.objects;
drop policy if exists "own files insert" on storage.objects;
drop policy if exists "own files update" on storage.objects;
drop policy if exists "own files delete" on storage.objects;
create policy "own files read" on storage.objects for select to authenticated
  using (bucket_id = 'learnora-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'learnora-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files update" on storage.objects for update to authenticated
  using (bucket_id = 'learnora-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'learnora-files' and (storage.foldername(name))[1] = auth.uid()::text);
