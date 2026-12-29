import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import { Permission } from '../../acl';
import { LedgerHandler } from './handlers';
import { LedgerRepository } from './repository';
import { RouteSchema } from './schema';
import { LedgerService } from './service';

const routes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const handler = new LedgerHandler(new LedgerService(app, new LedgerRepository(app.db)));
  const read = app.auth.can(Permission.TRANSACTION_READ);
  const write = app.auth.can(Permission.TRANSACTION_WRITE);
  // Ajv coerces JSON numbers to strings by default; reject them before validation
  // so large values cannot be rounded by JavaScript's JSON parser.
  const exactStrings = async (req: { body: unknown }) => {
    const body = req.body;
    if (
      typeof body !== 'object' ||
      body === null ||
      !('amount' in body) ||
      !('quantity' in body) ||
      typeof body.amount !== 'string' ||
      typeof body.quantity !== 'string'
    ) {
      throw app.httpErrors.badRequest('Amount and quantity must be decimal strings');
    }
  };

  app.route({
    method: 'GET',
    url: '/:id/transactions',
    onRequest: read,
    schema: RouteSchema.listMovements,
    handler: handler.listMovements,
  });

  app.route({
    method: 'POST',
    url: '/:id/transactions',
    onRequest: write,
    schema: RouteSchema.createMovement,
    preValidation: exactStrings,
    handler: handler.createMovement,
  });

  app.route({
    method: 'PUT',
    url: '/:id/transactions/:transactionId',
    onRequest: write,
    schema: RouteSchema.updateMovement,
    preValidation: exactStrings,
    handler: handler.updateMovement,
  });

  app.route({
    method: 'DELETE',
    url: '/:id/transactions/:transactionId',
    onRequest: write,
    schema: RouteSchema.deleteMovement,
    handler: handler.removeMovement,
  });

  app.route({
    method: 'GET',
    url: '/',
    onRequest: read,
    schema: RouteSchema.list,
    handler: handler.list,
  });

  app.route({
    method: 'GET',
    url: '/:id',
    onRequest: read,
    schema: RouteSchema.get,
    handler: handler.get,
  });

  app.route({
    method: 'POST',
    url: '/',
    onRequest: write,
    schema: RouteSchema.create,
    handler: handler.create,
  });

  app.route({
    method: 'PUT',
    url: '/:id',
    onRequest: write,
    schema: RouteSchema.update,
    handler: handler.update,
  });

  app.route({
    method: 'DELETE',
    url: '/:id',
    onRequest: write,
    schema: RouteSchema.delete,
    handler: handler.remove,
  });
};

export default routes;
