import { type Kysely, sql } from 'kysely';
import type { DB } from 'kysely-codegen';

import { addUpdatedAtTrigger } from '../helpers';

export async function up(db: Kysely<DB>): Promise<void> {
  await db.schema
    .createTable('ledgers')
    .addColumn('id', 'integer', (col) => col.generatedAlwaysAsIdentity().primaryKey())
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('type', 'text', (col) => col.notNull())
    .addColumn('unit', 'text', (col) => col.notNull())
    .addColumn('balance', 'numeric', (col) => col.notNull().defaultTo(0))
    .addColumn('created_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addColumn('updated_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addCheckConstraint('ledgers_name_check', sql`length(trim(name)) > 0`)
    .addCheckConstraint(
      'ledgers_type_check',
      sql`type IN ('investment', 'saving', 'lending', 'borrowing')`,
    )
    .addCheckConstraint('ledgers_unit_check', sql`unit IN ('CASH', 'GOLD')`)
    .addCheckConstraint(
      'ledgers_balance_check',
      sql`balance > '-Infinity'::numeric AND balance < 'Infinity'::numeric`,
    )
    .addUniqueConstraint('ledgers_id_unit_key', ['id', 'unit'])
    .execute();

  await addUpdatedAtTrigger(db, 'ledgers');
}

export async function down(db: Kysely<DB>): Promise<void> {
  await db.schema.dropTable('ledgers').execute();
}
