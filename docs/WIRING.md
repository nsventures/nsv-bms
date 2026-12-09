# Wiring the blog into the site

What still has to happen in the **portfolio** repo (`nsvportfolio`) before
anything written here appears on `www.nsventures.in/blogs`.

## 1. Render the posts

The portfolio's `scripts/seo-build.mjs` already prerenders 67 HTML files from
route definitions in `src/lib/seo/pages.ts`, reading real data from Supabase.
The blog is the same job with a different query:

- `/blogs` — the index, paginated, grouped by topic
- `/blogs/<slug>` — a post
- `/blogs/topic/<topic-slug>` — a topic archive

Each needs `BlogPosting` schema with a real `author` and `datePublished`,
`BreadcrumbList`, `FAQPage` from the post's `faq` column, and the post's
`seo_title` / `seo_description` with fallbacks to `title` / `excerpt`.

Markdown must be rendered **and sanitised** at build time. The Studio's preview
does not sanitise, because it only ever shows what the signed-in admin just
typed — the published site has no such guarantee.

## 2. Carry the redirects through

`blog_redirects` is read at build and emitted into `vercel.json` the same way
`data/legacy-redirects.json` already is. Without this step a renamed slug still
404s, and the trigger that wrote the row was wasted.

## 3. Add the blog to the sitemap

The portfolio writes a sitemap **index** already, specifically so this can slot
in. Add the posts to `sitemap-pages.xml`, or give the blog its own
`sitemap-blog.xml` and reference it from the index.

## 4. Turn the footer links on

Every service link in the footer carries the slug its article will live at.
Set `VITE_BLOG_ENABLED=true` on the portfolio's Vercel project and they move
from the portfolio fallback to their articles. Do this only once the articles
exist — a link to an empty topic is worse than a link to a portfolio view.

## 5. The 862 legacy WordPress posts

They were published at `nsventures.in/blogs/<slug>/` and are captured in the
portfolio repo at `data/legacy-urls.json`. **Reuse those slugs** wherever a new
article covers the same ground: a reused slug needs no redirect and inherits
whatever the old URL had. Anything not carried over should get a row in
`blog_redirects` pointing at the closest new article, or at `/blogs`.

## 6. The deploy hook

Vercel → portfolio project → Settings → Git → Deploy Hooks. Create one, put the
URL in this app's `VITE_DEPLOY_HOOK_URL`, and publishing rebuilds the site.
