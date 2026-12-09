-- ===========================================================================
-- NS Ventures blog — schema
-- Run in Supabase Dashboard → SQL Editor → New query → paste → Run
--
-- This database is shared with the portfolio app (repo: nsvportfolio), whose
-- own migrations are numbered 001-030. Blog migrations are prefixed `blog_`
-- instead of continuing that sequence, so two repos can add migrations to one
-- database without ever colliding on a number.
--
-- Depends on helpers the portfolio's migrations already created:
--   public.is_admin()        -- true for signed-in admin users
--   public.set_updated_at()  -- generic updated_at trigger function
--
-- Design notes that are not obvious from the DDL:
--
--  * LOCALE IS HERE FROM DAY ONE even though only English ships. Posts carry
--    a `locale` and a `translation_group`; translations of one article share
--    the group, which is what hreflang is generated from. Retrofitting this
--    later would mean rewriting every published URL, so it costs nothing now
--    and a great deal later.
--
--  * SLUG HISTORY IS KEPT. Renaming a published post writes its old path into
--    blog_redirects automatically, so an indexed URL is never silently broken.
--    This is the single most common way a blog loses rankings.
--
--  * ANSWER-ENGINE FIELDS ARE FIRST CLASS. `key_takeaways` and `faq` exist so
--    a post can be quoted by ChatGPT, Perplexity and friends without them
--    having to infer structure from prose.
-- ===========================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Authors — real people, because schema.org Article wants a real author
-- ---------------------------------------------------------------------------

create table if not exists public.blog_authors (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  role text,
  bio text,
  avatar_url text,
  /** Profile URLs, for the author entity's sameAs. */
  links jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Topics — one per footer link, which is where they came from
-- ---------------------------------------------------------------------------

create table if not exists public.blog_topics (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  /** Which footer column it belongs to. */
  group_name text not null,
  description text,
  sort_order integer not null default 0,
  seo_title text,
  seo_description text,
  hero_image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists blog_topics_group_idx
  on public.blog_topics (group_name, sort_order);

-- ---------------------------------------------------------------------------
-- Posts
-- ---------------------------------------------------------------------------

create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),

  -- Addressing -------------------------------------------------------------
  slug text not null,
  locale text not null default 'en',
  /** Shared by every translation of one article; drives hreflang. */
  translation_group uuid not null default gen_random_uuid(),

  -- Relationships ----------------------------------------------------------
  topic_id uuid references public.blog_topics (id) on delete set null,
  author_id uuid references public.blog_authors (id) on delete set null,

  -- Content ----------------------------------------------------------------
  title text not null,
  /** One-line deck shown under the title. */
  excerpt text,
  /** Markdown. The rendering site converts it; nothing stores HTML. */
  body_md text not null default '',
  hero_image_url text,
  hero_image_alt text,
  /** Computed from body_md by a trigger — never set this by hand. */
  reading_minutes integer not null default 1,

  -- Answer-engine surface ---------------------------------------------------
  /** 3-5 short factual statements. Becomes the summary an LLM quotes. */
  key_takeaways text[] not null default '{}',
  /** [{"q": "...", "a": "..."}] → FAQPage schema on the post. */
  faq jsonb not null default '[]'::jsonb,

  -- SEO overrides (all optional; the site falls back to title/excerpt) ------
  seo_title text,
  seo_description text,
  canonical_url text,
  og_image_url text,
  noindex boolean not null default false,

  -- Workflow ---------------------------------------------------------------
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'published', 'archived')),
  published_at timestamptz,
  scheduled_for timestamptz,

  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- A slug is unique within a language, not globally: the Hindi translation
  -- of a post may legitimately carry the same slug as the English one.
  constraint blog_posts_locale_slug_key unique (locale, slug),
  -- One post per language per article.
  constraint blog_posts_group_locale_key unique (translation_group, locale),
  -- Published means published: no post can be live without a date on it.
  constraint blog_posts_published_has_date
    check (status <> 'published' or published_at is not null),
  constraint blog_posts_scheduled_has_date
    check (status <> 'scheduled' or scheduled_for is not null)
);

create index if not exists blog_posts_live_idx
  on public.blog_posts (locale, published_at desc)
  where status = 'published';

create index if not exists blog_posts_topic_idx
  on public.blog_posts (topic_id, published_at desc);

create index if not exists blog_posts_group_idx
  on public.blog_posts (translation_group);

create index if not exists blog_posts_due_idx
  on public.blog_posts (scheduled_for)
  where status = 'scheduled';

-- ---------------------------------------------------------------------------
-- Tags — cross-cutting, unlike topics which are the fixed footer taxonomy
-- ---------------------------------------------------------------------------

create table if not exists public.blog_tags (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.blog_post_tags (
  post_id uuid not null references public.blog_posts (id) on delete cascade,
  tag_id uuid not null references public.blog_tags (id) on delete cascade,
  primary key (post_id, tag_id)
);

-- ---------------------------------------------------------------------------
-- Redirects — the safety net for renamed slugs and retired WordPress posts
-- ---------------------------------------------------------------------------

create table if not exists public.blog_redirects (
  from_path text primary key,
  to_path text not null,
  /** 301 unless there is a reason for 302. */
  permanent boolean not null default true,
  reason text,
  created_at timestamptz not null default now(),
  constraint blog_redirects_no_self check (from_path <> to_path)
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

/** The public path of a post. English has no locale segment — the 862 legacy
    WordPress URLs are `/blogs/<slug>`, and they are worth keeping. */
create or replace function public.blog_post_path(p_locale text, p_slug text)
returns text
language sql
immutable
as $$
  select case
    when coalesce(p_locale, 'en') = 'en' then '/blogs/' || p_slug
    else '/' || p_locale || '/blogs/' || p_slug
  end;
$$;

create or replace function public.blog_reading_minutes(p_markdown text)
returns integer
language sql
immutable
as $$
  -- 200 wpm, floor of 1. Close enough to be useful and stable enough that it
  -- does not change every time a word is edited.
  select greatest(
    1,
    round(
      coalesce(array_length(regexp_split_to_array(trim(coalesce(p_markdown, '')), '\s+'), 1), 0)
        / 200.0
    )::integer
  );
$$;

create or replace function public.blog_posts_before_write()
returns trigger
language plpgsql
as $$
begin
  new.reading_minutes := public.blog_reading_minutes(new.body_md);
  new.updated_at := now();

  -- Publishing for the first time stamps the date, so nobody has to remember.
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;

  -- A renamed slug on a post that has been live leaves a redirect behind.
  -- Without this, every rename silently 404s a URL Google already knows.
  if tg_op = 'UPDATE'
     and old.slug is distinct from new.slug
     and old.status = 'published'
  then
    insert into public.blog_redirects (from_path, to_path, permanent, reason)
    values (
      public.blog_post_path(old.locale, old.slug),
      public.blog_post_path(new.locale, new.slug),
      true,
      'slug renamed'
    )
    on conflict (from_path) do update
      set to_path = excluded.to_path,
          created_at = now();

    -- Anything that pointed at the old path now points at the new one, so a
    -- chain of renames never becomes a chain of redirects.
    update public.blog_redirects
      set to_path = public.blog_post_path(new.locale, new.slug)
      where to_path = public.blog_post_path(old.locale, old.slug)
        and from_path <> public.blog_post_path(new.locale, new.slug);
  end if;

  return new;
end;
$$;

drop trigger if exists blog_posts_write on public.blog_posts;
create trigger blog_posts_write
  before insert or update on public.blog_posts
  for each row execute function public.blog_posts_before_write();

drop trigger if exists blog_topics_updated_at on public.blog_topics;
create trigger blog_topics_updated_at
  before update on public.blog_topics
  for each row execute function public.set_updated_at();

drop trigger if exists blog_authors_updated_at on public.blog_authors;
create trigger blog_authors_updated_at
  before update on public.blog_authors
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.blog_authors   enable row level security;
alter table public.blog_topics    enable row level security;
alter table public.blog_posts     enable row level security;
alter table public.blog_tags      enable row level security;
alter table public.blog_post_tags enable row level security;
alter table public.blog_redirects enable row level security;

-- Public read: live content only. A draft is never reachable through
-- PostgREST, whatever the client asks for.
drop policy if exists "public read live posts" on public.blog_posts;
create policy "public read live posts"
  on public.blog_posts for select
  using (status = 'published' and published_at <= now());

drop policy if exists "public read topics" on public.blog_topics;
create policy "public read topics"
  on public.blog_topics for select using (is_active);

drop policy if exists "public read authors" on public.blog_authors;
create policy "public read authors"
  on public.blog_authors for select using (is_active);

drop policy if exists "public read tags" on public.blog_tags;
create policy "public read tags" on public.blog_tags for select using (true);

drop policy if exists "public read post tags" on public.blog_post_tags;
create policy "public read post tags" on public.blog_post_tags for select using (true);

drop policy if exists "public read redirects" on public.blog_redirects;
create policy "public read redirects" on public.blog_redirects for select using (true);

-- Admin write, on everything.
do $$
declare
  t text;
begin
  foreach t in array array[
    'blog_authors', 'blog_topics', 'blog_posts',
    'blog_tags', 'blog_post_tags', 'blog_redirects'
  ]
  loop
    execute format('drop policy if exists "admin all %1$s" on public.%1$I', t);
    execute format(
      'create policy "admin all %1$s" on public.%1$I for all
         using (public.is_admin()) with check (public.is_admin())', t
    );
  end loop;
end
$$;
