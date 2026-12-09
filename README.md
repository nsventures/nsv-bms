# NS Ventures — Blog Studio

The authoring tool and the database schema for the NS Ventures blog.

It does **not** serve the blog. Posts live in Supabase; the portfolio app
(`nsvportfolio`, which is `www.nsventures.in`) prerenders them at build time
and serves `/blogs`. This repo is where they are written, checked and
published.

```
Blog Studio  ──writes──>  Supabase  ──read at build──>  portfolio app  ──>  /blogs
   (here)                                                 (nsventures.in)
```

## Why the rendering lives elsewhere

A blog fetched in the browser is invisible to the crawlers that matter. Google
renders JavaScript; GPTBot, ClaudeBot and PerplexityBot largely do not. The
portfolio already has a prerender step that turns the site into real HTML files
with per-page titles, canonicals and structured data — so the blog goes through
that same step rather than reinventing it, and every post ships as static HTML.

The cost is that a post is live on the **next build**, not the next second.
Publishing fires a Vercel deploy hook, so that is about a minute.

## Setup

```bash
npm install
cp .env.example .env.local      # same Supabase project as the portfolio
npm run dev                     # http://localhost:5180
```

Then apply the migrations, in order, in **Supabase Dashboard → SQL Editor**:

| File | What it does |
|---|---|
| `supabase/migrations/20261210000001_blog_schema.sql` | Tables, triggers, RLS |
| `supabase/migrations/20261210000002_blog_seed_topics.sql` | The 18 topics and a default author |

Or paste `supabase/migrations/RUN_ME_blog_setup.sql`, which is both of them
in one transaction — no database password needed, the SQL Editor runs as your
logged-in session.

Filenames are timestamped, the convention the Supabase CLI expects. That also
keeps them from ever colliding with the portfolio's hand-applied `001`–`030`
series, which share this one database.

Sign in with the same account you use for the portfolio admin — access is
`public.is_admin()`, so there is one admin list across both tools.

## The schema, in short

- **`blog_topics`** — one per service link in the portfolio's footer. The
  footer is what links to these articles, so the slugs here and in
  `nsvportfolio: src/data/footerLinks.ts` must agree. Read-only in the UI for
  that reason.
- **`blog_posts`** — the articles. Carries a `locale` and a
  `translation_group` from day one: only English ships, but adding a language
  later is then content work rather than rewriting every published URL.
- **`blog_redirects`** — written *automatically* when a published post's slug
  changes, and flattened so renames never build a redirect chain. This is the
  single most common way a blog quietly loses its rankings.
- **`blog_authors`**, **`blog_tags`** — supporting.

RLS lets the public read published, already-dated posts and nothing else. A
draft or a future-dated post is unreachable through the API no matter what the
client asks for.

## What the editor is for

The point of the **Checks** panel is that these are all cheap to fix while
writing and expensive after a URL is indexed:

- title and meta description against the lengths Google actually renders
- slug shape and length
- word count, `##` section structure, internal links
- alt text on the hero and on every body image
- **key takeaways** and **FAQ** — the answer-engine surface. A post without
  them can still rank; it is much less likely to be *quoted* by ChatGPT or
  Perplexity, which match a question to a question far more readily than to a
  paragraph that happens to contain the answer.

Errors block the Publish button. Warnings do not — a judgement call by a person
beats a rule.

## Posts written by Claude

Claude writes into `blog_posts` directly with the service role key. The columns
worth filling are `title`, `slug`, `excerpt`, `body_md` (Markdown), `topic_id`,
`author_id`, `key_takeaways`, `faq`, and `hero_image_url` + `hero_image_alt`.
Leave `reading_minutes`, `published_at` and the timestamps alone — triggers own
them.

Write as `draft`, then review in here before publishing. `status = 'published'`
set directly works, but skips the checks panel, which is the part worth having.

## Deploying this app

Vercel, as a static SPA. It is `noindex, nofollow` in `index.html` and should
sit behind Vercel Authentication as well — it is an internal tool, not a page.

Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_PUBLIC_SITE_URL` and
`VITE_DEPLOY_HOOK_URL`. The anon key is correct here and a service role key
would be a serious mistake: every write goes through RLS as the signed-in user.
