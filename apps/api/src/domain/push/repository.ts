import { sql, type Kysely } from 'kysely';
import type { DB } from 'kysely-codegen';

import type { Subscription } from './schema';

export class PushRepository {
  constructor(private readonly db: Kysely<DB>) {}

  async save(userId: number, subscription: Subscription) {
    const row = await this.db
      .insertInto('push_subscriptions')
      .values({
        endpoint: subscription.endpoint,
        user_id: userId,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
      })
      .onConflict((conflict) =>
        conflict
          .column('endpoint')
          .doUpdateSet({
            p256dh: subscription.keys.p256dh,
            auth: subscription.keys.auth,
            updated_at: sql<Date>`now()`,
          })
          .where('push_subscriptions.user_id', '=', userId),
      )
      .returning('endpoint')
      .executeTakeFirst();
    return !!row;
  }

  async find(userId: number, endpoint: string) {
    return this.db
      .selectFrom('push_subscriptions')
      .select(['endpoint', 'p256dh', 'auth'])
      .where('user_id', '=', userId)
      .where('endpoint', '=', endpoint)
      .executeTakeFirst();
  }

  async remove(userId: number, endpoint: string) {
    await this.db
      .deleteFrom('push_subscriptions')
      .where('user_id', '=', userId)
      .where('endpoint', '=', endpoint)
      .execute();
  }

  async removeExpired(userId: number, record: { endpoint: string; p256dh: string; auth: string }) {
    await this.db
      .deleteFrom('push_subscriptions')
      .where('user_id', '=', userId)
      .where('endpoint', '=', record.endpoint)
      .where('p256dh', '=', record.p256dh)
      .where('auth', '=', record.auth)
      .execute();
  }
}
