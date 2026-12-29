-- Undercover / Mr. White (multi-device party game).
-- Lives in the shared `multigames-db` project, hence the `undercover_` prefix.
-- Additive: touches no other game. Run it once, then `supabase/seed_undercover.sql`.
--
-- Access model: the browser never reads or writes these tables. Every call goes
-- through the Next.js route handlers (service_role), which return a view with
-- the secrets removed (lib/undercover/view.ts).

create table public.undercover_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status text not null default 'lobby' check (status in ('lobby', 'playing')),
  host_user_id uuid not null,
  word_language text not null default 'en' check (word_language in ('en', 'fr', 'es')),
  settings jsonb not null,
  current_round_id uuid,
  -- One-off message for the room (preset reset, words exhausted): {id, code}.
  notice jsonb,
  -- Compare-and-swap counter: see undercover_commit.
  version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index undercover_rooms_updated_at_idx on public.undercover_rooms (updated_at);

create table public.undercover_room_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.undercover_rooms (id) on delete cascade,
  user_id uuid not null,
  display_name text not null check (char_length(display_name) between 1 and 16),
  avatar text not null,
  color text not null,
  score integer not null default 0,
  is_spectator boolean not null default false,
  joined_at timestamptz not null default now(),
  -- Left or kicked. The row stays so the round can still show their role.
  left_at timestamptz,
  last_seen_at timestamptz not null default now(),
  unique (room_id, user_id)
);
create index undercover_room_players_user_id_idx on public.undercover_room_players (user_id);

create table public.undercover_word_pairs (
  id uuid primary key default gen_random_uuid(),
  -- Null: built-in pair. Set: custom pair of that room.
  room_id uuid references public.undercover_rooms (id) on delete cascade,
  language text not null check (language in ('en', 'fr', 'es')),
  category text not null,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  word_a text not null check (char_length(word_a) between 1 and 40),
  word_b text not null check (char_length(word_b) between 1 and 40)
);
create index undercover_word_pairs_room_id_idx on public.undercover_word_pairs (room_id);
create unique index undercover_word_pairs_builtin_idx
  on public.undercover_word_pairs (language, lower(word_a), lower(word_b))
  where room_id is null;

create table public.undercover_room_used_pairs (
  room_id uuid not null references public.undercover_rooms (id) on delete cascade,
  word_pair_id uuid not null references public.undercover_word_pairs (id) on delete cascade,
  used_at timestamptz not null default now(),
  primary key (room_id, word_pair_id)
);
create index undercover_room_used_pairs_pair_idx on public.undercover_room_used_pairs (word_pair_id);

create table public.undercover_rounds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.undercover_rooms (id) on delete cascade,
  round_number integer not null,
  phase text not null check (
    phase in ('reveal', 'clues', 'debate', 'voting', 'tiebreak', 'mr_white_guess', 'summary')
  ),
  turn_number integer not null default 1,
  consecutive_blank_turns integer not null default 0,
  turn_order uuid[] not null,
  active_player_id uuid,
  tied_player_ids uuid[],
  phase_ends_at timestamptz,
  word_pair_id uuid references public.undercover_word_pairs (id) on delete set null,
  civil_word text not null,
  undercover_word text,
  mr_white_pending_player_id uuid,
  mr_white_guess_text text,
  mr_white_needs_host_review boolean not null default false,
  winner_team text check (winner_team in ('civilians', 'impostors', 'mr_white')),
  winner_player_ids uuid[],
  -- Last vote result or departure to announce: {id, kind, turn, tiebreak, playerId}.
  last_event jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index undercover_rounds_room_id_idx on public.undercover_rounds (room_id);
create index undercover_rounds_word_pair_id_idx on public.undercover_rounds (word_pair_id);

create table public.undercover_round_players (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.undercover_rounds (id) on delete cascade,
  room_player_id uuid not null references public.undercover_room_players (id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('civil', 'undercover', 'mr_white')),
  assigned_word text,
  is_alive boolean not null default true,
  is_ready boolean not null default false,
  eliminated_at_turn integer,
  points_awarded integer not null default 0,
  unique (round_id, room_player_id)
);
create index undercover_round_players_player_idx on public.undercover_round_players (room_player_id);

create table public.undercover_clues (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.undercover_rounds (id) on delete cascade,
  turn_number integer not null,
  room_player_id uuid not null references public.undercover_room_players (id) on delete cascade,
  clue_text text not null,
  created_at timestamptz not null default now(),
  unique (round_id, turn_number, room_player_id)
);
create index undercover_clues_player_idx on public.undercover_clues (room_player_id);

create table public.undercover_votes (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.undercover_rounds (id) on delete cascade,
  turn_number integer not null,
  is_tiebreak boolean not null default false,
  voter_player_id uuid not null references public.undercover_room_players (id) on delete cascade,
  target_player_id uuid not null references public.undercover_room_players (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (round_id, turn_number, is_tiebreak, voter_player_id)
);
create index undercover_votes_voter_idx on public.undercover_votes (voter_player_id);
create index undercover_votes_target_idx on public.undercover_votes (target_player_id);

-- RLS on, no policy at all: anon and authenticated get nothing, neither read nor
-- write. The grants go too, so a policy added by mistake would still not open it.
do $$
declare
  t text;
begin
  foreach t in array array[
    'undercover_rooms', 'undercover_room_players', 'undercover_word_pairs',
    'undercover_room_used_pairs', 'undercover_rounds', 'undercover_round_players',
    'undercover_clues', 'undercover_votes'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end
$$;

-- The whole room in one round trip, null when the code is unknown. Also the
-- heartbeat of `p_user_id` ("Claim host" needs the host's last sign of life).
create function public.undercover_load(p_code text, p_user_id uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_room public.undercover_rooms;
begin
  select * into v_room from public.undercover_rooms where code = p_code;
  if not found then
    return null;
  end if;

  update public.undercover_room_players
  set last_seen_at = now()
  where room_id = v_room.id
    and user_id = p_user_id
    and left_at is null
    and last_seen_at < now() - interval '5 seconds';

  return jsonb_build_object(
    'room', to_jsonb(v_room),
    'players', (
      select coalesce(jsonb_agg(to_jsonb(p) order by p.joined_at), '[]'::jsonb)
      from public.undercover_room_players p where p.room_id = v_room.id
    ),
    'round', (
      select to_jsonb(r) from public.undercover_rounds r where r.id = v_room.current_round_id
    ),
    'round_players', (
      select coalesce(jsonb_agg(to_jsonb(rp) order by p.joined_at), '[]'::jsonb)
      from public.undercover_round_players rp
      join public.undercover_room_players p on p.id = rp.room_player_id
      where rp.round_id = v_room.current_round_id
    ),
    'clues', (
      select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at), '[]'::jsonb)
      from public.undercover_clues c where c.round_id = v_room.current_round_id
    ),
    'votes', (
      select coalesce(jsonb_agg(to_jsonb(v) order by v.created_at), '[]'::jsonb)
      from public.undercover_votes v where v.round_id = v_room.current_round_id
    )
  );
end
$$;

-- Saves the state computed from version `p_version`, all or nothing. False when
-- someone else saved first: the caller reloads and replays its action. This is
-- what makes two last votes arriving together count once.
create function public.undercover_commit(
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
  set is_alive = excluded.is_alive,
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

-- Rooms nobody touched for 24 hours, with everything that hangs off them.
create function public.undercover_cleanup()
returns integer
language sql
set search_path = ''
as $$
  with gone as (
    delete from public.undercover_rooms where updated_at < now() - interval '24 hours' returning 1
  )
  select count(*)::integer from gone;
$$;

revoke execute on function public.undercover_load(text, uuid) from public, anon, authenticated;
revoke execute on function public.undercover_commit(integer, jsonb, uuid, uuid[]) from public, anon, authenticated;
revoke execute on function public.undercover_cleanup() from public, anon, authenticated;
grant execute on function public.undercover_load(text, uuid) to service_role;
grant execute on function public.undercover_commit(integer, jsonb, uuid, uuid[]) to service_role;
grant execute on function public.undercover_cleanup() to service_role;

select cron.schedule('cleanup-undercover-rooms', '17 * * * *', $$select public.undercover_cleanup()$$);

notify pgrst, 'reload schema';
