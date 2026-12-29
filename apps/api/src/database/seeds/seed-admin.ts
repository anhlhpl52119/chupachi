import type { Kysely } from 'kysely';
import type { DB } from 'kysely-codegen';

import conf from '../../config/index.js';
import { Relationship } from '../../domain/auth/identity.js';
import { hashPassword } from '../../utils/password.js';
import { createDatabase } from '../connection.js';

/** Development-only provisioning. Existing accounts, including passwords, are never changed. */
export async function seedAdmin(db: Kysely<DB>): Promise<void> {
  if (conf.isProdEnvironment) {
    throw new Error('Development account provisioning is disabled in production');
  }

  const adminRole = await db
    .selectFrom('roles')
    .select('id')
    .where('slug', '=', 'admin')
    .executeTakeFirstOrThrow(() => new Error('Role "admin" not found — run the ACL seed first'));
  const users = [
    {
      phone: '+84399652119',
      name: 'Hùng Anh',
      relationship: Relationship.HUSBAND,
      email: 'anhlhpl52119@gmail.com',
    },
    {
      phone: '+84348006764',
      name: 'Kim Anh',
      relationship: Relationship.WIFE,
      email: 'anhvtka@gmail.com',
    },
  ];
  for (const user of users) {
    const exists = await db
      .selectFrom('auth_users')
      .select('id')
      .where('phone', '=', user.phone)
      .executeTakeFirst();
    if (exists) continue;

    await db
      .insertInto('auth_users')
      .values({
        ...user,
        avatar_url: `https://api.dicebear.com/9.x/identicon/svg?seed=${crypto.randomUUID()}`,
        password: await hashPassword(conf.seed.adminPassword),
        role_id: adminRole.id,
      })
      .onConflict((oc) => oc.column('phone').doNothing())
      .execute();
  }
  console.log('Development account provisioning complete');
}

if (import.meta.main) {
  const db = createDatabase();
  try {
    await seedAdmin(db);
  } finally {
    await db.destroy();
  }
}
