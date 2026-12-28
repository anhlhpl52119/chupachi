import type { FastifyInstance } from 'fastify';

import { LedgerRepository } from './repository';
import type { CreateBody } from './schema';

export class LedgerService {
  constructor(
    private readonly app: FastifyInstance,
    private readonly repo: LedgerRepository,
  ) {}
  list() {
    return this.repo.list();
  }
  async get(id: number) {
    const ledger = (await this.repo.list(id))[0];
    if (!ledger) throw this.app.httpErrors.notFound('Ledger not found');

    return ledger;
  }
  async create(body: CreateBody) {
    const name = body.name.trim();
    if (!name) throw this.app.httpErrors.badRequest('Ledger name is required');

    return this.repo.create({ ...body, name });
  }
  async update(id: number, name: string) {
    name = name.trim();
    if (!name) throw this.app.httpErrors.badRequest('Ledger name is required');

    const ledger = await this.repo.update(id, name);
    if (!ledger) throw this.app.httpErrors.notFound('Ledger not found');

    return ledger;
  }
  async remove(id: number) {
    try {
      if (!(await this.repo.remove(id))) throw this.app.httpErrors.notFound('Ledger not found');
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error.code === '23503' || error.code === '23001')
      ) {
        const conflict = this.app.httpErrors.conflict('Ledger is referenced by transactions');
        conflict.code = 'LEDGER_IN_USE';
        throw conflict;
      }

      throw error;
    }
  }
}
