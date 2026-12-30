import { randomUUID } from 'node:crypto';

import type { ModelMessage, UIMessage } from 'ai';
import { type Kysely, sql } from 'kysely';
import type { DB, Json } from 'kysely-codegen';

export const CONVERSATION_TTL = 24 * 60 * 60;
export const MAX_CONVERSATION_BYTES = 1024 * 1024;
export const MAX_TURNS = 50;

type Pending = { token: string; message: string };
export type Conversation = { model: ModelMessage[]; display: UIMessage[]; pending?: Pending };

export class ConversationRepository {
  constructor(private readonly db: Kysely<DB>) {}

  private key(userId: number, id: string) {
    return `agent:conversation:${userId}:${id}`;
  }

  async create(userId: number) {
    const id = randomUUID();
    await this.db
      .insertInto('cache')
      .values({
        key: this.key(userId, id),
        value: sql<Json>`'{"model":[],"display":[]}'::jsonb`,
        expires_at: sql<Date>`NOW() + make_interval(secs => ${CONVERSATION_TTL})`,
      })
      .execute();
    return id;
  }

  async get(userId: number, id: string): Promise<Conversation | null> {
    const row = await this.db
      .selectFrom('cache')
      .select('value')
      .where('key', '=', this.key(userId, id))
      .where('expires_at', '>', sql<Date>`NOW()`)
      .executeTakeFirst();
    return row ? (row.value as unknown as Conversation) : null;
  }

  // The pending marker is never automatically reclaimed. A process can die after
  // a tool write, so reclaiming a stale lease could repeat that write. Expiry or
  // explicit creation of a new conversation is the only recovery.
  async claim(userId: number, id: string, message: string) {
    const token = randomUUID();
    const pending = JSON.stringify({ token, message });
    const result = await sql<{ value: Conversation }>`
      UPDATE cache SET value = jsonb_set(value, '{pending}', ${pending}::jsonb)
      WHERE key = ${this.key(userId, id)} AND expires_at > NOW() AND NOT (value ? 'pending')
        AND jsonb_array_length(value->'display') < ${MAX_TURNS * 2}
      RETURNING value
    `.execute(this.db);
    const conversation = result.rows[0]?.value;
    return conversation ? { token, conversation } : null;
  }

  async complete(userId: number, id: string, token: string, conversation: Conversation) {
    const value = JSON.stringify(conversation);
    if (Buffer.byteLength(value) > MAX_CONVERSATION_BYTES) return false;

    const result = await sql<{ key: string }>`
      UPDATE cache SET value = ${value}::jsonb,
        expires_at = NOW() + make_interval(secs => ${CONVERSATION_TTL})
      WHERE key = ${this.key(userId, id)} AND expires_at > NOW()
        AND value->'pending'->>'token' = ${token}
      RETURNING key
    `.execute(this.db);
    return result.rows.length === 1;
  }
}
