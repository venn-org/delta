-- =============================================================================
-- Local dev seed · runs on `supabase db reset`, after all migrations.
--
-- Coverage areas and the question set are NOT here: production needs them and
-- production runs migrations, not this file, so they live in
-- 20250101000011_reference_data.sql.
--
-- Anything added here is dev-only sample data — fake users, fake matches —
-- and must never be required for the app to function.
--
-- -----------------------------------------------------------------------------
-- DEMO USERS (docs/superpowers/specs/2026-11-25-demo-users-seed-design.md)
--
-- 40 people, 10 per live city, so a fresh database has a feed to look at. They
-- are ordinary users as far as the app is concerned: real auth.users rows,
-- real answers, scored by compute_matches_for, redacted by get_match_list.
-- There is deliberately no "is_demo" column — the email domain is the only
-- marker, and it is enough to remove them:
--
--   delete from auth.users where email like '%@demo.venn.invalid';
--
-- (profiles, answers and match_results all cascade from auth.users.)
--
-- Re-runnable: it deletes its own users first. It never runs on `db push`; to
-- load these into a hosted project, run this file against it deliberately.
-- Deterministic: fixed UUIDs and md5-derived answers, so every reset produces
-- the same feed and the same free-tier top 2.
-- =============================================================================

begin;

delete from auth.users where email like '%@demo.venn.invalid';

-- Stable pseudo-random pick in [0, k) for person n and a salt. md5 rather than
-- hashtext() so the result does not depend on the Postgres version.
create function pg_temp.demo_pick(n int, salt text, k int)
returns int
language sql
immutable
as $$
  select (('x' || substr(md5(n::text || ':' || salt), 1, 8))::bit(32)::bigint % k)::int;
$$;

create temp table demo_people on commit drop as
select
  p.n,
  md5('venn-demo-user-' || p.n)::uuid as id,
  'demo+' || lpad(p.n::text, 2, '0') || '@demo.venn.invalid' as email,
  p.name, p.age, p.occupation, p.employer, p.city,
  -- 30% flat-owners: two owners never match, so the mix matters.
  case when p.n % 10 in (3, 6, 9) then 'haver' else 'seeker' end::user_role as role,
  p.sunday
from (values
  -- Mumbai
  ( 1, 'Aarav Mehta',      26, 'Product designer',     'Swiggy',        'mumbai',    'Long breakfast, Marine Drive walk, nap.'),
  ( 2, 'Isha Kapoor',      24, 'Data analyst',         'Fractal',       'mumbai',    'Farmers market then a slow cook-up.'),
  ( 3, 'Rohan Desai',      29, 'Chartered accountant', 'Deloitte',      'mumbai',    'Cricket at Oval Maidan, then biryani.'),
  ( 4, 'Ananya Iyer',      27, 'Software engineer',    'Morgan Stanley','mumbai',    'Reading in a café in Bandra.'),
  ( 5, 'Kabir Shah',       31, 'Brand manager',        'Hindustan Unilever','mumbai','Sunrise cycling, then sleeping all afternoon.'),
  ( 6, 'Meera Nair',       25, 'Copywriter',           'Ogilvy',        'mumbai',    'Gallery hopping in Kala Ghoda.'),
  ( 7, 'Vihaan Joshi',     23, 'Backend developer',    'CRED',          'mumbai',    'Gaming marathon with friends.'),
  ( 8, 'Sara Fernandes',   28, 'Architect',            'Studio Mumbai', 'mumbai',    'Sketching at Bandstand.'),
  ( 9, 'Arjun Kulkarni',   33, 'Investment banker',    'Kotak',         'mumbai',    'Brunch and a long swim.'),
  (10, 'Tara Bhatt',       22, 'UX researcher',        'Zepto',         'mumbai',    'Thrifting in Colaba Causeway.'),
  -- Delhi
  (11, 'Dev Malhotra',     27, 'Consultant',           'BCG',           'delhi',     'Parathas in Old Delhi, then a movie.'),
  (12, 'Riya Sethi',       25, 'Journalist',           'The Print',     'delhi',     'Lodhi Garden with a book.'),
  (13, 'Kunal Arora',      30, 'Lawyer',               'Khaitan & Co',  'delhi',     'Squash and a big lunch.'),
  (14, 'Naina Gupta',      24, 'Frontend developer',   'Zomato',        'delhi',     'Hauz Khas cafés and people-watching.'),
  (15, 'Aditya Verma',     28, 'Civil servant aspirant','Self',         'delhi',     'Studying, then chai with friends.'),
  (16, 'Pooja Chawla',     26, 'HR business partner',  'Airtel',        'delhi',     'Yoga, then a long phone call home.'),
  (17, 'Siddharth Rao',    29, 'Product manager',      'Paytm',         'delhi',     'Running club, then brunch.'),
  (18, 'Zoya Khan',        23, 'Fashion designer',     'Sabyasachi',    'delhi',     'Sarojini market haul.'),
  (19, 'Harsh Bansal',     32, 'Doctor',               'AIIMS',         'delhi',     'Sleeping in. Seriously, all day.'),
  (20, 'Ira Sood',         27, 'Teacher',              'DPS',           'delhi',     'Baking and a slow coffee.'),
  -- Bangalore
  (21, 'Nikhil Reddy',     26, 'ML engineer',          'Flipkart',      'bangalore', 'Nandi Hills sunrise ride.'),
  (22, 'Diya Menon',       24, 'Software engineer',    'Razorpay',      'bangalore', 'Microbrewery hopping in Indiranagar.'),
  (23, 'Rahul Shetty',     30, 'Engineering manager',  'Atlassian',     'bangalore', 'Cooking a big Mangalorean lunch.'),
  (24, 'Kavya Prasad',     25, 'Data scientist',       'Swiggy',        'bangalore', 'Cubbon Park and a book.'),
  (25, 'Aman Jain',        28, 'Founder',              'Stealth startup','bangalore','Working, honestly. Then a long nap.'),
  (26, 'Sneha Pillai',     27, 'QA engineer',          'Infosys',       'bangalore', 'Pottery class in Koramangala.'),
  (27, 'Varun Hegde',      29, 'DevOps engineer',      'PhonePe',       'bangalore', 'Trekking somewhere in Coorg.'),
  (28, 'Anika Das',        23, 'Product analyst',      'Meesho',        'bangalore', 'Board games with flatmates.'),
  (29, 'Pranav Nair',      34, 'Solutions architect',  'Microsoft',     'bangalore', 'Brunch at a different place every week.'),
  (30, 'Leela Krishnan',   26, 'Illustrator',          'Freelance',     'bangalore', 'Sketching at Lalbagh.'),
  -- Hyderabad
  (31, 'Sai Teja',         25, 'Software engineer',    'Google',        'hyderabad', 'Biryani crawl, no regrets.'),
  (32, 'Ananya Rao',       27, 'Pharma researcher',    'Dr. Reddy''s',  'hyderabad', 'Long drive to Gandipet.'),
  (33, 'Faiz Ahmed',       29, 'Product designer',     'Amazon',        'hyderabad', 'Charminar mornings and Irani chai.'),
  (34, 'Lakshmi Varma',    24, 'Business analyst',     'Deloitte',      'hyderabad', 'Badminton, then a long lunch.'),
  (35, 'Karthik Reddy',    31, 'Cloud engineer',       'Microsoft',     'hyderabad', 'Watching F1 with friends.'),
  (36, 'Shreya Bose',      26, 'Content strategist',   'Freelance',     'hyderabad', 'Café hopping in Jubilee Hills.'),
  (37, 'Manav Agarwal',    28, 'Sales lead',           'Salesforce',    'hyderabad', 'Gym, then a huge brunch.'),
  (38, 'Divya Sharma',     23, 'Graduate student',     'IIIT Hyderabad','hyderabad', 'Library, then street food.'),
  (39, 'Rajat Mishra',     32, 'Finance manager',      'Novartis',      'hyderabad', 'Cooking for friends.'),
  (40, 'Nandini Rao',      27, 'Physiotherapist',      'Apollo',        'hyderabad', 'Early run around Hussain Sagar.')
) as p(n, name, age, occupation, employer, city, sunday);

-- --- auth.users ---------------------------------------------------------------
-- handle_new_user creates the profile and private_contacts rows. Token columns
-- are '' not NULL: GoTrue's admin listing chokes on NULLs there. No password —
-- these accounts are never signed into.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', d.id, 'authenticated', 'authenticated',
  d.email, '', now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', d.name),
  now() - (d.n || ' days')::interval, now(),
  '', '', '', ''
from demo_people d;

-- --- answers -------------------------------------------------------------------
-- One row per live question, in the shapes lib/answers.ts validates. Each
-- dimension is picked independently (salted md5) so scores spread out instead
-- of every pair agreeing or disagreeing in lockstep.
insert into answers (user_id, question_key, value, ordinal)
select d.id, a.key, a.value, question_ordinal(a.key, a.value)
from demo_people d
cross join lateral (values
  ('role', jsonb_build_object('choice', d.role::text)),

  ('sleep', jsonb_build_object('choice',
    (array['night_owl', 'early_bird', 'depends'])[1 + pg_temp.demo_pick(d.n, 'sleep', 3)])),

  -- Skewed towards tidy: most people rate themselves 3–5.
  ('cleanliness', jsonb_build_object('value',
    (array[2, 3, 3, 4, 4, 4, 5, 5])[1 + pg_temp.demo_pick(d.n, 'clean', 8)])),

  ('guests', jsonb_build_object('choice',
    (array['rarely', 'sometimes', 'sometimes', 'often'])[1 + pg_temp.demo_pick(d.n, 'guests', 4)])),

  ('cooking', jsonb_build_object('choice',
    (array['daily', 'weekends', 'rarely'])[1 + pg_temp.demo_pick(d.n, 'cooking', 3)])),

  -- "Yes, regularly" is the minority answer.
  ('smoking_drinking', jsonb_build_object('choice',
    (array['neither', 'neither', 'no_social', 'no_social', 'no_social', 'yes'])
      [1 + pg_temp.demo_pick(d.n, 'smoke', 6)])),

  ('work', jsonb_build_object('choice',
    (array['office', 'hybrid', 'hybrid', 'wfh'])[1 + pg_temp.demo_pick(d.n, 'work', 4)])),

  -- Rent share. Wide enough that most pairs overlap; a zero overlap is a hard
  -- filter in the scorer, and a few of those are realistic too.
  ('budget', (
    select jsonb_build_object('min', lo, 'max', least(50000, lo + w))
    from (select
      (array[8000, 10000, 12000, 15000, 18000, 20000, 25000])[1 + pg_temp.demo_pick(d.n, 'bmin', 7)] as lo,
      (array[5000, 8000, 10000, 15000])[1 + pg_temp.demo_pick(d.n, 'bwidth', 4)] as w
    ) b)),

  -- 1-3 neighbourhoods, all inside the person's own city (the matcher filters
  -- on city and ranks on distance). Distinct picks, in a stable md5 order; the
  -- first becomes home_area_id (home_area_from_answer). Pools are 12 per city
  -- so pairs overlap or sit close often enough to see "Close by" tags.
  ('locality', jsonb_build_object('areas', (
    select jsonb_agg(pool.slug order by pool.k)
    from (
      select s.slug, md5(d.n::text || ':loc:' || s.slug) as k
      from unnest(case d.city
        when 'mumbai' then array['powai', 'andheri-w', 'andheri-e', 'vile-parle', 'lower-parel',
                                 'bandra-w', 'goregaon-e', 'malad-w', 'ghatkopar', 'dadar',
                                 'thane', 'chembur']
        when 'delhi' then array['hauz-khas', 'saket', 'malviya-nagar', 'lajpat-nagar', 'dwarka',
                                'connaught-place', 'karol-bagh', 'noida-sector-62',
                                'noida-sector-18', 'golf-course-road', 'dlf-phase-3', 'udyog-vihar']
        when 'bangalore' then array['koramangala', 'indiranagar', 'hsr-layout', 'btm-layout',
                                    'jayanagar', 'whitefield', 'marathahalli', 'bellandur',
                                    'electronic-city', 'hebbal', 'domlur', 'mg-road']
        else array['gachibowli', 'madhapur', 'kondapur', 'jubilee-hills', 'banjara-hills',
                   'kukatpally', 'miyapur', 'begumpet', 'ameerpet', 'secunderabad',
                   'manikonda', 'financial-district']
      end) as s(slug)
      order by md5(d.n::text || ':loc:' || s.slug)
      limit 1 + pg_temp.demo_pick(d.n, 'nareas', 3)
    ) pool
  ))),

  ('pets', jsonb_build_object('choice',
    (array['love', 'none_open', 'none_open', 'no_pets'])[1 + pg_temp.demo_pick(d.n, 'pets', 4)]))
) as a(key, value)
where exists (select 1 from questions q where q.key = a.key and q.is_active);

-- --- profiles --------------------------------------------------------------------
-- Same home-area rule signup uses (claim_onboarding_session).
update profiles p
set role         = d.role,
    age          = d.age,
    -- The demo list alternates: odd rows are men's names, even rows women's.
    gender       = case when d.n % 2 = 0 then 'woman' else 'man' end,
    occupation   = d.occupation,
    employer     = d.employer,
    ideal_sunday = d.sunday,
    status       = 'active',
    home_area_id = home_area_from_answer(
      (select a.value from answers a where a.user_id = d.id and a.question_key = 'locality'))
from demo_people d
where p.id = d.id;

-- --- matches ---------------------------------------------------------------------
-- Demo users' own lists, plus any real local user already active, so the feed
-- is consistent straight after a re-run.
select compute_matches_for(p.id)
from profiles p
where p.status = 'active';

commit;
