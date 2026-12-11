-- ============================================================================
-- 0007 : favoris (documents et solutions), pour chaque utilisateur
--
-- À coller dans Supabase > SQL Editor. Peut être relancé sans risque.
-- ============================================================================

create table if not exists basedeconnaissance.favoris (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  document_id uuid references basedeconnaissance.documents(id) on delete cascade,
  solution_id uuid references basedeconnaissance.solutions(id) on delete cascade,
  cree_le     timestamptz not null default now(),
  check (num_nonnulls(document_id, solution_id) = 1)
);
create unique index if not exists favoris_document_uq on basedeconnaissance.favoris (user_id, document_id) where document_id is not null;
create unique index if not exists favoris_solution_uq on basedeconnaissance.favoris (user_id, solution_id) where solution_id is not null;

alter table basedeconnaissance.favoris enable row level security;
revoke all on basedeconnaissance.favoris from authenticated, anon;
grant select, insert, delete on basedeconnaissance.favoris to authenticated;
grant all on basedeconnaissance.favoris to service_role;

-- Chacun gère ses propres favoris, uniquement sur ce qu'il a le droit de lire ;
-- l'admin peut les lire tous (tableau de bord).
drop policy if exists "lecture" on basedeconnaissance.favoris;
drop policy if exists "ajout" on basedeconnaissance.favoris;
drop policy if exists "retrait" on basedeconnaissance.favoris;
create policy "lecture" on basedeconnaissance.favoris for select to authenticated
  using (user_id = auth.uid() or basedeconnaissance.est_admin());
create policy "ajout" on basedeconnaissance.favoris for insert to authenticated
  with check (
    user_id = auth.uid() and (
      (document_id is not null and exists (select 1 from basedeconnaissance.documents d where d.id = document_id))
      or (solution_id is not null and basedeconnaissance.peut_lire_solution(solution_id))
    )
  );
create policy "retrait" on basedeconnaissance.favoris for delete to authenticated
  using (user_id = auth.uid());

notify pgrst, 'reload schema';
