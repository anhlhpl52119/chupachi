import type { Kysely } from 'kysely';
import type { DB } from 'kysely-codegen';

import conf from '../../config/index.js';
import { createDatabase } from '../connection.js';

/** Development-only provisioning. Existing accounts, including passwords, are never changed. */
export async function seedTransaction(db: Kysely<DB>): Promise<void> {
  if (conf.isProdEnvironment) {
    throw new Error('Development account provisioning is disabled in production');
  }

  await db
    .insertInto('transaction_labels')
    .values([
      { name: 'Lương' },
      { name: 'Thưởng' },
      { name: 'Bán hàng' },
      { name: 'Tiền điện' },
      { name: 'Tiền nước' },
      { name: 'Ăn uống' },
      { name: 'Tiền học phí' },
      { name: 'Tiết kiệm' },
      { name: 'Đầu tư' },
      { name: 'Cho vay' },
    ])
    .onConflict((conflict) => conflict.column('name').doNothing())
    .execute();

  console.log('Development transaction provisioning complete');
}

if (import.meta.main) {
  const db = createDatabase();
  try {
    await seedTransaction(db);
  } finally {
    await db.destroy();
  }
}
