'use client';
import { createClient } from './supabase/client';
import { BUCKET } from './supabase/config';
import { uploadKey } from './storage-key';
import type { KbEntry } from './types';

/** Envoie un fichier dans Supabase Storage et renvoie son chemin. */
export async function uploadToStorage(file: File): Promise<string> {
  const storagePath = uploadKey(file.name);
  const { error } = await createClient()
    .storage.from(BUCKET)
    .upload(storagePath, file, { contentType: file.type || undefined });
  if (error) throw new Error(`${file.name} : ${error.message}`);
  return storagePath;
}

/** Supprime un fichier envoyé mais jamais enregistré (ajout annulé). */
export async function removeFromStorage(storagePath: string): Promise<void> {
  await createClient().storage.from(BUCKET).remove([storagePath]);
}

export type Proposition = { description: string; source: 'ia' | 'brouillon' };

/** Demande au serveur de lire le fichier et de proposer une description (IA ou brouillon automatique). */
export async function proposeDescription(storagePath: string, filename: string, folder?: string): Promise<Proposition> {
  const r = await fetch('/api/documents/proposer-description', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storagePath, filename, folder }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Proposition impossible');
  return data as Proposition;
}

/** Crée la fiche d'un fichier déjà présent dans Storage (texte extrait côté serveur). */
export async function createDocument(
  file: File,
  storagePath: string,
  meta: { title?: string; description?: string; folder?: string; confidentiel?: boolean } = {},
): Promise<KbEntry> {
  const r = await fetch('/api/documents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storagePath, filename: file.name, size: file.size, ...meta }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${file.name} : ${typeof data.error === 'string' ? data.error : 'enregistrement impossible'}`);
  return data as KbEntry;
}

/** Envoie un fichier dans Supabase Storage puis crée sa fiche. */
export async function uploadDocument(
  file: File,
  meta: { title?: string; description?: string; folder?: string; confidentiel?: boolean } = {},
): Promise<KbEntry> {
  return createDocument(file, await uploadToStorage(file), meta);
}

/** Remplace le fichier d'un document : l'ancien passe dans l'historique des versions. */
export async function replaceDocumentFile(documentId: string, file: File, note: string): Promise<number> {
  const storagePath = await uploadToStorage(file);
  const r = await fetch(`/api/documents/${documentId}/remplacer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storagePath, filename: file.name, size: file.size, note }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Remplacement impossible');
  return data.version as number;
}
