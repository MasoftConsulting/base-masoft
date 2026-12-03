import { notFound } from 'next/navigation';
import { getSolution, loadCategories, loadEntries } from '@/lib/kb';
import SolutionForm from '@/components/SolutionForm';

export const dynamic = 'force-dynamic';

export default async function EditSolutionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [solution, entries, categories] = await Promise.all([getSolution(id), loadEntries(), loadCategories()]);
  if (!solution) notFound();
  return <SolutionForm entries={entries} categories={categories} solution={solution} />;
}
