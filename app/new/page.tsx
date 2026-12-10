import { loadCategories, loadEntries, loadSolutions } from '@/lib/kb';
import SolutionForm from '@/components/SolutionForm';
import { pageAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function NewSolutionPage() {
  await pageAdmin();
  const [entries, categories, solutions] = await Promise.all([loadEntries(), loadCategories(), loadSolutions()]);
  return <SolutionForm entries={entries} categories={categories} solutions={solutions} />;
}
