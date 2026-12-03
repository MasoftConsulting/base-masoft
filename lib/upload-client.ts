'use client';
import { createClient } from './supabase/client';
import { BUCKET } from './supabase/config';
import { uploadKey } from './storage-key';
import type { KbEntry } from './types';

/** Envoie un fichier dans Supabase Storage puis crée sa fiche (texte extrait côté serveur). */
export async function uploadDocument(
  file: File,
  meta: { title?: string; description?: string; folder?: string } = {},
): Promise<KbEntry> {
  const supabase = createClient();
  const storagePath = uploadKey(file.name);
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, file, { contentType: file.type || undefined });
  if (error) throw new Error(`${file.name} : ${error.message}`);

  const r = await fetch('/api/documents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storagePath, filename: file.name, size: file.size, ...meta }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${file.name} : ${typeof data.error === 'string' ? data.error : 'enregistrement impossible'}`);
  return data as KbEntry;
}
