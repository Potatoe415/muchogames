# 0083 — Undercover: the picture variant is a round of its own

Date: 2026-12-29
Status: Accepted
Decision: `settings.cards = "pictures"` plays other rules on the Undercover table: a player writes a word, everyone gets it but one, each plays two pictures from a hand of six, the word is told, each explains, one vote ends the round.
Context: Owner request. A first version, live for under an hour, dealt a picture in place of the word (look-alike pairs); the owner said it was not the game meant. Rules confirmed by the owner: the writer changes every round, the word is told before the explanations, cards are played one by one over two laps.
Rationale: Rooms, turns, votes, timers, scores and the version-checked save are the same, so the variant adds two phases (`writing`, `explain`) to the engine and keeps its own rules in `lib/undercover/pictures.ts`. Mr. White is drawn when the word is sent, so the writer can never be the one.
Consequences: Role and word are now written after the round is created: `undercover_commit` updates them (`0003_undercover_pictures.sql`). A card played is a row of `undercover_clues` holding a picture id. Fresh hands every round, without the pictures of the round before. After two ties, or no vote, Mr. White wins. The variant has no Undercover role and ignores the word, role and clue settings.
Alternatives_Rejected: A separate game with its own tables (would copy the whole lobby); hands kept and refilled between rounds (more state for little); a word drawn by the app (owner wants a player to write it).
