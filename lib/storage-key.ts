/** Clé de stockage ASCII sûre (Supabase Storage refuse les accents et caractères spéciaux). */
export function safeKey(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w.\-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

/** Chemin de stockage d'un nouveau fichier envoyé depuis l'appli. */
export function uploadKey(filename: string): string {
  const rand = Math.random().toString(16).slice(2, 12).padEnd(10, '0');
  return `uploads/${new Date().getFullYear()}/${rand}-${safeKey(filename) || 'fichier'}`;
}
