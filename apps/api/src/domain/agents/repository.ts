import { randomUUID } from 'node:crypto';

import type { ModelMessage, UIMessage } from 'ai';
import { type Kysely, sql } from 'kysely';
import type { DB, Json } from 'kysely-codegen';

import type { CacheService } from '../../plugins/cache';

export const CONVERSATION_TTL = 24 * 60 * 60;
export const MAX_CONVERSATION_BYTES = 1024 * 1024;
export const MAX_TURNS = 50;

type Pending = { token: string; message: string };
export type Conversation = { model: ModelMessage[]; display: UIMessage[]; pending?: Pending };

export class ConversationRepository {
  constructor(
    private readonly db: Kysely<DB>,
    private readonly cache: CacheService,
  ) {}

  private key(userId: number, id: string) {
    return `agent:conversation:${userId}:${id}`;
  }

  async create(userId: number) {
    const id = randomUUID();
    await this.cache.set(this.key(userId, id), { model: [], display: [] }, CONVERSATION_TTL);
    return id;
  }

  async get(userId: number, id: string): Promise<Conversation | null> {
    return this.cache.get<Conversation>(this.key(userId, id));
  }

  // The pending marker is never automatically reclaimed. A process can die after
  // a tool write, so reclaiming a stale lease could repeat that write. Expiry or
  // explicit creation of a new conversation is the only recovery.
  async claim(userId: number, id: string, message: string) {
    const token = randomUUID();
    const pending = JSON.stringify({ token, message });
    const result = await this.db
      .updateTable('cache')
      .set({ value: sql<Json>`jsonb_set(value, '{pending}', ${pending}::jsonb)` })
      .where('key', '=', this.key(userId, id))
      .where('expires_at', '>', sql<Date>`NOW()`)
      .where(sql<boolean>`NOT (value ? 'pending')`)
      .where(sql<number>`jsonb_array_length(value->'display')`, '<', MAX_TURNS * 2)
      .returning('value')
      .executeTakeFirst();
    const conversation = result?.value as Conversation | undefined;
    return conversation ? { token, conversation } : null;
  }

  async complete(userId: number, id: string, token: string, conversation: Conversation) {
    const value = JSON.stringify(conversation);
    if (Buffer.byteLength(value) > MAX_CONVERSATION_BYTES) return false;

    const result = await this.db
      .updateTable('cache')
      .set({
        value: sql<Json>`${value}::jsonb`,
        expires_at: sql<Date>`NOW() + make_interval(secs => ${CONVERSATION_TTL})`,
      })
      .where('key', '=', this.key(userId, id))
      .where('expires_at', '>', sql<Date>`NOW()`)
      .where(sql<string>`value->'pending'->>'token'`, '=', token)
      .returning('key')
      .executeTakeFirst();
    return !!result;
  }
}
