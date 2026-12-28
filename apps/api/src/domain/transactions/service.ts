import { Decimal } from 'decimal.js';
import type { FastifyInstance } from 'fastify';

import { TransactionRepository } from './repository';
import type { CreateBody, UpdateBody } from './schema';

export class TransactionService {
  constructor(
    private readonly app: FastifyInstance,
    private readonly repo: TransactionRepository,
  ) {}
  list(query: { from?: string; to?: string; userId?: number; labelIds?: string }) {
    if (query.from && query.to && query.from > query.to)
      throw this.app.httpErrors.badRequest('from must not be after to');

    const labelIds = query.labelIds
      ? query.labelIds.split(',').map((value) => {
          const id = new Decimal(value);
          if (id.greaterThan(2147483647)) throw this.app.httpErrors.badRequest('Invalid label id');

          return id.toNumber();
        })
      : [];
    return this.repo.list({ ...query, labelIds });
  }
  async save(body: CreateBody | UpdateBody, userId: number, id?: number) {
    if (new Decimal(body.amount).greaterThan('9223372036854775807'))
      throw this.app.httpErrors.badRequest('Amount exceeds bigint range');

    const linked = body.ledgerId != null;
    if (
      linked !== (body.unit != null && body.quantity != null) ||
      (!linked && (body.unit != null || body.quantity != null))
    )
      throw this.app.httpErrors.badRequest('Ledger, unit and quantity must be provided together');

    if (body.quantity != null && new Decimal(body.quantity).lte(0))
      throw this.app.httpErrors.badRequest('Quantity must be positive');

    try {
      const record = await this.repo.save({ ...body, userId: body.userId ?? userId }, id);
      if (!record) throw this.app.httpErrors.notFound('Transaction not found');

      return record;
    } catch (error) {
      return this.mapError(error);
    }
  }
  labels() {
    return this.repo.labels();
  }
  users() {
    return this.repo.users();
  }
  async addLabel(name: string) {
    const trimmed = name.trim();
    if (!trimmed) throw this.app.httpErrors.badRequest('Label name is required');

    try {
      return await this.repo.addLabel(trimmed);
    } catch (error) {
      return this.mapError(error);
    }
  }
  async removeLabel(id: number) {
    if (!(await this.repo.removeLabel(id))) throw this.app.httpErrors.notFound('Label not found');
  }
  async remove(id: number) {
    if (!(await this.repo.remove(id))) throw this.app.httpErrors.notFound('Transaction not found');
  }
  private mapError(error: unknown): never {
    if (typeof error === 'object' && error !== null && 'code' in error) {
      if (error.code === '23505') {
        const conflict = this.app.httpErrors.conflict('Duplicate label');
        conflict.code = 'LABEL_EXISTS';
        throw conflict;
      }

      if (error.code === '23503')
        throw this.app.httpErrors.badRequest(
          'Unknown user, label or ledger, or ledger unit mismatch',
        );

      if (error.code === '23514' || error.code === '22003')
        throw this.app.httpErrors.badRequest('Invalid ledger quantity');
    }

    throw error;
  }
}
