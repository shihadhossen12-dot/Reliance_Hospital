import app from '../server.ts';
import { ensureEnterpriseSeeded } from '../src/db/seed-md.ts';

let ready: Promise<void> | null = null;

export default async function handler(req: any, res: any) {
  if (!ready) {
    ready = ensureEnterpriseSeeded().catch((err) => {
      console.error('Seed failed:', err);
      ready = null;
    });
  }
  await ready;
  return (app as any)(req, res);
}
