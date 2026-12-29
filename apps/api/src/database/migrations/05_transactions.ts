import { type Kysely, sql } from 'kysely';
import type { DB } from 'kysely-codegen';

import { addUpdatedAtTrigger } from '../helpers';

export async function up(db: Kysely<DB>): Promise<void> {
  await db.schema
    .createTable('transaction_labels')
    .addColumn('id', 'integer', (col) => col.generatedAlwaysAsIdentity().primaryKey())
    .addColumn('name', 'text', (col) => col.notNull().unique())
    .addCheckConstraint('transaction_labels_name_check', sql`length(trim(name)) > 0`)
    .execute();

  await db.schema
    .createTable('transactions')
    .addColumn('id', 'integer', (col) => col.generatedAlwaysAsIdentity().primaryKey())
    .addColumn('user_id', 'integer', (col) =>
      col.notNull().references('auth_users.id').onDelete('restrict'),
    )
    .addColumn('type', 'text', (col) => col.notNull())
    .addColumn('amount', 'bigint', (col) => col.notNull())
    .addColumn('transaction_date', 'date', (col) => col.notNull())
    .addColumn('note', 'text')
    .addColumn('created_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addColumn('updated_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addCheckConstraint('transactions_type_check', sql`type IN ('income', 'outcome')`)

    .addCheckConstraint('transactions_amount_check', sql`amount >= 0`)
    .execute();

  await addUpdatedAtTrigger(db, 'transactions');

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
  await db.schema.dropTable('transactions').execute();
  await db.schema.dropTable('transaction_labels').execute();
}
