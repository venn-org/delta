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
  p.sunday, p.peeve
from (values
  -- Mumbai
  ( 1, 'Aarav Mehta',      26, 'Product designer',     'Swiggy',        'mumbai',    'Long breakfast, Marine Drive walk, nap.',          'Dishes left "to soak" for three days.'),
  ( 2, 'Isha Kapoor',      24, 'Data analyst',         'Fractal',       'mumbai',    'Farmers market then a slow cook-up.',              'Wet towels on the bed.'),
  ( 3, 'Rohan Desai',      29, 'Chartered accountant', 'Deloitte',      'mumbai',    'Cricket at Oval Maidan, then biryani.',            'Loud phone calls at midnight.'),
  ( 4, 'Ananya Iyer',      27, 'Software engineer',    'Morgan Stanley','mumbai',    'Reading in a café in Bandra.',                     'Using my groceries without asking.'),
  ( 5, 'Kabir Shah',       31, 'Brand manager',        'Hindustan Unilever','mumbai','Sunrise cycling, then sleeping all afternoon.',    'Shoes everywhere in the hall.'),
  ( 6, 'Meera Nair',       25, 'Copywriter',           'Ogilvy',        'mumbai',    'Gallery hopping in Kala Ghoda.',                   'Never replacing the toilet roll.'),
  ( 7, 'Vihaan Joshi',     23, 'Backend developer',    'CRED',          'mumbai',    'Gaming marathon with friends.',                    'Passive-aggressive sticky notes.'),
  ( 8, 'Sara Fernandes',   28, 'Architect',            'Studio Mumbai', 'mumbai',    'Sketching at Bandstand.',                          'Hair in the drain.'),
  ( 9, 'Arjun Kulkarni',   33, 'Investment banker',    'Kotak',         'mumbai',    'Brunch and a long swim.',                          'Leaving the AC on all day.'),
  (10, 'Tara Bhatt',       22, 'UX researcher',        'Zepto',         'mumbai',    'Thrifting in Colaba Causeway.',                    'Uninvited overnight guests.'),
  -- Delhi
  (11, 'Dev Malhotra',     27, 'Consultant',           'BCG',           'delhi',     'Parathas in Old Delhi, then a movie.',             'Borrowing chargers and never returning them.'),
  (12, 'Riya Sethi',       25, 'Journalist',           'The Print',     'delhi',     'Lodhi Garden with a book.',                        'Smoking on the balcony.'),
  (13, 'Kunal Arora',      30, 'Lawyer',               'Khaitan & Co',  'delhi',     'Squash and a big lunch.',                          'Dirty dishes in the sink overnight.'),
  (14, 'Naina Gupta',      24, 'Frontend developer',   'Zomato',        'delhi',     'Hauz Khas cafés and people-watching.',             'Blasting music early in the morning.'),
  (15, 'Aditya Verma',     28, 'Civil servant aspirant','Self',         'delhi',     'Studying, then chai with friends.',                'Noise after 11pm.'),
  (16, 'Pooja Chawla',     26, 'HR business partner',  'Airtel',        'delhi',     'Yoga, then a long phone call home.',               'Food left out on the counter.'),
  (17, 'Siddharth Rao',    29, 'Product manager',      'Paytm',         'delhi',     'Running club, then brunch.',                       'Unpaid bills on the fridge.'),
  (18, 'Zoya Khan',        23, 'Fashion designer',     'Sabyasachi',    'delhi',     'Sarojini market haul.',                            'Taking my clothes without asking.'),
  (19, 'Harsh Bansal',     32, 'Doctor',               'AIIMS',         'delhi',     'Sleeping in. Seriously, all day.',                 'Leaving the main door unlocked.'),
  (20, 'Ira Sood',         27, 'Teacher',              'DPS',           'delhi',     'Baking and a slow coffee.',                        'Messy shared fridge.'),
  -- Bangalore
  (21, 'Nikhil Reddy',     26, 'ML engineer',          'Flipkart',      'bangalore', 'Nandi Hills sunrise ride.',                        'Hogging the bathroom in the morning.'),
  (22, 'Diya Menon',       24, 'Software engineer',    'Razorpay',      'bangalore', 'Microbrewery hopping in Indiranagar.',             'Leaving lights on everywhere.'),
  (23, 'Rahul Shetty',     30, 'Engineering manager',  'Atlassian',     'bangalore', 'Cooking a big Mangalorean lunch.',                 'Not taking the trash out.'),
  (24, 'Kavya Prasad',     25, 'Data scientist',       'Swiggy',        'bangalore', 'Cubbon Park and a book.',                          'Loud video calls in the living room.'),
  (25, 'Aman Jain',        28, 'Founder',              'Stealth startup','bangalore','Working, honestly. Then a long nap.',              'Passive-aggressive WhatsApp messages.'),
  (26, 'Sneha Pillai',     27, 'QA engineer',          'Infosys',       'bangalore', 'Pottery class in Koramangala.',                    'Clothes left in the washing machine.'),
  (27, 'Varun Hegde',      29, 'DevOps engineer',      'PhonePe',       'bangalore', 'Trekking somewhere in Coorg.',                     'Never cleaning the stove.'),
  (28, 'Anika Das',        23, 'Product analyst',      'Meesho',        'bangalore', 'Board games with flatmates.',                      'Eating in bed.'),
  (29, 'Pranav Nair',      34, 'Solutions architect',  'Microsoft',     'bangalore', 'Brunch at a different place every week.',          'Overnight guests on weeknights.'),
  (30, 'Leela Krishnan',   26, 'Illustrator',          'Freelance',     'bangalore', 'Sketching at Lalbagh.',                            'Strong smells from cooking at 1am.'),
  -- Hyderabad
  (31, 'Sai Teja',         25, 'Software engineer',    'Google',        'hyderabad', 'Biryani crawl, no regrets.',                       'Taking forever to split bills.'),
  (32, 'Ananya Rao',       27, 'Pharma researcher',    'Dr. Reddy''s',  'hyderabad', 'Long drive to Gandipet.',                          'Leaving the gas on.'),
  (33, 'Faiz Ahmed',       29, 'Product designer',     'Amazon',        'hyderabad', 'Charminar mornings and Irani chai.',               'Shoes inside the house.'),
  (34, 'Lakshmi Varma',    24, 'Business analyst',     'Deloitte',      'hyderabad', 'Badminton, then a long lunch.',                    'Clutter on the dining table.'),
  (35, 'Karthik Reddy',    31, 'Cloud engineer',       'Microsoft',     'hyderabad', 'Watching F1 with friends.',                        'Noise during work calls.'),
  (36, 'Shreya Bose',      26, 'Content strategist',   'Freelance',     'hyderabad', 'Café hopping in Jubilee Hills.',                   'Using my stuff without asking.'),
  (37, 'Manav Agarwal',    28, 'Sales lead',           'Salesforce',    'hyderabad', 'Gym, then a huge brunch.',                         'Dishes piling up.'),
  (38, 'Divya Sharma',     23, 'Graduate student',     'IIIT Hyderabad','hyderabad', 'Library, then street food.',                       'Loud music late at night.'),
  (39, 'Rajat Mishra',     32, 'Finance manager',      'Novartis',      'hyderabad', 'Cooking for friends.',                             'Not restocking shared groceries.'),
  (40, 'Nandini Rao',      27, 'Physiotherapist',      'Apollo',        'hyderabad', 'Early run around Hussain Sagar.',                  'Wet floors in the bathroom.')
) as p(n, name, age, occupation, employer, city, sunday, peeve);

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

  -- Home city first (home_area_from_answer takes the first live one); every
  -- fifth person is open to a second city.
  ('locality', jsonb_build_object('areas',
    case when d.n % 5 = 0
      then jsonb_build_array(d.city,
        (array['mumbai', 'delhi', 'bangalore', 'hyderabad'])
          [1 + ((array_position(array['mumbai', 'delhi', 'bangalore', 'hyderabad'], d.city)) % 4)])
      else jsonb_build_array(d.city)
    end)),

  ('pets', jsonb_build_object('choice',
    (array['love', 'none_open', 'none_open', 'no_pets'])[1 + pg_temp.demo_pick(d.n, 'pets', 4)])),

  ('pet_peeve', jsonb_build_object('text', d.peeve))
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
    pet_peeve    = d.peeve,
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
