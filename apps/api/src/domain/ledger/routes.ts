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
