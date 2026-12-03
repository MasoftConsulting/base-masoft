import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { SCHEMA, SUPABASE_URL } from './config';

/**
 * Client « service_role » : contourne la RLS. Uniquement côté serveur,
 * et uniquement après avoir vérifié que l'utilisateur est administrateur.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY manquante : ajoutez-la aux variables d'environnement (Vercel > Settings > Environment Variables) puis redéployez.",
    );
  }
  return createClient(SUPABASE_URL, key, {
    db: { schema: SCHEMA },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
