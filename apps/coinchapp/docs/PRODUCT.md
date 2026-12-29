# PRODUCT

Status: Living document. Never edit autonomously - confirm with user first.

---

Project_Name: Coinche en ligne
Objective: Permettre de jouer un jeu de cartes (Coinche, la Bouilla, Président à 4, ou la Bataille Corse à 2) dans un navigateur (téléphone, tablette, ou desktop), en ligne avec d'autres joueurs ou contre des bots.
Problem: Les jeux de Coinche existants sont souvent des apps natives ou peu adaptés au jeu rapide entre amis via un simple lien.

Target_Users:
- Joueurs de Coinche occasionnels sur téléphone, tablette, ou navigateur desktop.
- Groupes d'amis qui veulent lancer une partie rapidement via un code de salon.
- Groupes de 3 à 8 personnes réunies (ou en appel) pour une soirée, un téléphone chacun (Undercover).

Core_Features:
- Création/rejoindre une partie via un code de salon (sans compte, pseudo anonyme).
- Sièges vides remplis par des bots (jouable même seul).
- Partie complète : enchères (annonce, coinche, surcoinche), jeu des plis, scoring.
- Règles de Coinche : 32 cartes, ordres/points atout vs non-atout, dix de der, belote, capot.
- Quatre jeux disponibles : Coinche (enchères/plis/atout), la Bouilla (barbu : 6 manches fixes, pénalités cumulées), Président/Trou du cul (combos par rang, révolution, échange forcé, classement cumulé), la Bataille Corse (2 joueurs uniquement : tributs de figures/as, tapes réflexe sur double/sandwich, résolues en comparant le temps de réaction mesuré localement chez chaque joueur, jamais le temps réseau).
- Paramètres de partie : objectif de points, difficulté des bots.
- Synchronisation temps réel entre joueurs.
- Undercover / Mr. White (`/undercover`), jeu de soirée à part des jeux de cartes, de 3 à 8 joueurs, sans bot :
  - Un mot secret chacun ; l'Undercover a un mot proche, Mr. White n'en a pas. Indices, débat, vote, second tour en cas d'égalité, dernière chance de Mr. White.
  - Salon par code, lien ou QR code. Rôles préréglés ou sur mesure, mode mystère, indices à l'oral ou par écrit, votes visibles ou anonymes, chronos, scores.
  - Interface FR / EN / ES par appareil ; langue des mots par salon. Environ 250 paires de mots par langue, plus des paires personnalisées par salon.

Out_Of_Scope:
- Comptes utilisateurs, classement (pour l'instant). Exception limitée : un compteur combiné victoires/défaites, tous les 4 jeux confondus, stocké uniquement en local (`localStorage`, aucun compte ni backend, ne suit pas le joueur entre appareils).
- Spectateurs (sauf Undercover : un retardataire regarde la manche en cours), chat, variantes régionales avancées.
- Annonce manuelle Belote/Rebelote (auto-détectée pour l'instant).

User_Roles:
- Joueur (membre d'une partie, occupe un siège).
- Bot (siège contrôlé par l'IA serveur).
- Undercover : hôte (réglages, lancement, exclusion ; rôle transmissible, ou repris si l'hôte s'absente plus d'une minute), joueur, spectateur.

Success_Criteria:
- Une partie peut être jouée de bout en bout (création -> enchères -> 8 plis -> score -> manche suivante -> fin).
- Les mains des adversaires ne sont jamais visibles côté client.
- Les coups illégaux sont rejetés par le serveur.
- Undercover : personne ne reçoit un mot ou un rôle qu'il ne doit pas connaître, et une manche va au bout même si un téléphone se verrouille.

Constraints:
- Mobile-first, navigateur uniquement. La table de jeu remplit le viewport (téléphone, tablette, desktop) avec la même topologie (HUD en haut, ovale au centre, main en bas) ; les cartes gardent leurs proportions et s'agrandissent avec l'écran.
- Déploiement Git + Vercel, données sur Supabase.

Open_Questions:
- Faut-il l'annonce manuelle Belote/Rebelote et les variantes de règles ?
- Faut-il des comptes pour les statistiques à terme ?
