import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';

export type Role = 'admin' | 'membre';

export interface Profil {
  userId: string;
  email: string;
  nom: string;
  role: Role;
}

/** Utilisateur connecté et son profil (null si non connecté). */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: p } = await supabase
    .from('profils')
    .select('email, nom, role')
    .eq('user_id', data.user.id)
    .maybeSingle();
  const profil: Profil = {
    userId: data.user.id,
    email: p?.email || data.user.email || '',
    nom: p?.nom ?? '',
    role: (p?.role as Role) ?? 'membre',
  };
  return { supabase, user: data.user, profil };
});

/** Pages d'ajout et de modification : les membres (lecture seule) sont renvoyés à l'accueil. */
export async function pageAdmin() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (s.profil.role !== 'admin') redirect('/');
  return s;
}

export const estAdmin = async () => (await getSession())?.profil.role === 'admin';

/** Lève une réponse 401/403 si l'utilisateur n'est pas administrateur. */
export async function requireAdmin() {
  const s = await getSession();
  if (!s) throw new Response('Non authentifié', { status: 401 });
  if (s.profil.role !== 'admin') throw Response.json({ error: 'Réservé aux administrateurs' }, { status: 403 });
  return s;
}

/** Mot de passe temporaire lisible, ex. « Masc-7kq4-Rz9m ». */
export function motDePasseTemporaire() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const s = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  return `Masc-${s.slice(0, 4)}-${s.slice(4)}`;
}
