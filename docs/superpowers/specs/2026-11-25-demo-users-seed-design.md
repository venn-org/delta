# Demo users seed — design

Status: proposed · Size: small change · Part 1 of 2 (part 2: match worker)

## Why

The matches feed (`/matches`) and its free-tier locked cards are built, but a
fresh database has nobody to match against, so the feed can't be built or
tested. Demo users fill it locally now. Later the same users will be loaded into
the hosted database so early real users don't land on an empty feed.

## Goals

- `npm run db:reset` produces a populated database: about 40 demo users with
  complete answers, active profiles, and computed matches.
- A real user who completes onboarding locally sees a full feed: the top 2
  cards fully visible, then locked cards.
- The same file can later be run on purpose against a hosted project, can be
  re-run safely, and its users can be removed with one statement.

## Non-goals

- Running it against production now.
- Keeping other users' lists current when someone joins. That is part 2, the
  pg_cron worker that drains `match_jobs`.
- Flats, photos, avatars, interests, or chats from demo users.

## Anti-goals

- No schema change and no "is_demo" column. App code must not treat demo
  users differently; they go through the same scorer and redaction as anyone.

## Approaches

- **A. SQL generator in `supabase/seed.sql`** (picked). It runs on `db reset`
  and can be applied to a hosted project with a deliberate one-off command. It
  needs no keys or extra tooling.
- B. A Node script using the Supabase admin API. It works anywhere via env
  vars, but it adds a script to maintain, needs the service-role key locally
  for prod, and doesn't run on `db reset`.

## Design

All of it lives in `supabase/seed.sql`, wrapped in one transaction.

1. **Clean slate.** Delete `auth.users` where the email ends in
   `@demo.venn.invalid`. The cascade removes profiles, answers, and
   match_results, which makes the file re-runnable and gives the removal
   command.
2. **Users.** Insert about 40 rows into `auth.users` with stable UUIDs
   derived from an index, so every reset gives the same feed. Each has
   `email = demo+NN@demo.venn.invalid`, a confirmed email, no password (they
   never sign in), and `raw_user_meta_data.full_name`. The existing
   `handle_new_user` trigger creates the profile and private_contacts rows.
3. **Profiles.** Set `role` (about 70% seekers, 30% flat-owners), `age`
   21–34, `occupation`, `employer`, `ideal_sunday`, `pet_peeve`, and
   `status = 'active'`. Names and jobs are plausible Indian urban
   professionals.
4. **Answers.** One row per live question (11), each in the shape
   `lib/answers.ts` validates. Values are varied by index arithmetic so scores
   spread out rather than clustering at 100. `ordinal` comes from
   `question_ordinal()`. Locality is spread across the four live cities, about
   10 users each, and some users list two cities. Budgets are plausible
   overlapping ranges.
5. **Home area.** Set from `home_area_from_answer()`, the same function
   signup uses.
6. **Matches.** Run `compute_matches_for` for every demo user.

A real user who signs up afterwards gets their own list computed inline at
signup, so demo users appear in their feed straight away. Demo users' own lists
won't include that real user until part 2 lands. Nobody views those lists, so
that's acceptable.

**Later, for hosted projects:** run the file against a chosen project on
purpose with psql (`psql "<connection string>" -v ON_ERROR_STOP=1 -f
supabase/seed.sql`). `supabase db query -f` can't be used here: it rejects a
file with more than one statement. It never runs on `db push`. To remove the demo users:
`delete from auth.users where email like '%@demo.venn.invalid';`

## Proof

- `npm run db:reset` succeeds. Queries show about 40 active demo profiles,
  11 answers each, a non-null home area, and non-empty `match_results` with
  varied scores.
- `npm run db:test` still passes.
- Running the file a second time leaves the same counts.
- A local signup through onboarding lands on `/matches` with two full cards
  followed by locked cards.

## Left to the builder

The exact names, jobs, copy, and answer distributions. Avatars stay null, so
the existing fallback renders.
