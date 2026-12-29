import { type Kysely, sql, type Transaction } from 'kysely';
import type { DB } from 'kysely-codegen';

import type { UpdateTransaction } from './types';

type Executor = Kysely<DB> | Transaction<DB>;

type TransactionFilter = {
  from?: string;
  to?: string;
  userId?: number;
  labelIds: number[];
  id?: number;
};

class TransactionRepository {
  constructor(private readonly db: Kysely<DB>) {}

  private filteredTransactions(db: Executor, filter: TransactionFilter) {
    let query = db.selectFrom('transactions as t').selectAll('t');

    if (filter.id == null) {
      query = query
        .where(
          't.transaction_date',
          '>=',
          filter.from
            ? sql<Date>`${filter.from}::date`
            : sql<Date>`date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::date`,
        )
        .where(
          't.transaction_date',
          '<=',
          filter.to
            ? sql<Date>`${filter.to}::date`
            : sql<Date>`(date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh') + interval '1 month - 1 day')::date`,
        );
    }

    if (filter.userId != null) {
      query = query.where('t.user_id', '=', filter.userId);
    }

    if (filter.id != null) {
      query = query.where('t.id', '=', filter.id);
    }

    if (filter.labelIds.length > 0) {
      query = query.where('t.id', 'in', (eb) =>
        eb
          .selectFrom('transaction_label_links as l')
          .select('l.transaction_id')
          .where('l.label_id', '=', sql<number>`any(${filter.labelIds}::integer[])`)
          .groupBy('l.transaction_id')
          .having((eb) => eb.fn.count('l.label_id'), '=', new Set(filter.labelIds).size),
      );
    }

    return query;
  }

  private transactionRows(db: Executor, filter: TransactionFilter) {
    return db
      .selectFrom(this.filteredTransactions(db, filter).as('t'))
      .leftJoin('ledger_transactions as m', 'm.transaction_id', 't.id')
      .leftJoin('ledgers as ledger', 'ledger.id', 'm.ledger_id')
      .select((eb) => [
        't.id',
        't.user_id as userId',
        't.type',
        sql<string>`${eb.ref('t.amount')}::text`.as('amount'),
        sql<string>`${eb.ref('t.transaction_date')}::text`.as('transactionDate'),
        't.note',
        sql<number[]>`array(${eb
          .selectFrom('transaction_label_links as l')
          .select('l.label_id')
          .whereRef('l.transaction_id', '=', 't.id')
          .orderBy('l.label_id')})`.as('labelIds'),
        'm.ledger_id as ledgerId',
        'ledger.unit',
        sql<string | null>`trim_scale(${eb.ref('m.quantity')})::text`.as('quantity'),
        't.created_at as createdAt',
        't.updated_at as updatedAt',
      ]);
  }

  private getTransactionById(id: number, db: Executor = this.db) {
    // Unlike list, fetching a saved transaction is not limited to the current month.
    return this.transactionRows(db, { id, labelIds: [] }).executeTakeFirst();
  }

  public async listTransactions(query: {
    from?: string;
    to?: string;
    userId?: number;
    labelIds: number[];
  }) {
    return this.db
      .transaction()
      .setIsolationLevel('repeatable read')
      .execute(async (trx) => {
        const items = await this.transactionRows(trx, query)
          .orderBy('t.transaction_date', 'desc')
          .orderBy('t.id', 'desc')
          .execute();

        const totals = await trx
          .selectFrom(this.filteredTransactions(trx, query).as('t'))
          .select((eb) => {
            const income = eb.fn.coalesce(
              eb.fn.sum<string>('t.amount').filterWhere('t.type', '=', 'income'),
              eb.val(0),
            );
            const outcome = eb.fn.coalesce(
              eb.fn.sum<string>('t.amount').filterWhere('t.type', '=', 'outcome'),
              eb.val(0),
            );
            return [
              sql<string>`${income}::text`.as('income'),
              sql<string>`${outcome}::text`.as('outcome'),
              sql<string>`(${income} - ${outcome})::text`.as('balance'),
            ];
          })
          .executeTakeFirstOrThrow();

        return { items, totals };
      });
  }

  public async saveTransaction(body: UpdateTransaction, id?: number) {
    return this.db.transaction().execute(async (trx) => {
      if (id !== undefined) {
        const existing = await trx
          .selectFrom('transactions')
          .select('id')
          .where('id', '=', id)
          .forUpdate()
          .executeTakeFirst();
        if (!existing) return undefined;

        const linked = await trx
          .selectFrom('ledger_transactions')
          .select('id')
          .where('transaction_id', '=', id)
          .executeTakeFirst();
        if (linked) return 'linked' as const;
      }

      const values = {
        user_id: body.userId,
        type: body.type,
        amount: body.amount,
        transaction_date: body.transactionDate,
        note: body.note,
      };
      const saved =
        id === undefined
          ? await trx.insertInto('transactions').values(values).returning('id').executeTakeFirst()
          : await trx
              .updateTable('transactions')
              .set(values)
              .where('id', '=', id)
              .returning('id')
              .executeTakeFirst();

      if (!saved) {
        return undefined;
      }

      await trx
        .deleteFrom('transaction_label_links')
        .where('transaction_id', '=', saved.id)
        .execute();
      if (body.labelIds.length) {
        await trx
          .insertInto('transaction_label_links')
          .values(body.labelIds.map((labelId) => ({ transaction_id: saved.id, label_id: labelId })))
          .execute();
      }

      return this.getTransactionById(saved.id, trx);
    });
  }

  public async deleteTransaction(id: number) {
    return this.db.transaction().execute(async (trx) => {
      const existing = await trx
        .selectFrom('transactions')
        .select('id')
        .where('id', '=', id)
        .forUpdate()
        .executeTakeFirst();
      if (!existing) return false;

      const linked = await trx
        .selectFrom('ledger_transactions')
        .select('id')
        .where('transaction_id', '=', id)
        .executeTakeFirst();
      if (linked) return 'linked' as const;

      await trx.deleteFrom('transactions').where('id', '=', id).execute();
      return true;
    });
  }

  public async listLabels() {
    return this.db.selectFrom('transaction_labels').select(['id', 'name']).orderBy('id').execute();
  }

  public async createLabel(name: string) {
    return this.db
      .insertInto('transaction_labels')
      .values({ name })
      .returning(['id', 'name'])
      .executeTakeFirst();
  }

  public async deleteLabel(id: number) {
    const deleted = await this.db
      .deleteFrom('transaction_labels')
      .where('id', '=', id)
      .returning('id')
      .executeTakeFirst();
    return deleted !== undefined;
  }

  public async listUsers() {
    return this.db
      .selectFrom('auth_users')
      .select(['id', 'name'])
      .where('is_banned', '=', false)
      .orderBy('id')
      .execute();
  }
}

export default TransactionRepository;
