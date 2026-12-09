-- =====================================================================
-- Versions des documents : remplacer un fichier en gardant l'historique
-- Idempotent : peut être rejoué sans casse.
-- =====================================================================

-- Version courante du fichier, portée par le document
alter table basedeconnaissance.documents
  add column if not exists version        int         not null default 1,
  add column if not exists fichier_maj_le timestamptz,
  add column if not exists fichier_maj_par uuid references auth.users(id) on delete set null,
  add column if not exists note_version   text        not null default '';

update basedeconnaissance.documents
set fichier_maj_le = coalesce(date_fichier, created_at)
where fichier_maj_le is null;

alter table basedeconnaissance.documents
  alter column fichier_maj_le set default now(),
  alter column fichier_maj_le set not null;

-- Anciennes versions (le fichier reste dans le bucket, à son ancien chemin)
create table if not exists basedeconnaissance.document_versions (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid not null references basedeconnaissance.documents(id) on delete cascade,
  numero       int  not null,
  nom_fichier  text not null,
  extension    text not null default '',
  type         text not null default 'unknown',
  storage_path text not null,
  taille       bigint,
  mime_type    text,
  note         text not null default '',
  mise_en_ligne_le  timestamptz not null,               -- date où cette version était devenue la version courante
  mise_en_ligne_par uuid references auth.users(id) on delete set null,
  archivee_le  timestamptz not null default now(),      -- date où elle a été remplacée
  archivee_par uuid references auth.users(id) on delete set null default auth.uid(),
  unique (document_id, numero)
);

create index if not exists document_versions_doc_idx
  on basedeconnaissance.document_versions (document_id, numero desc);

-- Remplacement atomique : archive la version courante puis installe le nouveau fichier.
-- security invoker : la RLS de l'utilisateur connecté s'applique.
create or replace function basedeconnaissance.remplacer_fichier(
  p_document_id  uuid,
  p_nom_fichier  text,
  p_extension    text,
  p_type         text,
  p_storage_path text,
  p_taille       bigint,
  p_mime_type    text,
  p_contenu      text,
  p_note         text default ''
) returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  d basedeconnaissance.documents%rowtype;
begin
  select * into d from basedeconnaissance.documents where id = p_document_id for update;
  if not found then
    raise exception 'Document introuvable' using errcode = 'P0002';
  end if;

  insert into basedeconnaissance.document_versions
    (document_id, numero, nom_fichier, extension, type, storage_path, taille, mime_type,
     note, mise_en_ligne_le, mise_en_ligne_par)
  values
    (d.id, d.version, d.nom_fichier, d.extension, d.type, d.storage_path, d.taille, d.mime_type,
     d.note_version, d.fichier_maj_le, coalesce(d.fichier_maj_par, d.created_by));

  update basedeconnaissance.documents set
    nom_fichier     = p_nom_fichier,
    extension       = p_extension,
    type            = p_type,
    storage_path    = p_storage_path,
    taille          = p_taille,
    mime_type       = p_mime_type,
    contenu         = coalesce(p_contenu, ''),
    note_version    = coalesce(p_note, ''),
    version         = d.version + 1,
    fichier_maj_le  = now(),
    fichier_maj_par = auth.uid()
  where id = d.id;

  return d.version + 1;
end $$;

-- Droits (mêmes règles que les autres tables : réservé aux utilisateurs connectés)
grant select, insert, update, delete on basedeconnaissance.document_versions to authenticated;
grant all on basedeconnaissance.document_versions to service_role;
grant execute on function basedeconnaissance.remplacer_fichier(uuid, text, text, text, text, bigint, text, text, text) to authenticated;
revoke execute on function basedeconnaissance.remplacer_fichier(uuid, text, text, text, text, bigint, text, text, text) from anon, public;

alter table basedeconnaissance.document_versions enable row level security;
drop policy if exists "lecture connectes" on basedeconnaissance.document_versions;
drop policy if exists "ecriture connectes" on basedeconnaissance.document_versions;
create policy "lecture connectes" on basedeconnaissance.document_versions for select to authenticated using (true);
create policy "ecriture connectes" on basedeconnaissance.document_versions for all to authenticated using (true) with check (true);

notify pgrst, 'reload schema';
