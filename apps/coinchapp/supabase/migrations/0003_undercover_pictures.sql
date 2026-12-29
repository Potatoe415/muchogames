-- Picture variant of Undercover (docs/decisions/0083). Additive.
-- A player writes the word once the round is open, so the word and the roles are
-- set after the first save: undercover_commit now updates them too.

alter table public.undercover_round_players add column hand text[]; -- Picture ids. Null in a word round.

alter table public.undercover_rounds drop constraint undercover_rounds_phase_check;
alter table public.undercover_rounds add constraint undercover_rounds_phase_check check (
  phase in ('writing', 'reveal', 'clues', 'explain', 'debate', 'voting', 'tiebreak', 'mr_white_guess', 'summary')
);

create or replace function public.undercover_commit(
  p_version integer,
  p_state jsonb,
  p_used_pair uuid default null,
  p_forget_pairs uuid[] default null
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_room public.undercover_rooms := jsonb_populate_record(null::public.undercover_rooms, p_state -> 'room');
  v_round public.undercover_rounds;
begin
  update public.undercover_rooms r
  set status = v_room.status,
      host_user_id = v_room.host_user_id,
      word_language = v_room.word_language,
      settings = v_room.settings,
      current_round_id = v_room.current_round_id,
      notice = v_room.notice,
      version = p_version + 1,
      updated_at = now()
  where r.id = v_room.id and r.version = p_version;
  if not found then
    return false;
  end if;

  insert into public.undercover_room_players
  select * from jsonb_populate_recordset(null::public.undercover_room_players, p_state -> 'players')
  on conflict (id) do update
  set display_name = excluded.display_name,
      avatar = excluded.avatar,
      color = excluded.color,
      score = excluded.score,
      is_spectator = excluded.is_spectator,
      joined_at = excluded.joined_at,
      left_at = excluded.left_at;

  if p_forget_pairs is not null then
    delete from public.undercover_room_used_pairs
    where room_id = v_room.id and word_pair_id = any (p_forget_pairs);
  end if;
  if p_used_pair is not null then
    insert into public.undercover_room_used_pairs (room_id, word_pair_id)
    values (v_room.id, p_used_pair)
    on conflict (room_id, word_pair_id) do update set used_at = now();
  end if;

  if jsonb_typeof(p_state -> 'round') is distinct from 'object' then
    return true;
  end if;
  v_round := jsonb_populate_record(null::public.undercover_rounds, p_state -> 'round');

  insert into public.undercover_rounds select v_round.*
  on conflict (id) do update
  set phase = excluded.phase,
      turn_number = excluded.turn_number,
      consecutive_blank_turns = excluded.consecutive_blank_turns,
      turn_order = excluded.turn_order,
      active_player_id = excluded.active_player_id,
      tied_player_ids = excluded.tied_player_ids,
      phase_ends_at = excluded.phase_ends_at,
      civil_word = excluded.civil_word,
      mr_white_pending_player_id = excluded.mr_white_pending_player_id,
      mr_white_guess_text = excluded.mr_white_guess_text,
      mr_white_needs_host_review = excluded.mr_white_needs_host_review,
      winner_team = excluded.winner_team,
      winner_player_ids = excluded.winner_player_ids,
      last_event = excluded.last_event,
      updated_at = now();

  insert into public.undercover_round_players
  select * from jsonb_populate_recordset(null::public.undercover_round_players, p_state -> 'round_players')
  on conflict (id) do update
  set role = excluded.role,
      assigned_word = excluded.assigned_word,
      is_alive = excluded.is_alive,
      is_ready = excluded.is_ready,
      eliminated_at_turn = excluded.eliminated_at_turn,
      points_awarded = excluded.points_awarded;

  insert into public.undercover_clues
  select * from jsonb_populate_recordset(null::public.undercover_clues, p_state -> 'clues')
  on conflict (id) do nothing;

  -- A kick cancels the ballots it concerns.
  delete from public.undercover_votes v
  where v.round_id = v_round.id
    and not exists (
      select 1 from jsonb_array_elements(p_state -> 'votes') kept
      where (kept ->> 'id')::uuid = v.id
    );
  insert into public.undercover_votes
  select * from jsonb_populate_recordset(null::public.undercover_votes, p_state -> 'votes')
  on conflict (id) do nothing;

  return true;
end
$$;

notify pgrst, 'reload schema';
