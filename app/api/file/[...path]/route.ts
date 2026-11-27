import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { mimeFromExt } from '@/lib/mime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function resolvePath(segs: string[]): string | null {
  const rel = decodeURIComponent(segs.join('/'));

  if (rel.startsWith('custom/')) {
    // Fichier uploadé : dans <projet>/data/custom/
    const root = path.join(process.cwd(), 'data', 'custom');
    const abs = path.resolve(root, rel.slice('custom/'.length));
    if (!abs.startsWith(root + path.sep)) return null;
    return abs;
  }

  // Fichier Excel original : dans KB_ROOT
  const root = path.resolve(
    process.env.KB_ROOT ?? 'C:\\Users\\BOSS\\MASOFT\\Michel AMADOS - Base de connaissance',
  );
  const abs = path.resolve(root, rel);
  if (!abs.startsWith(root + path.sep)) return null;
  return abs;
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: segs } = await params;
  const abs = resolvePath(segs);
  if (!abs) return new Response('Forbidden', { status: 403 });

  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(abs);
  } catch {
    return new Response('Not found', { status: 404 });
  }
  if (!stat.isFile()) return new Response('Not found', { status: 404 });

  const ext = path.extname(abs).slice(1).toLowerCase();
  const mime = mimeFromExt(ext);
  const filename = path.basename(abs);
  const url = new URL(req.url);
  const disposition = url.searchParams.get('download') === '1' ? 'attachment' : 'inline';

  const range = req.headers.get('range');
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      const start = m[1] ? parseInt(m[1], 10) : 0;
      const end = m[2]
        ? parseInt(m[2], 10)
        : Math.min(start + 1024 * 1024, stat.size - 1);
      if (start >= stat.size) {
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${stat.size}` },
        });
      }
      const stream = fs.createReadStream(abs, { start, end });
      return new Response(Readable.toWeb(stream) as ReadableStream, {
        status: 206,
        headers: {
          'Content-Type': mime,
          'Content-Length': String(end - start + 1),
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(filename)}`,
          'Cache-Control': 'private, max-age=3600',
        },
      });
    }
  }

  const stream = fs.createReadStream(abs);
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      'Content-Type': mime,
      'Content-Length': String(stat.size),
      'Accept-Ranges': 'bytes',
      'Content-Disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(filename)}`,
      'Cache-Control': 'private, max-age=3600',
    },
  });
}