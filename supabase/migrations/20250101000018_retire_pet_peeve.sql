-- =============================================================================
-- 0018 · Retire the "biggest flatmate pet peeve" question
--
-- WHY A NEW FILE. Same reason as 0014: `db push` only applies migrations a
-- database has not seen, so deleting the question from 0011 would fix fresh
-- resets and leave every existing environment still asking it. This file is
-- what moves the databases that already ran 0011.
--
-- WHY RETIRE, NOT DELETE. `questions.is_active` exists for exactly this. Every
-- reader already filters on it: the onboarding loader (anon RLS policy and
-- `.eq("is_active", true)`), match detail's answer rows, venn_similarity, and
-- the profile-edit RPC's key check. Flipping the flag therefore removes the
-- question from onboarding, so the "Question N of M" total (questions.length)
-- shrinks by itself. It was comparator 'none', so scoring was
-- never affected. `answers` and `profiles.pet_peeve` are left untouched, which
-- keeps the change reversible: set is_active back to true and it returns.
-- =============================================================================

update questions set is_active = false where key = 'pet_peeve';

-- -----------------------------------------------------------------------------
-- get_match_detail stops returning profile.petPeeve. Body is identical to 0008
-- (no later migration redefines it) minus that one key.
-- -----------------------------------------------------------------------------
create or replace function get_match_detail(
  p_candidate uuid,
  p_viewer uuid default auth.uid()
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_row match_results;
  v_unlocked boolean;
  v_profile jsonb;
  v_answers jsonb;
begin
  if p_viewer is null or p_viewer <> auth.uid() then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into v_row
  from match_results
  where user_id = p_viewer and candidate_id = p_candidate;

  if not found or not is_visible_to(p_viewer, p_candidate) then
    raise exception 'match_not_found' using errcode = 'P0002';
  end if;

  v_unlocked := has_entitlement(p_viewer, 'unlock_all') or v_row.rank <= 2;
  if not v_unlocked then
    raise exception 'payment_required' using errcode = 'P0003';
  end if;

  select jsonb_build_object(
    'id', p.id,
    'displayName', p.display_name,
    'age', p.age,
    'occupation', p.occupation,
    'employer', p.employer,
    'avatarPath', p.avatar_path,
    'idealSunday', p.ideal_sunday,
    'isVerified', p.is_verified,
    'areaName', a.name
  )
  into v_profile
  from profiles p
  left join areas a on a.id = p.home_area_id
  where p.id = p_candidate;

  -- Side-by-side rows, ordered as the chat asked them.
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'key', q.key,
      'prompt', q.prompt,
      'mine', mine.value,
      'theirs', theirs.value,
      'same', (v_row.breakdown -> q.key ->> 'sim')::numeric >= 0.85
    ) order by q.sort_order
  ), '[]'::jsonb)
  into v_answers
  from questions q
  left join answers mine   on mine.user_id = p_viewer and mine.question_key = q.key
  left join answers theirs on theirs.user_id = p_candidate and theirs.question_key = q.key
  where q.is_active and (mine.value is not null or theirs.value is not null);

  return jsonb_build_object(
    'score', v_row.score,
    'rank', v_row.rank,
    'reasons', v_row.reasons,
    'frictions', v_row.frictions,
    'profile', v_profile,
    'answers', v_answers
  );
end;
$$;
