import { loadKb, loadSolutions } from '@/lib/kb';
import SolutionsClient from './client'; // On importe le fichier créé à l'étape 1

export const dynamic = 'force-dynamic';

export default function SolutionsPage() {
  // On récupère les données sur le serveur
  const entries = loadKb().entries;
  const solutions = loadSolutions();
  
  // On les envoie à l'interface (le composant client)
  return <SolutionsClient solutions={solutions} entries={entries} />;
}