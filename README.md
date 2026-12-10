# Base de connaissance MASOFT

Application web interne pour retrouver en quelques secondes un document (guides, procédures, catalogues…) ou la solution à un problème de support.

- **Next.js 15** (App Router) · React 19 · TypeScript · Tailwind
- **Supabase** : base Postgres (schéma `basedeconnaissance`), Storage (bucket privé `basedeconnaissance`), Auth (email / mot de passe)

## Installation

Prérequis : Node.js 20 ou supérieur.

```bash
git clone <url-du-depot>
cd base-masoft
npm install
cp .env.example .env.local   # puis renseigner les valeurs
npm run dev                  # http://localhost:3000
```

Il n'y a pas d'inscription publique. Un **administrateur** crée les comptes depuis l'appli (menu du compte > **Utilisateurs**) : un mot de passe temporaire est généré, à transmettre à la personne, qui le change ensuite dans **Mon compte**. Le premier administrateur est créé par la migration `0002_profils.sql` (tous les comptes existants à ce moment deviennent admin). En cas d'oubli, un administrateur génère un nouveau mot de passe temporaire depuis la page Utilisateurs.

## Variables d'environnement

| Variable | Usage |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé publique (anon / publishable) |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé secrète, serveur uniquement : page Utilisateurs et script d'import |
| `ANTHROPIC_API_KEY` | Clé API Claude, serveur uniquement : à l'ajout d'un document, l'IA le lit et propose une description (sans clé, la saisie reste manuelle) |
| `SUPABASE_DB_URL` | Chaîne Postgres (Session pooler) : migrations uniquement |
| `KB_ROOT` | Dossier local des fichiers d'origine : import initial uniquement |

## Base de données

Les migrations SQL sont dans [`supabase/migrations/`](supabase/migrations/). Les coller dans le **SQL Editor** de Supabase, ou, si `SUPABASE_DB_URL` est renseignée :

```bash
npm run db:migrate   # applique les migrations non encore jouées
```

**Une seule fois par projet Supabase** : Dashboard > Project Settings > Data API > *Exposed schemas* → ajouter `basedeconnaissance`.

| Table | Contenu |
|---|---|
| `documents` | Fiche d'un fichier : titre, dossier, description, tags, texte extrait (recherche), chemin dans Storage |
| `solutions` | Diagnostic : symptôme, catégorie, mots-clés, étapes |
| `solution_documents` | Documents liés à une solution |
| `categories` | Catégories de diagnostics |
| `profils` | Nom et rôle (`admin` / `membre`) de chaque utilisateur |

Toutes les tables sont protégées par RLS : seuls les utilisateurs connectés y ont accès.

## Import de l'ancienne base locale

```bash
npm run db:import
```

Le script envoie dans Supabase les fichiers listés dans `index base de connaissance.xlsx` (lus depuis `KB_ROOT`), le dossier `data/custom/`, les corrections de `data/overrides.json` et les solutions de `data/solutions.base.json` / `data/articles.json`. Il peut être relancé sans créer de doublons.

## Structure

```
app/            pages (accueil, documents, diagnostics, fiche /f/[id], ajout, login) et routes API
components/     composants d'interface
lib/            accès Supabase, recherche (Fuse.js), extraction de texte (PDF / Word)
scripts/        migrations et import
supabase/       migrations SQL
```
