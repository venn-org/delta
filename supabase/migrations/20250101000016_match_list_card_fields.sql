-- =============================================================================
-- 0016 · Match list carries what the cards in Results-locked.dc.html show
--
-- An open card reads "UX designer, Swiggy" and "₹18–22k/mo"; a locked card
-- reads "+2 more reasons". None of the three was in the projection, so:
--
--   employer      revealed only where the name is (free top 2, or unlocked)
--   budget        their budget answer {min,max}, same rule as employer
--   reason_count  how many reasons the scorer found, on EVERY card. A count
--                 says nothing about who the person is, and it is the
--                 upsell's whole argument: "there is more here".
--
-- The redaction stays in this function, exactly as before — the client still
-- never receives a hidden field (docs/ARCHITECTURE.md §6.1).
--
-- DROP, not CREATE OR REPLACE: the OUT columns change, which Postgres refuses
-- to do in place. The grant from 0009 goes with the drop and is restored below.
-- =============================================================================

drop function if exists get_match_list(uuid);

create function get_match_list(p_viewer uuid default auth.uid())
returns table (
  candidate_id uuid,
  rank int,
  score int,
  is_locked boolean,
  area_name text,
  display_name text,
  age int,
  occupation text,
  employer text,
  avatar_path text,
  budget jsonb,
  reasons jsonb,
  reason_count int,
  frictions jsonb,
  is_verified boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with ent as (
    select has_entitlement(p_viewer, 'unlock_all') as unlocked
  )
  select
    mr.candidate_id,
    mr.rank,
    mr.score,
    not (e.unlocked or mr.rank <= 2) as is_locked,
    a.name as area_name,
    case when e.unlocked or mr.rank <= 2 then p.display_name end,
    case when e.unlocked or mr.rank <= 2 then p.age end,
    case when e.unlocked or mr.rank <= 2 then p.occupation end,
    case when e.unlocked or mr.rank <= 2 then p.employer end,
    case when e.unlocked or mr.rank <= 2 then p.avatar_path end,
    case when e.unlocked or mr.rank <= 2 then (
      select b.value from answers b
      where b.user_id = mr.candidate_id and b.question_key = 'budget'
    ) end,
    case when e.unlocked or mr.rank <= 2
         then mr.reasons
         else coalesce(jsonb_build_array(mr.reasons -> 0) - 'null', '[]'::jsonb)
    end,
    jsonb_array_length(mr.reasons),
    case when e.unlocked or mr.rank <= 2 then mr.frictions else '[]'::jsonb end,
    case when e.unlocked or mr.rank <= 2 then p.is_verified else false end
  from match_results mr
  join profiles p on p.id = mr.candidate_id
  left join areas a on a.id = p.home_area_id
  cross join ent e
  where mr.user_id = p_viewer
    and p_viewer = auth.uid()          -- cannot read someone else's list
    and is_visible_to(p_viewer, mr.candidate_id)
  order by mr.rank;
$$;

revoke execute on function get_match_list(uuid) from public, anon;
grant  execute on function get_match_list(uuid) to authenticated;
