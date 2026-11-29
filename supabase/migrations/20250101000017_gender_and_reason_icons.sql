-- =============================================================================
-- 0017 · Profile gender, and reason tags that say what they mean
--
-- 1. profiles.gender — self-described, optional, editable by the user (added
--    to the column grant from 0015). Display only: the scorer does not read
--    it. A gender preference would be a hard filter in compute_matches_for
--    and is a separate decision.
--
-- 2. Reason copy and icons. "Both fine with it" never said fine with WHAT, and
--    every tag wore the same tick. Each option now names its subject ("Both
--    OK with smoking & drinking") and carries an icon name; the question
--    carries a fallback icon. compute_matches_for copies the icon into each
--    reason next to its label, so the client only maps a name to a glyph and
--    a new question needs no code change (ADR-009).
--
-- match_results stores labels at compute time, so every active list is
-- recomputed at the end.
-- =============================================================================

-- --- 1. Gender ----------------------------------------------------------------
alter table profiles
  add column gender text
  check (gender in ('woman', 'man', 'non_binary', 'prefer_not_to_say'));

grant update (gender) on profiles to authenticated;

-- --- 2. Reason copy and icons ---------------------------------------------------
alter table questions add column icon text;

update questions set icon = 'moon', match_label = 'Same sleep schedule',
  options = '[{"value": "night_owl", "label": "Night owl", "ordinal": 3, "match_label": "Both night owls", "friction_label": "Up late most nights", "icon": "moon"}, {"value": "early_bird", "label": "Early bird", "ordinal": 1, "match_label": "Both early risers", "friction_label": "Early riser", "icon": "sun"}, {"value": "depends", "label": "Depends", "ordinal": 2, "match_label": "Both flexible with sleep", "icon": "clock"}]'::jsonb
where key = 'sleep';

update questions set icon = 'sparkles', match_label = 'Same tidiness level'
where key = 'cleanliness';

update questions set icon = 'users', match_label = 'Same view on guests',
  options = '[{"value": "rarely", "label": "Rarely", "ordinal": 1, "match_label": "Both rarely have guests", "friction_label": "Prefers a quiet flat", "icon": "users"}, {"value": "sometimes", "label": "Once in a while", "ordinal": 2, "match_label": "Both have guests sometimes", "icon": "users"}, {"value": "often", "label": "Friends over often", "ordinal": 3, "match_label": "Both love having friends over", "friction_label": "Has friends over on weekends", "icon": "users"}]'::jsonb
where key = 'guests';

update questions set icon = 'utensils', match_label = 'Same cooking habits',
  options = '[{"value": "daily", "label": "Most days", "match_label": "Both cook most days", "friction_label": "Cooks most days", "icon": "utensils"}, {"value": "weekends", "label": "Weekends", "match_label": "Both cook on weekends", "icon": "utensils"}, {"value": "rarely", "label": "Barely", "match_label": "Both mostly order in", "icon": "utensils"}]'::jsonb
where key = 'cooking';

update questions set icon = 'glass', match_label = 'Same smoking & drinking habits',
  options = '[{"value": "neither", "label": "Neither", "match_label": "Both no smoking or drinking", "friction_label": "Wants a smoke- and alcohol-free home", "icon": "no-smoking"}, {"value": "no_social", "label": "No / socially", "match_label": "Both drink only socially", "friction_label": "Drinks socially", "icon": "glass"}, {"value": "yes", "label": "Yes, regularly", "match_label": "Both OK with smoking & drinking", "friction_label": "Smokes or drinks at home", "icon": "glass"}]'::jsonb
where key = 'smoking_drinking';

update questions set icon = 'briefcase', match_label = 'Same work routine',
  options = '[{"value": "office", "label": "Office", "match_label": "Both work from office", "icon": "building"}, {"value": "hybrid", "label": "Hybrid", "match_label": "Both work hybrid", "icon": "briefcase"}, {"value": "wfh", "label": "Work from home", "match_label": "Both work from home", "friction_label": "Works from home all day", "icon": "home"}]'::jsonb
where key = 'work';

update questions set icon = 'rupee', match_label = 'Budgets overlap'
where key = 'budget';

update questions set icon = 'map-pin', match_label = 'Same city'
where key = 'locality';

update questions set icon = 'paw', match_label = 'Same view on pets',
  options = '[{"value": "love", "label": "Love them", "match_label": "Both love pets", "icon": "paw"}, {"value": "none_open", "label": "Have none, open to them", "match_label": "Both open to pets", "icon": "paw"}, {"value": "no_pets", "label": "Rather not", "match_label": "Both prefer no pets", "friction_label": "Would rather not live with pets", "icon": "paw"}]'::jsonb
where key = 'pets';

-- Heads-up fallback had the same problem: "Different house rules" — which?
update questions set friction_label = 'Different smoking & drinking habits'
where key = 'smoking_drinking';

-- Unchanged from 0007 except the icon column in `dims` and in `reasons`.
create or replace function compute_matches_for(p_user uuid)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me    profiles;
  v_live  boolean;
  v_count int := 0;
begin
  select * into v_me from profiles where id = p_user;

  -- Not matchable: clear any stale rows and stop.
  if not found or v_me.status <> 'active' or v_me.home_area_id is null then
    delete from match_results where user_id = p_user;
    return 0;
  end if;

  select is_live into v_live from areas where id = v_me.home_area_id;
  if not coalesce(v_live, false) then
    delete from match_results where user_id = p_user;
    return 0;
  end if;

  with candidates as (
    -- HARD FILTERS. Predicates, not score penalties: "would never work"
    -- must not be rescuable by scoring 98% on everything else (§5.1).
    select c.id
    from profiles c
    join areas ca on ca.id = c.home_area_id and ca.is_live
    where c.id <> p_user
      and c.status = 'active'
      -- Same area, or a curated commutable neighbour.
      and (
        c.home_area_id = v_me.home_area_id
        or exists (
          select 1 from area_adjacency aa
          where aa.area_id = v_me.home_area_id
            and aa.neighbour_id = c.home_area_id
        )
      )
      -- seeker↔haver and seeker↔seeker work. Two flat owners do not.
      and not (v_me.role = 'haver' and c.role = 'haver')
      and not exists (
        select 1 from blocks b
        where (b.blocker_id = p_user and b.blocked_id = c.id)
           or (b.blocker_id = c.id   and b.blocked_id = p_user)
      )
      and not exists (
        select 1 from interests i
        where i.status = 'passed'
          and ((i.from_user = p_user and i.to_user = c.id)
            or (i.from_user = c.id   and i.to_user = p_user))
      )
  ),
  dims as (
    select
      cand.id as candidate_id,
      q.key,
      q.comparator,
      q.weight,
      q.friction_sensitive,
      venn_similarity(
        q.comparator, q.ordinal_min, q.ordinal_max,
        mine.value, theirs.value, mine.ordinal, theirs.ordinal
      ) as sim,
      -- Option-level copy when both picked the same option ("Both night
      -- owls"), else the question's fallback ("Same budget").
      coalesce(
        (select opt ->> 'match_label'
         from jsonb_array_elements(coalesce(q.options, '[]'::jsonb)) opt
         where opt ->> 'value' = mine.value ->> 'choice'
           and mine.value ->> 'choice' = theirs.value ->> 'choice'
         limit 1),
        q.match_label
      ) as match_label,
      -- Same lookup for the icon: the shared option's, else the question's.
      coalesce(
        (select opt ->> 'icon'
         from jsonb_array_elements(coalesce(q.options, '[]'::jsonb)) opt
         where opt ->> 'value' = mine.value ->> 'choice'
           and mine.value ->> 'choice' = theirs.value ->> 'choice'
         limit 1),
        q.icon
      ) as icon,
      -- Friction copy describes THEIR habit: "Hosts on weekends".
      coalesce(
        (select opt ->> 'friction_label'
         from jsonb_array_elements(coalesce(q.options, '[]'::jsonb)) opt
         where opt ->> 'value' = theirs.value ->> 'choice'
         limit 1),
        q.friction_label
      ) as friction_label
    from candidates cand
    join questions q
      on q.is_active and q.comparator <> 'none'
    join answers mine
      on mine.user_id = p_user and mine.question_key = q.key
    join answers theirs
      on theirs.user_id = cand.id and theirs.question_key = q.key
  ),
  scored as (
    select
      candidate_id,
      round(100 * sum(weight * sim) / nullif(sum(weight), 0))::int as score,
      jsonb_object_agg(
        key, jsonb_build_object('sim', round(sim, 3), 'w', weight)
      ) as breakdown,
      coalesce(
        jsonb_agg(
          jsonb_build_object('key', key, 'label', match_label, 'icon', icon)
          order by weight desc
        ) filter (where sim >= 0.85 and match_label is not null),
        '[]'::jsonb
      ) as reasons,
      coalesce(
        jsonb_agg(
          jsonb_build_object('key', key, 'label', friction_label)
          order by weight desc
        ) filter (where sim <= 0.4 and friction_sensitive
                    and friction_label is not null),
        '[]'::jsonb
      ) as frictions
    from dims
    where sim is not null
    group by candidate_id
    having sum(weight) > 0
       -- Budget that cannot overlap at all is a hard filter, expressed
       -- generically: any range dimension scoring zero disqualifies.
       and bool_and(not (comparator = 'range_overlap' and sim = 0))
  ),
  ranked as (
    select
      candidate_id, score, breakdown, reasons, frictions,
      row_number() over (order by score desc, candidate_id) as rank
    from scored
    -- Capped: beyond this nobody scrolls, and it bounds n² growth (§8.1).
    limit 200
  ),
  wipe as (
    delete from match_results where user_id = p_user
  )
  insert into match_results
    (user_id, candidate_id, score, rank, breakdown, reasons, frictions, computed_at)
  select p_user, candidate_id, score, rank::int, breakdown, reasons, frictions, now()
  from ranked;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

select compute_matches_for(p.id)
from profiles p
where p.status = 'active';
