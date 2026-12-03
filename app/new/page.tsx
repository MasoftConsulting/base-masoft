import { loadCategories, loadEntries } from '@/lib/kb';
import SolutionForm from '@/components/SolutionForm';

export const dynamic = 'force-dynamic';

export default async function NewSolutionPage() {
  const [entries, categories] = await Promise.all([loadEntries(), loadCategories()]);
  return <SolutionForm entries={entries} categories={categories} />;
}
