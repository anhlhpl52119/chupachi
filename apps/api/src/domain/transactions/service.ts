import { Decimal } from 'decimal.js';
import type { FastifyInstance } from 'fastify';

import type TransactionRepository from './repository';
import type { CreateTransaction, TransactionListQuery, UpdateTransaction } from './types';

class TransactionService {
  constructor(
    private readonly app: FastifyInstance,
    private readonly repo: TransactionRepository,
  ) {}

  public listTransactions(query: TransactionListQuery) {
    if (query.from && query.to && query.from > query.to) {
      throw this.app.httpErrors.badRequest('from must not be after to');
    }

    const labelIds = query.labelIds
      ? query.labelIds.split(',').map((value) => {
          const id = new Decimal(value);
          if (id.greaterThan(2147483647)) {
            throw this.app.httpErrors.badRequest('Invalid label id');
          }

          return id.toNumber();
        })
      : [];
    return this.repo.listTransactions({ ...query, labelIds });
  }

  public async saveTransaction(
    body: CreateTransaction | UpdateTransaction,
    userId: number,
    id?: number,
  ) {
    if (new Decimal(body.amount).greaterThan('9223372036854775807')) {
      throw this.app.httpErrors.badRequest('Amount exceeds bigint range');
    }

    try {
      const record = await this.repo.saveTransaction(
        { ...body, userId: body.userId ?? userId },
        id,
      );
      if (!record) {
        throw this.app.httpErrors.notFound('Transaction not found');
      }

      if (record === 'linked') this.throwLinkedConflict();

      return record;
    } catch (error) {
      return this.mapError(error);
    }
  }

  public listLabels() {
    return this.repo.listLabels();
  }

  public listUsers() {
    return this.repo.listUsers();
  }

  public async createLabel(name: string) {
    const trimmed = name.trim();
    if (!trimmed) {
      throw this.app.httpErrors.badRequest('Label name is required');
    }

    try {
      return await this.repo.createLabel(trimmed);
    } catch (error) {
      return this.mapError(error);
    }
  }

  public async deleteLabel(id: number) {
    if (!(await this.repo.deleteLabel(id))) {
      throw this.app.httpErrors.notFound('Label not found');
    }
  }

  public async deleteTransaction(id: number) {
    const result = await this.repo.deleteTransaction(id);
    if (result === 'linked') this.throwLinkedConflict();

    if (!result) throw this.app.httpErrors.notFound('Transaction not found');
  }

  private throwLinkedConflict(): never {
    const conflict = this.app.httpErrors.conflict(
      'Edit or delete this transaction through its ledger',
    );
    conflict.code = 'LINKED_LEDGER_TRANSACTION';
    throw conflict;
  }

  private mapError(error: unknown): never {
    if (typeof error === 'object' && error !== null && 'code' in error) {
      if (error.code === '23505') {
        const conflict = this.app.httpErrors.conflict('Duplicate label');
        conflict.code = 'LABEL_EXISTS';
        throw conflict;
      }

      if (error.code === '23503') {
        throw this.app.httpErrors.badRequest(
          'Unknown user, label or ledger, or ledger unit mismatch',
        );
      }

      if (error.code === '23514' || error.code === '22003') {
        throw this.app.httpErrors.badRequest('Invalid ledger quantity');
      }
    }

    throw error;
  }
}

export default TransactionService;
