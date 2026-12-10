-- ============================================================================
-- 0004 : accès des membres en lecture seule
--
-- • Administrateur : lit, ajoute, modifie et supprime tout (comme avant).
-- • Membre : lit uniquement ce que l'administrateur lui a attribué
--     - un dossier entier (y compris les documents ajoutés plus tard),
--     - un document,
--     - une solution (et les documents liés à cette solution).
--   Aucune modification possible : ajout, modification et suppression sont
--   réservés aux administrateurs, ici dans la base et dans l'application.
--
-- À coller dans Supabase > SQL Editor. Peut être relancé sans risque.
-- ============================================================================

-- Attributions : une ligne = un dossier, un document ou une solution pour un membre
create table if not exists basedeconnaissance.acces (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  dossier     text,
  document_id uuid references basedeconnaissance.documents(id) on delete cascade,
  solution_id uuid references basedeconnaissance.solutions(id) on delete cascade,
  created_at  timestamptz not null default now(),
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  check (num_nonnulls(dossier, document_id, solution_id) = 1)
);
create unique index if not exists acces_dossier_uq  on basedeconnaissance.acces (user_id, dossier)     where dossier is not null;
create unique index if not exists acces_document_uq on basedeconnaissance.acces (user_id, document_id) where document_id is not null;
create unique index if not exists acces_solution_uq on basedeconnaissance.acces (user_id, solution_id) where solution_id is not null;
create index if not exists acces_document_idx on basedeconnaissance.acces (document_id);
create index if not exists acces_solution_idx on basedeconnaissance.acces (solution_id);

-- L'utilisateur connecté peut-il lire ce document ?
create or replace function basedeconnaissance.peut_lire_document(doc_id uuid, doc_dossier text)
returns boolean language sql stable security definer
set search_path = ''
as $$
  select basedeconnaissance.est_admin() or exists (
    select 1 from basedeconnaissance.acces a
    where a.user_id = auth.uid()
      and (a.document_id = doc_id
        or a.dossier = doc_dossier
        or a.solution_id in (select sd.solution_id from basedeconnaissance.solution_documents sd where sd.document_id = doc_id))
  )
$$;

-- L'utilisateur connecté peut-il lire cette solution ?
create or replace function basedeconnaissance.peut_lire_solution(sol_id uuid)
returns boolean language sql stable security definer
set search_path = ''
as $$
  select basedeconnaissance.est_admin() or exists (
    select 1 from basedeconnaissance.acces a where a.user_id = auth.uid() and a.solution_id = sol_id
  )
$$;

revoke execute on function basedeconnaissance.peut_lire_document(uuid, text) from anon, public;
revoke execute on function basedeconnaissance.peut_lire_solution(uuid) from anon, public;
grant execute on function basedeconnaissance.peut_lire_document(uuid, text) to authenticated;
grant execute on function basedeconnaissance.peut_lire_solution(uuid) to authenticated;

-- Droits sur la table des attributions : chacun voit les siennes, l'admin voit tout.
-- Les attributions sont enregistrées par le serveur (clé service_role).
alter table basedeconnaissance.acces enable row level security;
revoke all on basedeconnaissance.acces from authenticated, anon;
grant select on basedeconnaissance.acces to authenticated;
grant all on basedeconnaissance.acces to service_role;
drop policy if exists "lecture" on basedeconnaissance.acces;
create policy "lecture" on basedeconnaissance.acces for select to authenticated
  using (user_id = auth.uid() or basedeconnaissance.est_admin());

-- Lecture filtrée, écriture réservée aux administrateurs
do $$
declare t text;
begin
  foreach t in array array['categories','documents','solutions','solution_documents','document_versions'] loop
    execute format('drop policy if exists "lecture connectes" on basedeconnaissance.%I', t);
    execute format('drop policy if exists "ecriture connectes" on basedeconnaissance.%I', t);
    execute format('drop policy if exists "lecture" on basedeconnaissance.%I', t);
    execute format('drop policy if exists "ecriture admin" on basedeconnaissance.%I', t);
    execute format('create policy "ecriture admin" on basedeconnaissance.%I for all to authenticated '
                   'using (basedeconnaissance.est_admin()) with check (basedeconnaissance.est_admin())', t);
  end loop;
end $$;

create policy "lecture" on basedeconnaissance.categories for select to authenticated
  using (true);
create policy "lecture" on basedeconnaissance.documents for select to authenticated
  using (basedeconnaissance.peut_lire_document(id, dossier));
create policy "lecture" on basedeconnaissance.solutions for select to authenticated
  using (basedeconnaissance.peut_lire_solution(id));
create policy "lecture" on basedeconnaissance.solution_documents for select to authenticated
  using (basedeconnaissance.peut_lire_solution(solution_id));
-- Anciennes versions : visibles si le document l'est
create policy "lecture" on basedeconnaissance.document_versions for select to authenticated
  using (exists (select 1 from basedeconnaissance.documents d where d.id = document_id));

-- Fichiers du bucket : lecture des fichiers des documents visibles, écriture admin
drop policy if exists "bdc lecture connectes" on storage.objects;
drop policy if exists "bdc ajout connectes"   on storage.objects;
drop policy if exists "bdc modif connectes"   on storage.objects;
drop policy if exists "bdc suppr connectes"   on storage.objects;
drop policy if exists "bdc lecture"           on storage.objects;
drop policy if exists "bdc ajout admin"       on storage.objects;
drop policy if exists "bdc modif admin"       on storage.objects;
drop policy if exists "bdc suppr admin"       on storage.objects;

create policy "bdc lecture" on storage.objects for select to authenticated
  using (bucket_id = 'basedeconnaissance' and (
    basedeconnaissance.est_admin()
    or exists (select 1 from basedeconnaissance.documents d where d.storage_path = name)
    or exists (select 1 from basedeconnaissance.document_versions v where v.storage_path = name)
  ));
create policy "bdc ajout admin" on storage.objects for insert to authenticated
  with check (bucket_id = 'basedeconnaissance' and basedeconnaissance.est_admin());
create policy "bdc modif admin" on storage.objects for update to authenticated
  using (bucket_id = 'basedeconnaissance' and basedeconnaissance.est_admin())
  with check (bucket_id = 'basedeconnaissance' and basedeconnaissance.est_admin());
create policy "bdc suppr admin" on storage.objects for delete to authenticated
  using (bucket_id = 'basedeconnaissance' and basedeconnaissance.est_admin());

notify pgrst, 'reload schema';
