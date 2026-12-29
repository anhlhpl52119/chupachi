import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import { Permission } from '../../acl';
import TransactionHandler from './handler';
import TransactionRepository from './repository';
import { RouteSchema } from './schema';
import TransactionService from './service';

const routes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const repo = new TransactionRepository(app.db);
  const svc = new TransactionService(app, repo);
  const handler = new TransactionHandler(svc);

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
    handler: handler.delete,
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
    handler: handler.deleteLabel,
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
