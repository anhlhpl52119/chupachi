import { type Kysely, sql } from 'kysely';
import type { DB } from 'kysely-codegen';

import { Relationship } from '../../domain/auth/identity';
import { addUpdatedAtTrigger } from '../helpers';

export async function up(db: Kysely<DB>): Promise<void> {
  await db.schema
    .createTable('auth_users')
    .addColumn('id', 'integer', (col) => col.generatedAlwaysAsIdentity().primaryKey())
    .addColumn('phone', 'text', (col) => col.notNull().unique())
    .addColumn('email', 'text', (col) => col.unique())
    .addColumn('password', 'text', (col) => col.notNull())
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('avatar_url', 'text')
    .addColumn('relationship', 'text', (col) => col.notNull())
    .addCheckConstraint(
      'auth_users_relationship_check',
      sql`relationship IN (${sql.lit(Relationship.HUSBAND)}, ${sql.lit(Relationship.WIFE)})`,
    )
    .addCheckConstraint('auth_users_phone_check', sql`phone ~ '^[+][1-9][0-9]{7,14}$'`)
    .addCheckConstraint('auth_users_name_check', sql`length(trim(name)) > 0`)
    .addColumn('role_id', 'integer', (col) =>
      col.notNull().references('roles.id').onDelete('restrict'),
    )
    .addColumn('is_banned', 'boolean', (col) => col.notNull().defaultTo(false))
    .addColumn('created_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addColumn('updated_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .execute();

  await db.schema
    .createIndex('auth_users_role_id_idx')
    .on('auth_users')
    .column('role_id')
    .execute();

  await addUpdatedAtTrigger(db, 'auth_users');
}

export async function down(db: Kysely<DB>): Promise<void> {
  await db.schema.dropTable('auth_users').ifExists().execute();
}
