import { type Kysely, sql } from 'kysely';
import type { DB } from 'kysely-codegen';

import { addUpdatedAtTrigger } from '../helpers';

export async function up(db: Kysely<DB>): Promise<void> {
  await db.schema
    .createTable('transactions')
    .addColumn('id', 'integer', (col) => col.generatedAlwaysAsIdentity().primaryKey())
    .addColumn('user_id', 'integer', (col) =>
      col.notNull().references('auth_users.id').onDelete('restrict'),
    )
    .addColumn('type', 'text', (col) => col.notNull())
    .addColumn('amount', 'bigint', (col) => col.notNull())
    .addColumn('ledger_id', 'integer')
    .addColumn('unit', 'text')
    .addColumn('quantity', 'numeric', (col) => col.notNull().defaultTo(0))
    .addColumn('transaction_date', 'date', (col) => col.notNull())
    .addColumn('note', 'text')
    .addColumn('created_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addColumn('updated_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addCheckConstraint('transactions_type_check', sql`type IN ('income', 'outcome')`)
    .addCheckConstraint('transactions_amount_check', sql`amount > 0`)
    .addCheckConstraint(
      'transaction_ledger_fields',
      sql`
      (ledger_id IS NULL AND unit IS NULL AND quantity = 0) OR
      (ledger_id IS NOT NULL AND unit IS NOT NULL AND quantity > 0 AND quantity < 1000000000000000000000000 AND scale(quantity) <= 8)
    `,
    )
    .addForeignKeyConstraint(
      'transaction_ledger_unit_fk',
      ['ledger_id', 'unit'],
      'ledgers',
      ['id', 'unit'],
      (cb) => cb.onDelete('restrict'),
    )
    .execute();

  await db.schema
    .createIndex('transactions_ledger_idx')
    .on('transactions')
    .column('ledger_id')
    .execute();
  await db.schema
    .createIndex('transactions_date_idx')
    .on('transactions')
    .columns(['transaction_date', 'id'])
    .execute();
  await db.schema
    .createIndex('transactions_user_date_idx')
    .on('transactions')
    .columns(['user_id', 'transaction_date'])
    .execute();

  await addUpdatedAtTrigger(db, 'transactions');
}

export async function down(db: Kysely<DB>): Promise<void> {
  await db.schema.dropTable('transactions').execute();
}
