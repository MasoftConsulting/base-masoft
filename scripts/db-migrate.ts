/**
 * Applique les migrations SQL de supabase/migrations/ sur la base Supabase.
 * Usage : npm run db:migrate
 * Nécessite SUPABASE_DB_URL dans .env.local (Dashboard > Connect > Session pooler).
 */
import fs from 'node:fs';
import path from 'node:path';
import { config } from 'dotenv';
import { Client } from 'pg';

config({ path: '.env.local' });

const DIR = path.join(process.cwd(), 'supabase', 'migrations');

async function main() {
  const url = process.env.SUPABASE_DB_URL;
  if (!url) {
    console.error('❌ SUPABASE_DB_URL manquant dans .env.local');
    process.exit(1);
  }

  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();

  await client.query(`
    create schema if not exists basedeconnaissance;
    create table if not exists basedeconnaissance._migrations (
      nom text primary key,
      appliquee_le timestamptz not null default now()
    );
    revoke all on basedeconnaissance._migrations from anon, authenticated;
  `);

  const done = new Set(
    (await client.query<{ nom: string }>('select nom from basedeconnaissance._migrations')).rows.map((r) => r.nom),
  );

  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    if (done.has(f)) {
      console.log(`⏭️  ${f} (déjà appliquée)`);
      continue;
    }
    const sql = fs.readFileSync(path.join(DIR, f), 'utf8');
    try {
      await client.query('begin');
      await client.query(sql);
      await client.query('insert into basedeconnaissance._migrations (nom) values ($1)', [f]);
      await client.query('commit');
      console.log(`✅ ${f}`);
    } catch (e: any) {
      await client.query('rollback');
      console.error(`❌ ${f} : ${e.message}`);
      process.exit(1);
    }
  }

  await client.end();
  console.log('Migrations à jour.');
}

main();
