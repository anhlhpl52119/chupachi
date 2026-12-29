import { type Kysely, sql } from 'kysely';
import type { DB } from 'kysely-codegen';

export async function up(db: Kysely<DB>): Promise<void> {
  await db.schema
    .createTable('ledger_transactions')
    .addColumn('id', 'integer', (col) => col.generatedAlwaysAsIdentity().primaryKey())
    .addColumn('ledger_id', 'integer', (col) =>
      col.notNull().references('ledgers.id').onDelete('restrict'),
    )
    .addColumn('transaction_id', 'integer', (col) =>
      col.notNull().unique().references('transactions.id').onDelete('restrict'),
    )
    .addColumn('quantity', sql`numeric(32, 8)`, (col) => col.notNull())
    .addColumn('is_opening', 'boolean', (col) => col.notNull().defaultTo(false))
    .addCheckConstraint(
      'ledger_transactions_quantity_check',
      sql`quantity > 0 AND quantity <> 'NaN'::numeric`,
    )
    .execute();

  await db.schema
    .createIndex('ledger_transactions_ledger_idx')
    .on('ledger_transactions')
    .columns(['ledger_id', 'id'])
    .execute();

  await db.schema
    .createIndex('ledger_transactions_one_opening')
    .on('ledger_transactions')
    .column('ledger_id')
    .unique()
    .where(sql`is_opening`, '=', true)
    .execute();
}

export async function down(db: Kysely<DB>): Promise<void> {
  // Earlier development schemas ran this migration before seed state existed.

  await db.schema.dropTable('ledger_transactions').execute();
}
