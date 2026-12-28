import { type Kysely, sql } from 'kysely';
import type { DB } from 'kysely-codegen';

// The original migration name is retained for migration history ordering.
// This development-schema split requires a fresh database when previously applied.
export async function up(db: Kysely<DB>): Promise<void> {
  await db.schema
    .createTable('transaction_labels')
    .addColumn('id', 'integer', (col) => col.generatedAlwaysAsIdentity().primaryKey())
    .addColumn('name', 'text', (col) => col.notNull().unique())
    .addCheckConstraint('transaction_labels_name_check', sql`length(trim(name)) > 0`)
    .execute();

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
    ])
    .execute();
}

export async function down(db: Kysely<DB>): Promise<void> {
  await db.schema.dropTable('transaction_labels').execute();
}
