import 'server-only';
import { createClient } from './supabase/server';

export type Role = 'admin' | 'membre';

export interface Profil {
  userId: string;
  email: string;
  nom: string;
  role: Role;
}

/** Utilisateur connecté et son profil (null si non connecté). */
export async function getSession() {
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
}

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
