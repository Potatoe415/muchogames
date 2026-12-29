# 0069 — Undercover lives inside `apps/coinchapp`

Date: 2026-12-29
Status: Accepted
Decision: The party game Undercover / Mr. White is a route of `apps/coinchapp` (`/undercover`), on the shared Supabase project, listed in the hub as an `external` game.
Context: The owner gave a full spec (Next.js App Router, React, Tailwind, Zod, Supabase) and asked for it playable at once, in the hub's list, deployed on `main`.
Rationale: coinchapp already is that stack, deployed, with its keys, anonymous sign-in and coin spending in place. A new Vercel project would have needed the owner to enter secrets first.
Consequences: Undercover ships with coinchapp (same build, same domain). Its tables carry the `undercover_` prefix. A room costs one coin, whatever the number of rounds; the profile counts it as started, never won or lost.
Alternatives_Rejected: A new `apps/undercover` project (new secrets, domain and Vercel setup before anyone can play); a vanilla game in `public/games/` (the spec asks for Next.js, and the hub is close to its 12 functions limit).
