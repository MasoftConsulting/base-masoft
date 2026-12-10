import { notFound } from 'next/navigation';
import { getSolution, loadCategories, loadEntries, loadSolutions } from '@/lib/kb';
import SolutionForm from '@/components/SolutionForm';
import { pageAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function EditSolutionPage({ params }: { params: Promise<{ id: string }> }) {
  await pageAdmin();
  const { id } = await params;
  const [solution, entries, categories, solutions] = await Promise.all([getSolution(id), loadEntries(), loadCategories(), loadSolutions()]);
  if (!solution) notFound();
  return <SolutionForm entries={entries} categories={categories} solutions={solutions} solution={solution} />;
}
