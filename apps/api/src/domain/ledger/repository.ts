import { type Kysely, sql, type Transaction } from 'kysely';
import type { DB } from 'kysely-codegen';

import type { CreateBody, MovementBody } from './schema';
import { movementRuleError, normalizeMovement } from './validation';

type Executor = Kysely<DB> | Transaction<DB>;

export class LedgerRepository {
  constructor(private readonly db: Kysely<DB>) {}

  async list(id?: number) {
    let query = this.db
      .selectFrom('ledgers as l')
      .select((eb) => [
        'l.id',
        'l.name',
        'l.type',
        'l.unit',
        'l.created_at as createdAt',
        'l.updated_at as updatedAt',
        sql<string>`trim_scale(coalesce((${eb
          .selectFrom('ledger_transactions as m')
          .innerJoin('transactions as t', 't.id', 'm.transaction_id')
          .select((inner) =>
            inner(
              inner.fn.coalesce(
                inner.fn.sum<string>('m.quantity').filterWhere('t.type', '=', 'outcome'),
                inner.val(0),
              ),
              '-',
              inner.fn.coalesce(
                inner.fn.sum<string>('m.quantity').filterWhere('t.type', '=', 'income'),
                inner.val(0),
              ),
            ).as('total'),
          )
          .whereRef('m.ledger_id', '=', 'l.id')}), 0))::text`.as('balance'),
      ])
      .orderBy('l.id');
    if (id !== undefined) query = query.where('l.id', '=', id);

    return query.execute();
  }

  async create(body: CreateBody) {
    const row = await this.db
      .insertInto('ledgers')
      .values(body)
      .returning('id')
      .executeTakeFirstOrThrow();
    return (await this.list(row.id))[0]!;
  }

  async update(id: number, name: string) {
    const row = await this.db
      .updateTable('ledgers')
      .set({ name })
      .where('id', '=', id)
      .returning('id')
      .executeTakeFirst();
    return row ? (await this.list(id))[0] : undefined;
  }

  async remove(id: number) {
    return !!(await this.db
      .deleteFrom('ledgers')
      .where('id', '=', id)
      .returning('id')
      .executeTakeFirst());
  }

  private movements(db: Executor, ledgerId: number, movementId?: number) {
    let query = db
      .selectFrom('ledger_transactions as m')
      .innerJoin('transactions as t', 't.id', 'm.transaction_id')
      .innerJoin('ledgers as l', 'l.id', 'm.ledger_id')
      .select((eb) => [
        'm.id',
        'm.ledger_id as ledgerId',
        'm.transaction_id as transactionId',
        'l.unit',
        'm.is_opening as isOpening',
        sql<string>`trim_scale(${eb.ref('m.quantity')})::text`.as('quantity'),
        eb
          .case()
          .when('t.type', '=', 'outcome')
          .then('increase')
          .else('decrease')
          .end()
          .as('direction'),
        't.user_id as userId',
        sql<string>`${eb.ref('t.amount')}::text`.as('amount'),
        sql<string>`${eb.ref('t.transaction_date')}::text`.as('transactionDate'),
        't.note',
        sql<
          number[]
        >`array(${eb.selectFrom('transaction_label_links as ll').select('ll.label_id').whereRef('ll.transaction_id', '=', 't.id').orderBy('ll.label_id')})`.as(
          'labelIds',
        ),
        't.created_at as createdAt',
        't.updated_at as updatedAt',
      ])
      .where('m.ledger_id', '=', ledgerId);
    if (movementId !== undefined) query = query.where('m.id', '=', movementId);

    return query;
  }

  listMovements(ledgerId: number) {
    return this.movements(this.db, ledgerId).orderBy('m.id', 'desc').execute();
  }

  async saveMovement(
    ledgerId: number,
    body: MovementBody,
    userId: number,
    movementId?: number,
    existingTrx?: Transaction<DB>,
  ) {
    body = normalizeMovement(body);
    const save = async (trx: Transaction<DB>) => {
      // Serialize all movement operations on the parent and lock existing transaction rows.
      const ledger = await trx
        .selectFrom('ledgers')
        .select(['id', 'unit'])
        .where('id', '=', ledgerId)
        .forUpdate()
        .executeTakeFirst();
      if (!ledger) return { status: 'ledger-not-found' as const };

      const movement =
        movementId === undefined
          ? undefined
          : await trx
              .selectFrom('ledger_transactions')
              .select(['transaction_id', 'is_opening'])
              .where('id', '=', movementId)
              .where('ledger_id', '=', ledgerId)
              .forUpdate()
              .executeTakeFirst();
      if (movementId !== undefined && !movement) return { status: 'movement-not-found' as const };

      const opening = body.isOpening ?? movement?.is_opening ?? false;
      const error = movementRuleError(body, ledger.unit, opening);
      if (error) return { status: 'invalid-movement' as const, message: error };

      if (opening) {
        let query = trx
          .selectFrom('ledger_transactions')
          .select('id')
          .where('ledger_id', '=', ledgerId)
          .where('is_opening', '=', true);
        if (movementId !== undefined) query = query.where('id', '!=', movementId);

        if (await query.executeTakeFirst()) return { status: 'opening-exists' as const };
      }

      let transactionId: number;
      if (movementId !== undefined && movement) {
        transactionId = movement.transaction_id;
        await trx
          .updateTable('ledger_transactions')
          .set({ quantity: body.quantity, is_opening: opening })
          .where('id', '=', movementId)
          .execute();
        await trx
          .updateTable('transactions')
          .set({
            user_id: body.userId ?? userId,
            type: body.direction === 'increase' ? 'outcome' : 'income',
            amount: body.amount,
            transaction_date: body.transactionDate,
            note: body.note,
          })
          .where('id', '=', transactionId)
          .execute();
      } else {
        const t = await trx
          .insertInto('transactions')
          .values({
            user_id: body.userId ?? userId,
            type: body.direction === 'increase' ? 'outcome' : 'income',
            amount: body.amount,
            transaction_date: body.transactionDate,
            note: body.note,
          })
          .returning('id')
          .executeTakeFirstOrThrow();
        transactionId = t.id;
        const m = await trx
          .insertInto('ledger_transactions')
          .values({
            ledger_id: ledgerId,
            transaction_id: transactionId,
            quantity: body.quantity,
            is_opening: opening,
          })
          .returning('id')
          .executeTakeFirstOrThrow();
        movementId = m.id;
      }

      await trx
        .deleteFrom('transaction_label_links')
        .where('transaction_id', '=', transactionId)
        .execute();
      if (body.labelIds.length)
        await trx
          .insertInto('transaction_label_links')
          .values(
            body.labelIds.map((labelId) => ({ transaction_id: transactionId, label_id: labelId })),
          )
          .execute();

      return {
        status: 'ok' as const,
        movement: await this.movements(trx, ledgerId, movementId).executeTakeFirstOrThrow(),
      };
    };
    return existingTrx ? save(existingTrx) : this.db.transaction().execute(save);
  }

  async removeMovement(ledgerId: number, movementId: number) {
    return this.db.transaction().execute(async (trx) => {
      const ledger = await trx
        .selectFrom('ledgers')
        .select('id')
        .where('id', '=', ledgerId)
        .forUpdate()
        .executeTakeFirst();
      if (!ledger) return 'ledger-not-found' as const;

      const movement = await trx
        .deleteFrom('ledger_transactions')
        .where('ledger_id', '=', ledgerId)
        .where('id', '=', movementId)
        .returning('transaction_id')
        .executeTakeFirst();
      if (!movement) return 'movement-not-found' as const;

      await trx.deleteFrom('transactions').where('id', '=', movement.transaction_id).execute();
      return 'ok' as const;
    });
  }
}
