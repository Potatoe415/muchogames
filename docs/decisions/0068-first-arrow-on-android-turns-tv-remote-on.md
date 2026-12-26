# 0068 — The first arrow key on an Android device turns the TV remote on

Date: 2026-12-26
Status: Accepted
Decision: In `public/shared/js/tv-remote.js`, a real arrow key pressed outside a field on an Android device sets `html.tv`, unless the player chose `?tv=0`.
Context: TV Bro and most browsers installed on an Android TV send a tablet's or a PC's user agent, so the remote stayed off. Fixed first in TTCF alone, then asked by the owner for every game.
Rationale: A phone or tablet has no arrow keys, so the key itself tells a remote. One place serves the 28 games that load the script.
Consequences: An Android tablet with a keyboard gets the TV mode at its first arrow (`?tv=0` turns it off). `html.tv` can appear after load. The first arrow only wakes the remote, except on a board that handles its own arrows. Synthetic key events never wake it (Space Cadet's touch buttons). The hub and the games without the script (Coinche and its sisters, Esquisse, Game Boy, Pictionary, Pigeon Pigeon, Taboo, Tranquil) are not covered.
Alternatives_Rejected: Matching TV Bro's user agent (nothing in it names a TV); turning the TV mode on for every Android device (phones would get it).
