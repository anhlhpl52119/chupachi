import { type Kysely, sql, type Transaction } from 'kysely';
import type { DB } from 'kysely-codegen';

import type { UpdateBody } from './schema';

type Executor = Kysely<DB> | Transaction<DB>;
export interface RecordRow {
  id: number;
  userId: number;
  type: 'income' | 'outcome';
  amount: string;
  ledgerId: number | null;
  unit: 'CASH' | 'GOLD' | null;
  quantity: string | null;
  transactionDate: string;
  note: string | null;
  labelIds: number[];
  createdAt: string;
  updatedAt: string;
}
export class TransactionRepository {
  constructor(private readonly db: Kysely<DB>) {}
  private record(id: number, db: Executor = this.db) {
    return sql<RecordRow>`SELECT t.id, t.user_id AS "userId", t.type, t.amount::text AS amount,
      t.transaction_date::text AS "transactionDate", t.note,
      ARRAY(SELECT l.label_id FROM transaction_label_links l WHERE l.transaction_id = t.id ORDER BY l.label_id) AS "labelIds",
      t.ledger_id AS "ledgerId", t.unit, CASE WHEN t.ledger_id IS NULL THEN NULL ELSE t.quantity::text END AS quantity,
      t.created_at AS "createdAt", t.updated_at AS "updatedAt" FROM transactions t WHERE t.id = ${id}`
      .execute(db)
      .then((r) => r.rows[0]);
  }
  async list(query: { from?: string; to?: string; userId?: number; labelIds: number[] }) {
    const filtered = sql`SELECT t.* FROM transactions t
      WHERE t.transaction_date >= COALESCE(${query.from ?? null}::date, date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)
      AND t.transaction_date <= COALESCE(${query.to ?? null}::date, (date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh') + interval '1 month - 1 day')::date)
      AND (${query.userId ?? null}::integer IS NULL OR t.user_id = ${query.userId ?? null})
      AND NOT EXISTS (SELECT 1 FROM unnest(${query.labelIds}::integer[]) AS wanted(id) WHERE NOT EXISTS
        (SELECT 1 FROM transaction_label_links l WHERE l.transaction_id = t.id AND l.label_id = wanted.id))`;
    return this.db
      .transaction()
      .setIsolationLevel('repeatable read')
      .execute(async (trx) => {
        const items =
          await sql<RecordRow>`SELECT t.id, t.user_id AS "userId", t.type, t.amount::text AS amount,
      t.transaction_date::text AS "transactionDate", t.note,
      ARRAY(SELECT l.label_id FROM transaction_label_links l WHERE l.transaction_id = t.id ORDER BY l.label_id) AS "labelIds",
      t.ledger_id AS "ledgerId", t.unit, CASE WHEN t.ledger_id IS NULL THEN NULL ELSE t.quantity::text END AS quantity,
      t.created_at AS "createdAt", t.updated_at AS "updatedAt" FROM (${filtered}) t ORDER BY t.transaction_date DESC, t.id DESC`.execute(
            trx,
          );
        const totals = await sql<{ income: string; outcome: string; balance: string }>`SELECT
      COALESCE(sum(amount) FILTER (WHERE type = 'income'), 0)::text AS income,
      COALESCE(sum(amount) FILTER (WHERE type = 'outcome'), 0)::text AS outcome,
      (COALESCE(sum(amount) FILTER (WHERE type = 'income'), 0) - COALESCE(sum(amount) FILTER (WHERE type = 'outcome'), 0))::text AS balance
      FROM (${filtered}) t`.execute(trx);
        return { items: items.rows, totals: totals.rows[0] };
      });
  }
  async save(body: UpdateBody, id?: number) {
    return this.db.transaction().execute(async (trx) => {
      const result =
        id === undefined
          ? await sql<{
              id: number;
            }>`INSERT INTO transactions (user_id,type,amount,transaction_date,note,ledger_id,unit,quantity) VALUES (${body.userId},${body.type},${body.amount}::bigint,${body.transactionDate}::date,${body.note},${body.ledgerId ?? null},${body.unit ?? null},${body.quantity ?? '0'}::numeric) RETURNING id`.execute(
              trx,
            )
          : await sql<{
              id: number;
            }>`UPDATE transactions SET user_id=${body.userId},type=${body.type},amount=${body.amount}::bigint,transaction_date=${body.transactionDate}::date,note=${body.note},ledger_id=${body.ledgerId ?? null},unit=${body.unit ?? null},quantity=${body.quantity ?? '0'}::numeric WHERE id=${id} RETURNING id`.execute(
              trx,
            );
      const saved = result.rows[0];
      if (!saved) return undefined;

      await sql`DELETE FROM transaction_label_links WHERE transaction_id=${saved.id}`.execute(trx);
      if (body.labelIds.length)
        await sql`INSERT INTO transaction_label_links (transaction_id,label_id) SELECT ${saved.id}, unnest(${body.labelIds}::integer[])`.execute(
          trx,
        );

      return this.record(saved.id, trx);
    });
  }
  async remove(id: number) {
    return (
      (await sql`DELETE FROM transactions WHERE id=${id} RETURNING id`.execute(this.db)).rows
        .length > 0
    );
  }
  async labels() {
    return (
      await sql<{
        id: number;
        name: string;
      }>`SELECT id,name FROM transaction_labels ORDER BY id`.execute(this.db)
    ).rows;
  }
  async addLabel(name: string) {
    return (
      await sql<{
        id: number;
        name: string;
      }>`INSERT INTO transaction_labels (name) VALUES (${name}) RETURNING id,name`.execute(this.db)
    ).rows[0];
  }
  async removeLabel(id: number) {
    return (
      (await sql`DELETE FROM transaction_labels WHERE id=${id} RETURNING id`.execute(this.db)).rows
        .length > 0
    );
  }
  async users() {
    return (
      await sql<{
        id: number;
        name: string;
      }>`SELECT id,name FROM auth_users WHERE NOT is_banned ORDER BY id`.execute(this.db)
    ).rows;
  }
}
