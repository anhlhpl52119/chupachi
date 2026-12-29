import type { FastifyInstance } from 'fastify';

import { LedgerRepository } from './repository';
import type { CreateBody, MovementBody } from './schema';
import { normalizeMovement } from './validation';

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

  async listMovements(id: number) {
    await this.get(id);
    return this.repo.listMovements(id);
  }

  async saveMovement(id: number, body: MovementBody, userId: number, movementId?: number) {
    try {
      body = normalizeMovement(body);
    } catch {
      throw this.app.httpErrors.badRequest('Invalid amount or quantity');
    }

    try {
      const result = await this.repo.saveMovement(id, body, userId, movementId);
      if (result.status === 'invalid-movement')
        throw this.app.httpErrors.badRequest(result.message);

      if (result.status === 'opening-exists') {
        const conflict = this.app.httpErrors.conflict('Ledger already has an opening movement');
        conflict.code = 'LEDGER_OPENING_EXISTS';
        throw conflict;
      }

      if (result.status === 'ledger-not-found')
        throw this.app.httpErrors.notFound('Ledger not found');

      if (result.status === 'movement-not-found')
        throw this.app.httpErrors.notFound('Ledger transaction not found');

      return result.movement;
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23503')
        throw this.app.httpErrors.badRequest('Unknown user or label');

      throw error;
    }
  }

  async removeMovement(id: number, movementId: number) {
    const result = await this.repo.removeMovement(id, movementId);
    if (result === 'ledger-not-found') throw this.app.httpErrors.notFound('Ledger not found');

    if (result === 'movement-not-found')
      throw this.app.httpErrors.notFound('Ledger transaction not found');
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
