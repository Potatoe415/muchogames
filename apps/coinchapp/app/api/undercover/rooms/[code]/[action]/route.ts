import { NextResponse } from "next/server";
import type { z } from "zod";
import { act, deleteIfEmpty, isCurrent, mutate, start } from "@/lib/server/undercover";
import { handle, readCode } from "@/lib/server/undercoverRoute";
import {
  advance,
  castVote,
  forceNext,
  markReady,
  reviewGuess,
  submitClue,
  submitGuess,
} from "@/lib/undercover/engine";
import {
  backToLobby,
  claimHost,
  kickPlayer,
  playerOf,
  removePlayer,
  resetScores,
  transferHost,
  updateSettings,
} from "@/lib/undercover/room";
import { submitWord } from "@/lib/undercover/pictures";
import { actionSchemas, type ActionName, type Expect } from "@/lib/undercover/schemas";
import type { Ctx, Snapshot } from "@/lib/undercover/types";

/** POST /api/undercover/rooms/[code]/<settings|start|ready|word|clue|advance|vote|
 *  mr-white-guess|mr-white-review|host-action|leave> */

type Body<A extends ActionName> = z.infer<(typeof actionSchemas)[A]>;
type Run<A extends ActionName> = (code: string, userId: string, body: Body<A>) => Promise<unknown>;

/** Runs `move` only if the round is still where the player saw it. */
function current(expect: Expect, move: (s: Snapshot, ctx: Ctx) => void) {
  return (s: Snapshot, ctx: Ctx) => {
    if (!isCurrent(s, expect)) return "ignore";
    move(s, ctx);
  };
}

function hostAction(code: string, userId: string, body: Body<"host-action">) {
  switch (body.type) {
    case "force-next":
      return act(code, userId, current(body.expect, (s, ctx) => forceNext(s, userId, ctx)));
    case "redraw":
      return act(code, userId, (s, ctx) =>
        isCurrent(s, body.expect) ? start(s, userId, ctx, true) : "ignore",
      );
    case "lobby":
      return act(code, userId, (s, ctx) => backToLobby(s, userId, ctx));
    case "reset-scores":
      return act(code, userId, (s) => resetScores(s, userId));
    case "kick":
      return act(code, userId, (s, ctx) => kickPlayer(s, userId, body.playerId, ctx));
    case "transfer":
      return act(code, userId, (s) => transferHost(s, userId, body.playerId));
    case "claim":
      return act(code, userId, (s, ctx) => claimHost(s, userId, ctx));
  }
}

const actions: { [A in ActionName]: Run<A> } = {
  settings: (code, userId, body) => act(code, userId, (s) => updateSettings(s, userId, body)),
  start: (code, userId, body) =>
    act(code, userId, (s, ctx) =>
      s.room.current_round_id === body.afterRoundId ? start(s, userId, ctx) : "ignore",
    ),
  ready: (code, userId, { expect }) =>
    act(code, userId, current(expect, (s, ctx) => markReady(s, userId, ctx))),
  word: (code, userId, { expect, text }) =>
    act(code, userId, current(expect, (s, ctx) => submitWord(s, userId, text, ctx))),
  clue: (code, userId, { expect, text }) =>
    act(code, userId, current(expect, (s, ctx) => submitClue(s, userId, text, ctx))),
  advance: (code, userId, { expect }) =>
    act(code, userId, current(expect, (s, ctx) => advance(s, userId, ctx))),
  vote: (code, userId, { expect, targetId }) =>
    act(code, userId, current(expect, (s, ctx) => castVote(s, userId, targetId, ctx))),
  "mr-white-guess": (code, userId, { expect, text }) =>
    act(code, userId, current(expect, (s) => submitGuess(s, userId, text))),
  "mr-white-review": (code, userId, { expect, accept }) =>
    act(code, userId, current(expect, (s, ctx) => reviewGuess(s, userId, accept, ctx))),
  "host-action": hostAction,
  leave: async (code, userId) => {
    const s = await mutate(code, userId, (state, ctx) =>
      removePlayer(state, playerOf(state, userId), ctx),
    );
    await deleteIfEmpty(s);
    return { left: true };
  },
};

function isAction(name: string): name is ActionName {
  return Object.hasOwn(actions, name);
}

async function run<A extends ActionName>(name: A, code: string, userId: string, json: unknown) {
  return actions[name](code, userId, actionSchemas[name].parse(json) as Body<A>);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string; action: string }> },
) {
  const { action } = await context.params;
  if (!isAction(action)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return handle(async (userId) => run(action, await readCode(context), userId, await request.json()));
}
