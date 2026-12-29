# 0082 — Undercover: pure engine, versioned room snapshot, route handlers

Date: 2026-12-29
Status: Accepted
Decision: Undercover keeps its rules in a pure engine (`lib/undercover/`) working on a whole-room snapshot, saved in one transaction only if the room's `version` has not moved, behind Next.js route handlers.
Context: Owner spec: 3 to 8 phones, server authority, no secret ever sent early, simultaneous taps, phones that lock mid-round. Hosted here by root decision 0069.
Rationale: Eight players voting together would race on row-by-row updates; a version check makes each change replay on fresh data. One load and one commit per action keep the function-to-database round trips to two. Route handlers were asked for by the spec.
Consequences: Every change goes through `mutate()` in `lib/server/undercover.ts`. A tap carries what the player was looking at (`expect`); if the round has moved on, it is ignored. Timers are applied by the first request after the deadline. Realtime only triggers a refetch, with a refresh every 8 s as a net. New dependencies, all named by the spec: `zod`, `lucide-react`, `qrcode.react`.
Alternatives_Rejected: Reusing `games.state` (built for four card seats and bots); Server Actions like the card games (the spec wants an HTTP API); game rules in SQL (untestable with Vitest).
