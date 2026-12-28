import { type Kysely } from 'kysely';
import type { DB } from 'kysely-codegen';

export async function up(db: Kysely<DB>): Promise<void> {
  await db.schema
    .createTable('transaction_label_links')
    .addColumn('transaction_id', 'integer', (col) =>
      col.notNull().references('transactions.id').onDelete('cascade'),
    )
    .addColumn('label_id', 'integer', (col) =>
      col.notNull().references('transaction_labels.id').onDelete('cascade'),
    )
    .addPrimaryKeyConstraint('transaction_label_links_pkey', ['transaction_id', 'label_id'])
    .execute();
  await db.schema
    .createIndex('transaction_label_links_label_idx')
    .on('transaction_label_links')
    .columns(['label_id', 'transaction_id'])
    .execute();
}

export async function down(db: Kysely<DB>): Promise<void> {
  await db.schema.dropTable('transaction_label_links').execute();
}
