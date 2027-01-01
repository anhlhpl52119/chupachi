import type { FastifyPluginAsync } from 'fastify';

import { PushHandler } from './handlers';
import { PushRepository } from './repository';
import { RouteSchema } from './schema';
import { PushService } from './service';

const routes: FastifyPluginAsync = async (app) => {
  const handler = new PushHandler(new PushService(app, new PushRepository(app.db)));
  app.route({
    method: 'GET',
    url: '/key',
    onRequest: app.authenticate,
    schema: RouteSchema.key,
    handler: handler.key,
  });
  app.route({
    method: 'PUT',
    url: '/subscription',
    onRequest: app.authenticate,
    schema: RouteSchema.register,
    handler: handler.register,
  });
  app.route({
    method: 'DELETE',
    url: '/subscription',
    onRequest: app.authenticate,
    schema: RouteSchema.remove,
    handler: handler.remove,
  });
  app.route({
    method: 'POST',
    url: '/test',
    onRequest: app.authenticate,
    schema: RouteSchema.test,
    handler: handler.test,
  });
};
export default routes;
