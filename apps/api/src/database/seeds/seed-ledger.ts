import type { Kysely } from 'kysely';
import type { DB } from 'kysely-codegen';

import conf from '../../config/index.js';
import { createDatabase } from '../connection.js';

/** Development-only provisioning. Existing accounts, including passwords, are never changed. */
export async function seedLedger(db: Kysely<DB>): Promise<void> {
  if (conf.isProdEnvironment) {
    throw new Error('Development account provisioning is disabled in production');
  }

  await db
    .insertInto('ledgers')
    .values([
      { name: 'Vàng', type: 'investment', unit: 'GOLD' },
      {
        name: 'Gửi Timo',
        type: 'saving',
        unit: 'CASH',
        notes: 'gửi timo ngày 20',
      },
    ])
    .execute();

  console.log('Development ledger provisioning complete');
}

if (import.meta.main) {
  const db = createDatabase();
  try {
    await seedLedger(db);
  } finally {
    await db.destroy();
  }
}
