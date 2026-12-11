-- ============================================================================
-- 0005 : corbeille, journal d'activité, recherches sans résultat,
--        retours sur les solutions, sauvegardes
--
-- À coller dans Supabase > SQL Editor. Peut être relancé sans risque.
-- Ne modifie aucune donnée existante.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Corbeille : un élément supprimé reste 30 jours, restaurable par l'admin
-- ---------------------------------------------------------------------------
alter table basedeconnaissance.documents
  add column if not exists supprime_le  timestamptz,
  add column if not exists supprime_par uuid references auth.users(id) on delete set null;
alter table basedeconnaissance.solutions
  add column if not exists supprime_le  timestamptz,
  add column if not exists supprime_par uuid references auth.users(id) on delete set null;
create index if not exists documents_supprime_idx on basedeconnaissance.documents (supprime_le) where supprime_le is not null;
create index if not exists solutions_supprime_idx on basedeconnaissance.solutions (supprime_le) where supprime_le is not null;

-- Les membres ne voient jamais ce qui est dans la corbeille (l'admin la voit pour pouvoir restaurer)
drop policy if exists "lecture" on basedeconnaissance.documents;
create policy "lecture" on basedeconnaissance.documents for select to authenticated
  using (basedeconnaissance.est_admin()
         or (supprime_le is null and basedeconnaissance.peut_lire_document(id, dossier)));
drop policy if exists "lecture" on basedeconnaissance.solutions;
create policy "lecture" on basedeconnaissance.solutions for select to authenticated
  using (basedeconnaissance.est_admin()
         or (supprime_le is null and basedeconnaissance.peut_lire_solution(id)));

-- ---------------------------------------------------------------------------
-- 2. Journal d'activité : qui a consulté, téléchargé, ajouté, modifié, supprimé
--    Écrit uniquement par le serveur (clé service_role) ; lu par les admins.
-- ---------------------------------------------------------------------------
create table if not exists basedeconnaissance.journal (
  id          bigint generated always as identity primary key,
  cree_le     timestamptz not null default now(),
  user_id     uuid references auth.users(id) on delete set null,
  action      text not null,
  document_id uuid references basedeconnaissance.documents(id) on delete set null,
  solution_id uuid references basedeconnaissance.solutions(id) on delete set null,
  cible_id    uuid,                         -- autre élément concerné (ex. compte utilisateur)
  libelle     text not null default ''      -- titre de l'élément au moment de l'action
);
create index if not exists journal_date_idx on basedeconnaissance.journal (cree_le desc);
create index if not exists journal_user_idx on basedeconnaissance.journal (user_id, cree_le desc);
create index if not exists journal_doc_idx  on basedeconnaissance.journal (document_id, cree_le desc);

alter table basedeconnaissance.journal enable row level security;
revoke all on basedeconnaissance.journal from authenticated, anon;
grant select on basedeconnaissance.journal to authenticated;
grant all on basedeconnaissance.journal to service_role;
drop policy if exists "lecture admin" on basedeconnaissance.journal;
create policy "lecture admin" on basedeconnaissance.journal for select to authenticated
  using (basedeconnaissance.est_admin());

-- ---------------------------------------------------------------------------
-- 3. Recherches sans résultat : ce que les gens cherchent sans le trouver
-- ---------------------------------------------------------------------------
create table if not exists basedeconnaissance.recherches (
  id           bigint generated always as identity primary key,
  cree_le      timestamptz not null default now(),
  user_id      uuid references auth.users(id) on delete set null default auth.uid(),
  requete      text not null check (char_length(requete) between 2 and 200),
  nb_documents int  not null default 0,
  nb_solutions int  not null default 0
);
create index if not exists recherches_date_idx on basedeconnaissance.recherches (cree_le desc);

alter table basedeconnaissance.recherches enable row level security;
revoke all on basedeconnaissance.recherches from authenticated, anon;
grant select, insert, delete on basedeconnaissance.recherches to authenticated;
grant all on basedeconnaissance.recherches to service_role;
drop policy if exists "ajout" on basedeconnaissance.recherches;
drop policy if exists "lecture admin" on basedeconnaissance.recherches;
drop policy if exists "suppression admin" on basedeconnaissance.recherches;
create policy "ajout" on basedeconnaissance.recherches for insert to authenticated
  with check (user_id = auth.uid());
create policy "lecture admin" on basedeconnaissance.recherches for select to authenticated
  using (basedeconnaissance.est_admin());
create policy "suppression admin" on basedeconnaissance.recherches for delete to authenticated
  using (basedeconnaissance.est_admin());

-- ---------------------------------------------------------------------------
-- 4. « Cette solution vous a-t-elle aidé ? » : un avis par personne et par solution
-- ---------------------------------------------------------------------------
create table if not exists basedeconnaissance.retours_solutions (
  solution_id uuid not null references basedeconnaissance.solutions(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  utile       boolean not null,
  cree_le     timestamptz not null default now(),
  primary key (solution_id, user_id)
);

alter table basedeconnaissance.retours_solutions enable row level security;
revoke all on basedeconnaissance.retours_solutions from authenticated, anon;
grant select, insert, update, delete on basedeconnaissance.retours_solutions to authenticated;
grant all on basedeconnaissance.retours_solutions to service_role;
drop policy if exists "lecture" on basedeconnaissance.retours_solutions;
drop policy if exists "avis" on basedeconnaissance.retours_solutions;
create policy "lecture" on basedeconnaissance.retours_solutions for select to authenticated
  using (user_id = auth.uid() or basedeconnaissance.est_admin());
-- Chacun donne son propre avis, uniquement sur une solution qu'il peut lire
create policy "avis" on basedeconnaissance.retours_solutions for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and basedeconnaissance.peut_lire_solution(solution_id));

-- ---------------------------------------------------------------------------
-- 5. Sauvegardes : date de la dernière, pour le rappel
-- ---------------------------------------------------------------------------
create table if not exists basedeconnaissance.sauvegardes (
  id          bigint generated always as identity primary key,
  cree_le     timestamptz not null default now(),
  user_id     uuid references auth.users(id) on delete set null default auth.uid(),
  nb_fichiers int    not null default 0,
  taille      bigint not null default 0
);

alter table basedeconnaissance.sauvegardes enable row level security;
revoke all on basedeconnaissance.sauvegardes from authenticated, anon;
grant select, insert on basedeconnaissance.sauvegardes to authenticated;
grant all on basedeconnaissance.sauvegardes to service_role;
drop policy if exists "admin" on basedeconnaissance.sauvegardes;
create policy "admin" on basedeconnaissance.sauvegardes for all to authenticated
  using (basedeconnaissance.est_admin()) with check (basedeconnaissance.est_admin());

notify pgrst, 'reload schema';
