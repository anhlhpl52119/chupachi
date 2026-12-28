import { type Kysely, sql } from 'kysely';
import type { DB } from 'kysely-codegen';

import type { CreateBody } from './schema';

interface LedgerRow {
  id: number;
  name: string;
  type: CreateBody['type'];
  unit: CreateBody['unit'];
  balance: string;
  createdAt: string;
  updatedAt: string;
}

export class LedgerRepository {
  constructor(private readonly db: Kysely<DB>) {}
  async list(id?: number) {
    return (
      await sql<LedgerRow>`SELECT l.id, l.name, l.type, l.unit,
      trim_scale(l.balance)::text AS balance,
      l.created_at AS "createdAt", l.updated_at AS "updatedAt"
      FROM ledgers l
      WHERE (${id ?? null}::integer IS NULL OR l.id = ${id ?? null}::integer)
      ORDER BY l.id`.execute(this.db)
    ).rows;
  }
  async create(body: CreateBody) {
    const result = await sql<{
      id: number;
    }>`INSERT INTO ledgers (name,type,unit) VALUES (${body.name},${body.type},${body.unit}) RETURNING id`.execute(
      this.db,
    );
    return (await this.list(result.rows[0]!.id))[0]!;
  }
  async update(id: number, name: string) {
    const result = await sql`UPDATE ledgers SET name=${name} WHERE id=${id} RETURNING id`.execute(
      this.db,
    );
    return result.rows.length ? (await this.list(id))[0] : undefined;
  }
  async remove(id: number) {
    return (
      (await sql`DELETE FROM ledgers WHERE id=${id} RETURNING id`.execute(this.db)).rows.length > 0
    );
  }
}
