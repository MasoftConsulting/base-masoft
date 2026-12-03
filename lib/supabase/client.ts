import { createBrowserClient } from '@supabase/ssr';
import { SCHEMA, SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

/** Client Supabase côté navigateur (session via cookies). */
export function createClient() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY, { db: { schema: SCHEMA } });
}
