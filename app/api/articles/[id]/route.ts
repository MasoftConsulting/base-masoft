import fs from 'node:fs';
import path from 'node:path';

export const runtime = 'nodejs';
const FILE = path.join(process.cwd(), 'data', 'articles.json');
const load = (): any[] =>
  fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [];
const save = (a: any[]) => fs.writeFileSync(FILE, JSON.stringify(a, null, 2));

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await req.json();
  const all = load();
  const i = all.findIndex((a) => a.id === id);
  if (i < 0) return new Response('Not found', { status: 404 });
  all[i] = { ...all[i], ...body, updatedAt: new Date().toISOString() };
  save(all);
  return Response.json(all[i]);
}

export async function DELETE(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  save(load().filter((a) => a.id !== id));
  return new Response(null, { status: 204 });
}