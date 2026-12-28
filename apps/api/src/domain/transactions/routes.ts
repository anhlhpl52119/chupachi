import type { FastifyInstance, FastifyPluginAsync, FastifyRequest } from 'fastify';

import { Permission } from '../../acl';
import { TransactionHandler } from './handlers';
import { TransactionRepository } from './repository';
import { RouteSchema } from './schema';
import { TransactionService } from './service';

const routes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const service = new TransactionService(app, new TransactionRepository(app.db));
  const handler = new TransactionHandler(service);

  const read = app.auth.can(Permission.TRANSACTION_READ);
  const write = app.auth.can(Permission.TRANSACTION_WRITE);
  // Reject JSON numbers before Ajv can coerce them into potentially rounded strings.
  const requireStringAmount = async (req: FastifyRequest) => {
    if (
      typeof req.body === 'object' &&
      req.body !== null &&
      'amount' in req.body &&
      typeof req.body.amount !== 'string'
    ) {
      throw app.httpErrors.badRequest('Amount must be a decimal integer string');
    }

    if (
      typeof req.body === 'object' &&
      req.body !== null &&
      'quantity' in req.body &&
      req.body.quantity !== null &&
      typeof req.body.quantity !== 'string'
    ) {
      throw app.httpErrors.badRequest('Quantity must be a decimal string');
    }
  };
  app.route({
    method: 'GET',
    url: '/',
    onRequest: read,
    schema: RouteSchema.list,
    handler: handler.list,
  });
  app.route({
    method: 'POST',
    url: '/',
    onRequest: write,
    schema: RouteSchema.create,
    preValidation: requireStringAmount,
    handler: handler.create,
  });
  app.route({
    method: 'PUT',
    url: '/:id',
    onRequest: write,
    schema: RouteSchema.update,
    preValidation: requireStringAmount,
    handler: handler.update,
  });
  app.route({
    method: 'DELETE',
    url: '/:id',
    onRequest: write,
    schema: RouteSchema.delete,
    handler: handler.remove,
  });
  app.route({
    method: 'GET',
    url: '/labels',
    onRequest: read,
    schema: RouteSchema.listLabels,
    handler: handler.listLabels,
  });
  app.route({
    method: 'POST',
    url: '/labels',
    onRequest: write,
    schema: RouteSchema.createLabel,
    handler: handler.createLabel,
  });
  app.route({
    method: 'DELETE',
    url: '/labels/:id',
    onRequest: write,
    schema: RouteSchema.deleteLabel,
    handler: handler.removeLabel,
  });
  app.route({
    method: 'GET',
    url: '/users',
    onRequest: read,
    schema: RouteSchema.listUsers,
    handler: handler.listUsers,
  });
};
export default routes;
