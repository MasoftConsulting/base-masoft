import { loadKb } from '@/lib/kb';
import BrowseClient from './client'; // On importe le fichier créé à l'étape 1

export const dynamic = 'force-dynamic';

export default function BrowsePage() {
  // On récupère les données sur le serveur
  const entries = loadKb().entries;
  
  // On les envoie à l'interface (le composant client)
  return <BrowseClient entries={entries} />;
}