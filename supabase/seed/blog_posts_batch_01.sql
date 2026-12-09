-- ===========================================================================
-- Blog content — batch 1 of the pillar articles
-- Run in Supabase Dashboard → SQL Editor, after the schema migrations.
--
-- One article per topic, and the slug IS the topic slug. That is not a
-- coincidence: the portfolio's footer links each service to
-- `/blogs/<topic-slug>` (nsvportfolio: src/data/footerLinks.ts), so the
-- pillar article for a topic has to sit at that exact address or the footer
-- link lands on nothing. The topic ARCHIVE lives at `/blogs/topic/<slug>`,
-- which is why the two never collide.
--
-- Idempotent: re-running updates the article in place rather than failing on
-- the unique (locale, slug) constraint. Note that an update which changed the
-- slug would leave a redirect behind automatically — see the trigger in
-- blog_001_schema.sql.
-- ===========================================================================

with author as (
  select id from public.blog_authors where slug = 'ns-ventures'
)
insert into public.blog_posts (
  slug, title, excerpt, body_md, topic_id, author_id,
  status, published_at, key_takeaways, faq, seo_description
)
select
  v.slug, v.title, v.excerpt, v.body_md,
  -- The article slug is the topic slug, by design (see the header).
  (select id from public.blog_topics t where t.slug = v.slug),
  (select id from author),
  'published', v.published_at::timestamptz, v.key_takeaways, v.faq::jsonb, v.seo_description
from (values

-- 1 -------------------------------------------------------------------------
(
 'real-estate-locality-films',
 'Locality films: what a buyer actually needs to see',
 'A brochure lists distances. A locality film shows them — and that difference is what turns a cold enquiry into a booked site visit.',
 $md$A buyer's first real question is almost never about the apartment. It is about everything around it. How long is the school run at 8am, not at 3pm. Whether the road holds up in July. What the walk to the metro feels like after dark.

A brochure answers those with numbers. "1.2 km to the expressway" tells a buyer nothing they can picture.

## What a locality film is for

It settles the neighbourhood question before anyone gets in a car.

That matters commercially, not just editorially. Site visits are the most expensive part of a developer's funnel — sales staff, transport, a Sunday. A visit from someone still unsure whether they want the *area* is largely wasted. A locality film moves that doubt earlier, where it costs nothing to resolve.

## Shoot routes, not landmarks

The most common mistake is a montage of nearby logos: the mall, the hospital, the school gate. It reads like a listing site.

What works is the **drive**. Hold the camera on the road from the metro station to the project gate and do not cut. The buyer learns the turns, the traffic, how green it is, how far it really feels. One continuous route tells them more than six landmark shots.

Where a route is genuinely poor, show something else. A film that oversells a commute gets found out on the first visit, and you have spent the trust you were trying to build.

## Time of day is a decision, not a default

Most locality footage gets shot mid-morning because that is when a crew is free. Mid-morning is also when the roads look emptiest and the light is flattest.

Shoot the moments a buyer is asking about. The school run. The evening return. If the area has a genuine advantage at a particular hour — a quiet street at 9pm, a market that comes alive at six — that is the hour to be there.

## Length

Ninety seconds, give or take.

Past that, completion rates fall off sharply, and an unwatched second half is production you paid for twice: once to shoot, once to edit. If there is more to say, make a second film about a second question rather than one long film about everything.

## Where it sits in the sales cycle

Before the visit, not during.

Send it with the first response to an enquiry. A buyer who has already settled the neighbourhood question arrives asking about layouts and payment plans — a far better conversation than one that opens with "so what's around here?".

It also travels. A locality film gets forwarded to a spouse, a parent, whoever else is actually deciding. A floor plan does not.

You can see how this plays out across [our video portfolio](/videos), filtered by state.
$md$,
 '2026-11-18T09:00:00Z',
 array[
   'A locality film answers the neighbourhood question before a buyer spends a Sunday on a site visit.',
   'Shoot the route between landmarks, not the landmarks themselves — a continuous drive teaches more than six cutaways.',
   'Ninety seconds is the practical ceiling before completion rates collapse.',
   'Send it with the first reply to an enquiry, so the visit starts on the product rather than the postcode.'
 ],
 '[{"q":"How long should a real estate locality film be?","a":"Around ninety seconds. Beyond that completion rates fall sharply, and footage nobody watches is production cost paid twice."},
   {"q":"What should a locality film show?","a":"The routes a buyer will actually drive — station to gate, school run, evening return — rather than a montage of nearby landmarks. Continuous route footage communicates distance and feel far better than cutaways."},
   {"q":"When should a locality film be sent to a buyer?","a":"With the first reply to an enquiry, before any site visit. A buyer who has settled the area question arrives ready to discuss the project itself."}]',
 'What a real estate locality film has to show a buyer, how long it should run, and where it belongs in the sales cycle.'
),

-- 2 -------------------------------------------------------------------------
(
 'construction-update-videos',
 'Construction update videos: holding confidence between booking and possession',
 'The riskiest stretch of a sale is the silence after it. Monthly progress films are the cheapest way to keep a buyer calm — and to keep your channel partners selling.',
 $md$The sale is not finished when the booking is made. For an under-construction project there are two to four years between a buyer's money and their keys, and almost nothing happening in that window is visible to them.

Silence in that gap does not read as "on schedule". It reads as "something is wrong".

## What a construction update actually prevents

Three things, all expensive:

- **Cancellations.** A buyer who cannot see progress starts looking for reasons to get out.
- **Support load.** Every unanswered worry becomes a call to a sales team that has moved on to the next launch.
- **Dead channel partners.** A partner with nothing new to show stops bringing you buyers. A monthly film gives them something to send.

## Monthly, and actually monthly

The value is in the rhythm, not in any one film. A buyer who knows an update arrives in the first week of every month stops worrying in between.

An irregular update is worse than none, because the gaps start carrying meaning. Pick a cadence you can hold for the whole build.

## Shoot from the same positions every time

This is the single most useful discipline in progress filming.

Fix three or four drone positions and ground angles at the start of the project and return to them exactly. Same altitude, same heading, same framing. The footage then cuts into a timelapse for free, and a buyer comparing March to September sees real change rather than two unrelated videos.

Log the coordinates and the altitude. Handing a new pilot "roughly where the last one stood" loses you the whole series.

## What goes in

Ninety seconds, structured the same way every month so it is skimmable:

1. Where the project stands overall — one line, plainly.
2. The fixed aerials, this month against last.
3. One thing that actually changed: a slab poured, a façade started, a show flat opened.
4. What happens next month.

Resist the temptation to narrate every detail. The buyer is checking a promise, not reading a site report.

## Say it when it slips

Projects slip. A film that pretends otherwise is found out the moment someone visits, and then no future update is believed.

An update that names a delay and says what is being done about it is worth more than three that quietly skip it. Trust is the asset you are building here; the footage is just how you carry it.

See [construction update work across India](/videos) in the portfolio.
$md$,
 '2026-11-25T09:00:00Z',
 array[
   'The gap between booking and possession is where cancellations happen; silence reads as trouble.',
   'Fix three or four drone and ground positions at the start and return to them exactly — the timelapse then assembles itself.',
   'A predictable monthly cadence is worth more than any individual film.',
   'Name delays in the update. A film that hides a slip costs you every future update''s credibility.'
 ],
 '[{"q":"How often should construction update videos be produced?","a":"Monthly, and consistently. The reassurance comes from the rhythm — an irregular update is worse than none, because the gaps start to carry meaning."},
   {"q":"How do you shoot a construction timelapse properly?","a":"Fix three or four drone positions and ground angles at the start of the project — same altitude, heading and framing every month — and log the coordinates so a different pilot can repeat them exactly."},
   {"q":"Should a construction update mention delays?","a":"Yes. A delay named honestly, with what is being done about it, costs far less than one discovered on a site visit — which makes every later update suspect."}]',
 'Why monthly construction update videos hold buyer confidence between booking and possession, and how to shoot them so they build into a timelapse.'
),

-- 3 -------------------------------------------------------------------------
(
 '3d-virtual-tour-real-estate',
 '3D virtual tours: when they sell, and when they are decoration',
 'A 3D tour earns its cost on layouts a buyer cannot picture and on projects they cannot reach. Everywhere else it is an expensive way to show what a photograph already showed.',
 $md$A 3D virtual tour is not automatically worth building. It is worth building for specific problems, and it is often sold for problems it does not solve.

## The two problems it genuinely solves

**Layouts that do not read on paper.** Duplexes, split levels, anything where the relationship between floors matters. A plan asks a buyer to assemble the space in their head. Some can. Most cannot, and the ones who cannot are the ones who need the most site visits before deciding.

**Buyers who cannot come.** NRI buyers, out-of-state investors, anyone making a decision from a different time zone. For them a tour is not a convenience, it is the only product inspection they will get before paying.

If neither applies — a compact two-bedroom, sold locally, with a show flat twenty minutes away — a tour is unlikely to change anything a good photoset does not.

## Captured or built

**Captured** tours photograph something real. They are fast, honest and need the space finished. What you see is what exists, which is their whole value.

**Built** tours model something that does not exist yet. They launch before a show flat is ready, which is when the pricing advantage is largest. The risk is that a modelled interior always looks better than the delivered one, and the gap becomes a handover argument.

If you model, keep the finish level honest to the specification you are actually contracted to deliver.

## What makes a tour get used

Most tours fail not on quality but on friction.

- **It must open in a browser.** An app download is where most of your audience leaves.
- **It must work on a phone.** That is where the link gets opened, usually first.
- **It must load in a few seconds on mobile data,** not on office wifi.
- **It needs a way to ask a question** from inside the tour, at the moment a buyer is interested rather than later.

A gorgeous tour behind a slow loader converts worse than a plain one that opens instantly.

## Hotspots carry the information

The tour shows space. Hotspots carry everything space cannot: ceiling height, what the specification actually is, which direction the balcony faces, what the window looks onto at that floor.

This is also what makes a tour useful to a sales team rather than just pretty. They walk it on a call and answer with it.

## Measure it

A 3D tour is measurable in a way a brochure never was: how many opened it, how long they stayed, which rooms they returned to.

That last one is the interesting signal. Rooms buyers revisit are rooms they are deciding on — and worth leading with in the next campaign.

Browse [360° tours across India](/vr) to see the range.
$md$,
 '2026-12-02T09:00:00Z',
 array[
   'A 3D tour earns its cost on hard-to-read layouts and on buyers who cannot visit — not on every unit.',
   'Captured tours show what exists; built tours launch earlier but risk a gap with the delivered product.',
   'Browser-based, phone-first and fast matters more than visual polish.',
   'Rooms buyers return to are rooms they are deciding on — lead the next campaign with those.'
 ],
 '[{"q":"When is a 3D virtual tour worth the cost?","a":"When the layout is hard to read on paper — duplexes, split levels — or when buyers cannot visit in person, as with NRI and out-of-state investors. For a compact unit sold locally with a nearby show flat, good photography usually does the same job."},
   {"q":"What is the difference between a captured and a built virtual tour?","a":"A captured tour photographs a finished space and shows exactly what exists. A built tour is modelled, so it can launch before a show flat is ready, but risks a gap between the rendered finish and the delivered one."},
   {"q":"Why do virtual tours fail to get used?","a":"Almost always friction rather than quality: an app download, a slow load on mobile data, or no way to ask a question from inside the tour."}]',
 'When a 3D virtual tour is worth building for a real estate project, captured versus built tours, and what makes buyers actually use one.'
)

) as v(slug, title, excerpt, body_md, published_at, key_takeaways, faq, seo_description)
on conflict (locale, slug) do update
  set title           = excluded.title,
      excerpt         = excluded.excerpt,
      body_md         = excluded.body_md,
      topic_id        = excluded.topic_id,
      author_id       = excluded.author_id,
      key_takeaways   = excluded.key_takeaways,
      faq             = excluded.faq,
      seo_description = excluded.seo_description;

select slug, status, reading_minutes, published_at::date
from public.blog_posts order by published_at desc;
