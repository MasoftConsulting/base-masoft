import { execSync } from 'node:child_process';

export const runtime = 'nodejs';

export async function POST() {
  try {
    const out = execSync('npm run index', { cwd: process.cwd(), encoding: 'utf-8' });
    return Response.json({ ok: true, out });
  } catch (e: any) {
    return Response.json({ error: e.message, stderr: e.stderr, stdout: e.stdout }, { status: 500 });
  }
}