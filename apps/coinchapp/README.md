# Coinche en ligne

Jeu de Coinche (belote contrée à 4) jouable dans le navigateur, mobile-first.
Parties en ligne via un code de salon, sièges vides remplis par des bots.

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind CSS 4
- Supabase (Postgres + Realtime + auth anonyme)
- Déploiement Vercel

## Architecture

- `lib/coinche/` : moteur de règles **pur** et testé (cartes, distribution,
  enchères, plis, scoring, bots, vue expurgée). Aucune dépendance framework.
- `lib/server/` : Server Actions autoritaires. L'état complet (mains cachées)
  vit dans Supabase et n'est jamais envoyé au client : chaque joueur ne reçoit
  qu'une vue expurgée (`redact`).
- `lib/client/` : hook Realtime qui rafraîchit la vue à chaque changement.
- `app/`, `components/` : UI (accueil, lobby, table de jeu).
- `supabase/migrations/` : schéma SQL + RLS.

## Démarrage

Voir `docs/RUNBOOK.md` pour l'installation, les variables d'environnement,
les tests et le déploiement.

```
npm install
npm test
npm run dev
```

## Undercover / Mr. White

Party game for 3 to 8 phones, at `/undercover` (FR / EN / ES).

- `lib/undercover/`: pure rules engine, redacted view, Zod schemas, texts, tests.
- `lib/server/undercover.ts` + `app/api/undercover/`: route handlers, the only
  way to read or write a room. A client never receives a word or a role it
  should not know.
- `lib/client/undercover/`, `components/undercover/`, `app/undercover/`: UI.

**Env vars** (names only, values in Vercel): `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and optionally
`CRON_SECRET`.

**Supabase**: enable *Anonymous sign-ins* (Authentication, Providers) and the
`pg_cron` extension, run `supabase/migrations/0002_undercover.sql`, then
`supabase/seed_undercover.sql`. Realtime must allow public channels (default).

**Vercel**: root directory `apps/coinchapp`; a push on `main` deploys. The
database deletes rooms idle for 24 h by itself every hour. To do it over HTTP:
`GET /api/undercover/cron/cleanup` with `Authorization: Bearer <CRON_SECRET>`.
