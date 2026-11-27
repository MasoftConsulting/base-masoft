import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const runtime = 'nodejs';

const CUSTOM_DIR = path.join(process.cwd(), 'data', 'custom');
const MAX_SIZE = 200 * 1024 * 1024;

export async function POST(req: Request) {
  const form = await req.formData();
  const files = form.getAll('files').filter((f): f is File => f instanceof File);
  if (!files.length) return Response.json({ error: 'Aucun fichier' }, { status: 400 });

  fs.mkdirSync(CUSTOM_DIR, { recursive: true });
  const saved = [];

  for (const file of files) {
    if (file.size > MAX_SIZE) {
      return Response.json({ error: `${file.name} dépasse 200 Mo` }, { status: 413 });
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const safe = file.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w.\-]+/g, '_');
    const id = crypto.randomBytes(6).toString('hex');
    const filename = `${id}-${safe}`;
    fs.writeFileSync(path.join(CUSTOM_DIR, filename), buf);
    saved.push({
      id,
      filename,
      originalName: file.name,
      size: buf.length,
      relativePath: `custom/${filename}`,
    });
  }
  return Response.json({ files: saved });
}