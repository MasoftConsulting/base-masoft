-- =====================================================================
-- Base de connaissance MASOFT — schéma « basedeconnaissance »
-- Idempotent : peut être rejoué sans casse.
-- =====================================================================

create schema if not exists basedeconnaissance;

-- ---------------------------------------------------------------------
-- Catégories de diagnostics (Authentification, Scan, Impression…)
-- ---------------------------------------------------------------------
create table if not exists basedeconnaissance.categories (
  nom        text primary key,
  ordre      int  not null default 100,
  created_at timestamptz not null default now()
);

insert into basedeconnaissance.categories (nom, ordre) values
  ('Authentification', 10), ('Scan', 20), ('Impression', 30), ('Sécurité', 40),
  ('Cloud', 50), ('Réseau', 60), ('Matériel', 70), ('Commercial', 80), ('Divers', 999)
on conflict (nom) do nothing;

-- ---------------------------------------------------------------------
-- Vecteur de recherche plein texte (fonction IMMUTABLE requise par une
-- colonne générée : array_to_string seul ne l'est pas)
-- ---------------------------------------------------------------------
create or replace function basedeconnaissance.vecteur_recherche(
  titre text, tags text[], description text, contenu text
) returns tsvector
language sql immutable parallel safe
set search_path = ''
as $$
  select setweight(to_tsvector('french'::regconfig, coalesce(titre, '')), 'A') ||
         setweight(to_tsvector('french'::regconfig, coalesce(array_to_string(tags, ' '), '')), 'B') ||
         setweight(to_tsvector('french'::regconfig, coalesce(description, '')), 'B') ||
         setweight(to_tsvector('french'::regconfig, left(coalesce(contenu, ''), 100000)), 'C')
$$;

-- ---------------------------------------------------------------------
-- Documents : un fichier stocké dans le bucket « basedeconnaissance »
-- ---------------------------------------------------------------------
create table if not exists basedeconnaissance.documents (
  id            uuid primary key default gen_random_uuid(),
  titre         text not null,
  nom_fichier   text not null,                 -- nom d'origine, avec accents
  extension     text not null default '',
  type          text not null default 'unknown'
                check (type in ('pdf','docx','xlsx','html','png','jpg','mp4','zip','txt','unknown')),
  dossier       text not null default 'Racine',
  chemin_origine text unique,                  -- ex. « Guide/USER GUIDE.pdf » (import initial)
  storage_path  text not null unique,          -- clé dans le bucket (ASCII uniquement)
  taille        bigint,
  mime_type     text,
  description   text not null default '',
  tags          text[] not null default '{}',
  contenu       text not null default '',      -- texte extrait (PDF / DOCX), pour la recherche
  source        text not null default 'upload' check (source in ('import','upload')),
  date_fichier  timestamptz,                   -- date de création d'origine du fichier
  recherche     tsvector generated always as (
                  basedeconnaissance.vecteur_recherche(titre, tags, description, contenu)
                ) stored,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by    uuid references auth.users(id) on delete set null default auth.uid()
);

create index if not exists documents_dossier_idx   on basedeconnaissance.documents (dossier);
create index if not exists documents_tags_idx      on basedeconnaissance.documents using gin (tags);
create index if not exists documents_recherche_idx on basedeconnaissance.documents using gin (recherche);

-- ---------------------------------------------------------------------
-- Solutions (diagnostics) : symptôme → étapes de résolution
-- ---------------------------------------------------------------------
create table if not exists basedeconnaissance.solutions (
  id          uuid primary key default gen_random_uuid(),
  code        text unique,                     -- identifiant lisible des fiches importées (ex. « relogin »)
  symptome    text not null check (char_length(symptome) >= 3),
  categorie   text not null default 'Divers'
              references basedeconnaissance.categories(nom) on update cascade,
  mots_cles   text[] not null default '{}',
  etapes      text[] not null default '{}' check (cardinality(etapes) >= 1),
  source      text not null default 'user' check (source in ('seed','user')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by  uuid references auth.users(id) on delete set null default auth.uid()
);

create index if not exists solutions_categorie_idx on basedeconnaissance.solutions (categorie);

-- ---------------------------------------------------------------------
-- Liaison solutions ↔ documents
-- ---------------------------------------------------------------------
create table if not exists basedeconnaissance.solution_documents (
  solution_id uuid not null references basedeconnaissance.solutions(id) on delete cascade,
  document_id uuid not null references basedeconnaissance.documents(id) on delete cascade,
  ordre       int  not null default 0,
  primary key (solution_id, document_id)
);

create index if not exists solution_documents_doc_idx on basedeconnaissance.solution_documents (document_id);

-- ---------------------------------------------------------------------
-- updated_at / updated_by automatiques
-- ---------------------------------------------------------------------
create or replace function basedeconnaissance.touch_updated()
returns trigger language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end $$;

drop trigger if exists documents_touch on basedeconnaissance.documents;
create trigger documents_touch before update on basedeconnaissance.documents
  for each row execute function basedeconnaissance.touch_updated();

drop trigger if exists solutions_touch on basedeconnaissance.solutions;
create trigger solutions_touch before update on basedeconnaissance.solutions
  for each row execute function basedeconnaissance.touch_updated();

-- ---------------------------------------------------------------------
-- Droits : uniquement les utilisateurs connectés (pas d'accès anonyme)
-- ---------------------------------------------------------------------
grant usage on schema basedeconnaissance to authenticated, service_role;
grant all on all tables    in schema basedeconnaissance to service_role;
grant all on all sequences in schema basedeconnaissance to service_role;
grant select, insert, update, delete on all tables in schema basedeconnaissance to authenticated;
revoke all on schema basedeconnaissance from anon;
alter default privileges in schema basedeconnaissance grant all on tables to service_role;
alter default privileges in schema basedeconnaissance grant select, insert, update, delete on tables to authenticated;

alter table basedeconnaissance.categories         enable row level security;
alter table basedeconnaissance.documents          enable row level security;
alter table basedeconnaissance.solutions          enable row level security;
alter table basedeconnaissance.solution_documents enable row level security;

do $$
declare t text;
begin
  foreach t in array array['categories','documents','solutions','solution_documents'] loop
    execute format('drop policy if exists "lecture connectes" on basedeconnaissance.%I', t);
    execute format('drop policy if exists "ecriture connectes" on basedeconnaissance.%I', t);
    execute format('create policy "lecture connectes" on basedeconnaissance.%I for select to authenticated using (true)', t);
    execute format('create policy "ecriture connectes" on basedeconnaissance.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Stockage des fichiers : bucket privé « basedeconnaissance »
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('basedeconnaissance', 'basedeconnaissance', false, null)  -- limite = limite globale du projet
on conflict (id) do update set public = false;

drop policy if exists "bdc lecture connectes"  on storage.objects;
drop policy if exists "bdc ajout connectes"    on storage.objects;
drop policy if exists "bdc modif connectes"    on storage.objects;
drop policy if exists "bdc suppr connectes"    on storage.objects;

create policy "bdc lecture connectes" on storage.objects for select to authenticated
  using (bucket_id = 'basedeconnaissance');
create policy "bdc ajout connectes" on storage.objects for insert to authenticated
  with check (bucket_id = 'basedeconnaissance');
create policy "bdc modif connectes" on storage.objects for update to authenticated
  using (bucket_id = 'basedeconnaissance') with check (bucket_id = 'basedeconnaissance');
create policy "bdc suppr connectes" on storage.objects for delete to authenticated
  using (bucket_id = 'basedeconnaissance');

-- Recharge le cache de PostgREST
notify pgrst, 'reload schema';
