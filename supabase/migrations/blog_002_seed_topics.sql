-- ===========================================================================
-- NS Ventures blog — topic seed
-- Run in Supabase Dashboard → SQL Editor, after blog_001_schema.sql
--
-- The topics ARE the footer links. Every service link in the portfolio's
-- footer already carries the slug its article will live at
-- (nsvportfolio: src/data/footerLinks.ts), and these rows are those slugs.
-- They must stay in step: the footer is what links to these articles, and a
-- slug that exists in one place and not the other is a broken link or an
-- orphan page.
--
-- Idempotent — safe to re-run. Descriptions are the brief for whoever (or
-- whatever) writes the article, so they say what the piece has to cover
-- rather than restating the title.
-- ===========================================================================

insert into public.blog_topics (slug, name, group_name, sort_order, description) values
  -- Video Production -------------------------------------------------------
  ('real-estate-locality-films', 'Locality Films', 'Video Production', 10,
   'What a locality film is, what it has to show a buyer about the neighbourhood, and why it settles the question a brochure cannot.'),
  ('real-estate-connectivity-videos', 'Connectivity Videos', 'Video Production', 20,
   'Showing road, metro and airport access as something a buyer can see rather than a list of distances.'),
  ('real-estate-project-showcase-video', 'Project Showcase Video', 'Video Production', 30,
   'The anchor film for a project: what it must cover, how long it should run, and where it gets used across the sales cycle.'),
  ('celebrity-model-videos-real-estate', 'Celebrity & Model Videos', 'Video Production', 40,
   'When a face lifts a launch and when it distracts from the product. Casting, usage rights, and measuring the return.'),
  ('real-estate-investor-videos', 'Project Investor Videos', 'Video Production', 50,
   'Films aimed at investors rather than end users: yield, absorption, developer track record, and the tone that suits them.'),
  ('construction-update-videos', 'Construction Update Videos', 'Video Production', 60,
   'Monthly progress films and drone timelapses — how they hold buyer confidence between booking and possession.'),

  -- Virtual Reality --------------------------------------------------------
  ('aerial-virtual-tour', 'Aerial Virtual Tour', 'Virtual Reality', 110,
   'A 360-degree tour shot from the air: what it answers about siting and surroundings that ground footage cannot.'),
  ('interior-virtual-tour', 'Interior Virtual Tour', 'Virtual Reality', 120,
   'Walking a show flat remotely. Capture method, lighting, hotspots, and how it shortens the path to a site visit.'),
  ('3d-virtual-tour-real-estate', '3D Virtual Tour', 'Virtual Reality', 130,
   'Full 3D walkthroughs of an unbuilt project, and where they sit between a render and a real tour.'),
  ('digital-twins-real-estate', 'Digital Twins', 'Virtual Reality', 140,
   'What a digital twin actually is in a property context, what it costs to maintain, and which projects justify one.'),
  ('augmented-reality-real-estate', 'Augmented Reality', 'Virtual Reality', 150,
   'AR for plot exploration, furniture placement and on-site overlays — and what buyers actually use.'),
  ('real-estate-experience-center', 'Experience Centre', 'Virtual Reality', 160,
   'Designing the physical sales space around immersive content: screens, VR stations, and what belongs in each.'),

  -- Technology Development -------------------------------------------------
  ('real-estate-website-development', 'Real Estate Website Development', 'Technology Development', 210,
   'What a project website has to do that a portal listing cannot, and how it should be built to rank and convert.'),
  ('real-estate-mobile-applications', 'Real Estate Mobile Applications', 'Technology Development', 220,
   'Apps for buyers, channel partners and site teams — which are worth building and which are a brochure with an icon.'),
  ('real-estate-marketing-ai-workflow', 'Marketing AI Workflow', 'Technology Development', 230,
   'Where AI genuinely shortens a property marketing cycle: copy variants, creative versioning, campaign analysis.'),
  ('real-estate-sales-ai-workflow', 'Sales AI Workflow', 'Technology Development', 240,
   'Qualification, follow-up and handover — the parts of a property sales process AI can carry, and the parts it cannot.'),
  ('real-estate-lead-generation', 'Real Estate Lead Generation', 'Technology Development', 250,
   'Generating enquiries that convert rather than enquiries that count: channels, creative, and what to measure.'),
  ('ai-sales-crm-agents-real-estate', 'AI Sales & CRM Agents', 'Technology Development', 260,
   'Agents that sit on the CRM and chase, qualify and summarise. What to automate first, and the guardrails.')
on conflict (slug) do update
  set name        = excluded.name,
      group_name  = excluded.group_name,
      sort_order  = excluded.sort_order,
      description = excluded.description,
      updated_at  = now();

-- ---------------------------------------------------------------------------
-- A default author, so a post can always name one. schema.org Article wants a
-- real author, and "Admin" is not one.
-- ---------------------------------------------------------------------------

insert into public.blog_authors (slug, name, role, bio) values
  ('ns-ventures', 'NS Ventures', 'Real estate content development',
   'NS Ventures produces marketing films, drone cinematography, 360-degree virtual tours and sales technology for property developers across India.')
on conflict (slug) do nothing;
