-- ============================================================================
-- 0006 : groupes d'accès
--
-- Un groupe (ex. « Techniciens ») a des membres et des accès (dossiers,
-- documents, solutions). Un membre lit ses accès personnels + ceux de ses groupes.
--
-- À coller dans Supabase > SQL Editor. Peut être relancé sans risque.
-- Les accès personnels déjà attribués sont conservés tels quels.
-- ============================================================================

create table if not exists basedeconnaissance.groupes (
  id          uuid primary key default gen_random_uuid(),
  nom         text not null check (char_length(trim(nom)) between 1 and 80),
  description text not null default '',
  created_at  timestamptz not null default now(),
  created_by  uuid references auth.users(id) on delete set null default auth.uid()
);
create unique index if not exists groupes_nom_uq on basedeconnaissance.groupes (lower(trim(nom)));

create table if not exists basedeconnaissance.groupe_membres (
  groupe_id uuid not null references basedeconnaissance.groupes(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  ajoute_le timestamptz not null default now(),
  primary key (groupe_id, user_id)
);
create index if not exists groupe_membres_user_idx on basedeconnaissance.groupe_membres (user_id);

-- Une attribution appartient soit à un membre, soit à un groupe
alter table basedeconnaissance.acces
  add column if not exists groupe_id uuid references basedeconnaissance.groupes(id) on delete cascade;
alter table basedeconnaissance.acces alter column user_id drop not null;
alter table basedeconnaissance.acces drop constraint if exists acces_proprietaire_chk;
alter table basedeconnaissance.acces add constraint acces_proprietaire_chk
  check (num_nonnulls(user_id, groupe_id) = 1);
create unique index if not exists acces_g_dossier_uq  on basedeconnaissance.acces (groupe_id, dossier)     where groupe_id is not null and dossier is not null;
create unique index if not exists acces_g_document_uq on basedeconnaissance.acces (groupe_id, document_id) where groupe_id is not null and document_id is not null;
create unique index if not exists acces_g_solution_uq on basedeconnaissance.acces (groupe_id, solution_id) where groupe_id is not null and solution_id is not null;
create index if not exists acces_groupe_idx on basedeconnaissance.acces (groupe_id);

-- Attributions qui concernent l'utilisateur connecté : les siennes + celles de ses groupes
create or replace function basedeconnaissance.mes_acces()
returns setof basedeconnaissance.acces language sql stable security definer
set search_path = ''
as $$
  select a.* from basedeconnaissance.acces a
  where a.user_id = auth.uid()
     or a.groupe_id in (select gm.groupe_id from basedeconnaissance.groupe_membres gm where gm.user_id = auth.uid())
$$;
revoke execute on function basedeconnaissance.mes_acces() from anon, public;
grant execute on function basedeconnaissance.mes_acces() to authenticated;

create or replace function basedeconnaissance.peut_lire_document(doc_id uuid, doc_dossier text)
returns boolean language sql stable security definer
set search_path = ''
as $$
  select basedeconnaissance.est_admin() or exists (
    select 1 from basedeconnaissance.mes_acces() a
    where a.document_id = doc_id
       or a.dossier = doc_dossier
       or a.solution_id in (select sd.solution_id from basedeconnaissance.solution_documents sd where sd.document_id = doc_id)
  )
$$;

create or replace function basedeconnaissance.peut_lire_solution(sol_id uuid)
returns boolean language sql stable security definer
set search_path = ''
as $$
  select basedeconnaissance.est_admin() or exists (
    select 1 from basedeconnaissance.mes_acces() a where a.solution_id = sol_id
  )
$$;

-- Droits : lecture par l'admin (et par chacun pour ses propres groupes) ; écriture par le serveur
alter table basedeconnaissance.groupes enable row level security;
alter table basedeconnaissance.groupe_membres enable row level security;
revoke all on basedeconnaissance.groupes, basedeconnaissance.groupe_membres from authenticated, anon;
grant select on basedeconnaissance.groupes, basedeconnaissance.groupe_membres to authenticated;
grant all on basedeconnaissance.groupes, basedeconnaissance.groupe_membres to service_role;

drop policy if exists "lecture" on basedeconnaissance.groupe_membres;
create policy "lecture" on basedeconnaissance.groupe_membres for select to authenticated
  using (user_id = auth.uid() or basedeconnaissance.est_admin());
drop policy if exists "lecture" on basedeconnaissance.groupes;
create policy "lecture" on basedeconnaissance.groupes for select to authenticated
  using (basedeconnaissance.est_admin()
         or id in (select gm.groupe_id from basedeconnaissance.groupe_membres gm where gm.user_id = auth.uid()));

drop policy if exists "lecture" on basedeconnaissance.acces;
create policy "lecture" on basedeconnaissance.acces for select to authenticated
  using (basedeconnaissance.est_admin()
         or user_id = auth.uid()
         or groupe_id in (select gm.groupe_id from basedeconnaissance.groupe_membres gm where gm.user_id = auth.uid()));

notify pgrst, 'reload schema';
