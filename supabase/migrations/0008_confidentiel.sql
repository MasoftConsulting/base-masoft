-- ============================================================================
-- 0008 : nouveau fonctionnement des accès
--   - tous les membres lisent tous les documents et toutes les solutions ;
--   - sauf les documents marqués « confidentiel », visibles par les seuls admins ;
--   - les groupes d'accès et les attributions par membre sont supprimés.
--
-- À coller dans Supabase > SQL Editor. Peut être relancé sans risque.
-- ============================================================================

alter table basedeconnaissance.documents
  add column if not exists confidentiel boolean not null default false;

-- Un document est lisible par un membre s'il n'est ni confidentiel ni à la corbeille.
create or replace function basedeconnaissance.peut_lire_document(doc_id uuid, doc_dossier text)
returns boolean language sql stable security definer
set search_path = ''
as $$
  select basedeconnaissance.est_admin() or exists (
    select 1 from basedeconnaissance.documents d
    where d.id = doc_id and not d.confidentiel and d.supprime_le is null
  )
$$;

-- Une solution est lisible par tous, tant qu'elle n'est pas à la corbeille.
create or replace function basedeconnaissance.peut_lire_solution(sol_id uuid)
returns boolean language sql stable security definer
set search_path = ''
as $$
  select basedeconnaissance.est_admin() or exists (
    select 1 from basedeconnaissance.solutions s where s.id = sol_id and s.supprime_le is null
  )
$$;

-- Les fichiers (et anciennes versions) d'un document confidentiel suivent la règle du
-- document : la politique « bdc lecture » du bucket vérifie déjà que le document est visible.

-- Suppression des groupes et des attributions
-- (d'abord leurs règles de lecture, qui font référence les unes aux autres)
do $$
declare t text;
begin
  foreach t in array array['groupes', 'groupe_membres', 'acces'] loop
    if to_regclass('basedeconnaissance.' || t) is not null then
      execute format('drop policy if exists "lecture" on basedeconnaissance.%I', t);
    end if;
  end loop;
end $$;
drop function if exists basedeconnaissance.mes_acces();
drop table if exists basedeconnaissance.groupe_membres;
drop table if exists basedeconnaissance.acces;
drop table if exists basedeconnaissance.groupes;

notify pgrst, 'reload schema';
