-- =====================================================================
-- Profils utilisateurs et rôles (admin / membre)
-- Idempotent : peut être rejoué sans casse.
-- =====================================================================

create table if not exists basedeconnaissance.profils (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  nom        text not null default '',
  role       text not null default 'membre' check (role in ('admin', 'membre')),
  created_at timestamptz not null default now()
);

-- Profil créé automatiquement pour chaque nouveau compte
create or replace function basedeconnaissance.creer_profil()
returns trigger language plpgsql security definer
set search_path = ''
as $$
begin
  insert into basedeconnaissance.profils (user_id, email, nom)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data->>'nom', ''))
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists bdc_creer_profil on auth.users;
create trigger bdc_creer_profil after insert on auth.users
  for each row execute function basedeconnaissance.creer_profil();

-- Garde l'email du profil à jour
create or replace function basedeconnaissance.maj_email_profil()
returns trigger language plpgsql security definer
set search_path = ''
as $$
begin
  update basedeconnaissance.profils set email = coalesce(new.email, '') where user_id = new.id;
  return new;
end $$;

drop trigger if exists bdc_maj_email_profil on auth.users;
create trigger bdc_maj_email_profil after update of email on auth.users
  for each row execute function basedeconnaissance.maj_email_profil();

-- Comptes déjà existants : profils créés, et ils deviennent administrateurs
-- (au moment de cette migration, seul le compte du responsable existe).
insert into basedeconnaissance.profils (user_id, email, role)
select id, coalesce(email, ''), 'admin' from auth.users
on conflict (user_id) do nothing;

-- L'utilisateur connecté est-il administrateur ?
create or replace function basedeconnaissance.est_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from basedeconnaissance.profils where user_id = auth.uid() and role = 'admin'
  )
$$;

-- Droits : tout le monde lit les profils ; chacun ne modifie que son nom.
-- Création, rôles et suppression passent par le serveur (clé service_role).
alter table basedeconnaissance.profils enable row level security;

revoke all on basedeconnaissance.profils from authenticated, anon;
grant select on basedeconnaissance.profils to authenticated;
grant update (nom) on basedeconnaissance.profils to authenticated;
grant all on basedeconnaissance.profils to service_role;
grant execute on function basedeconnaissance.est_admin() to authenticated;

drop policy if exists "lecture connectes" on basedeconnaissance.profils;
drop policy if exists "modif son nom" on basedeconnaissance.profils;
create policy "lecture connectes" on basedeconnaissance.profils for select to authenticated using (true);
create policy "modif son nom" on basedeconnaissance.profils for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

notify pgrst, 'reload schema';
