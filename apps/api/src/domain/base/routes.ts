import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import { Permission } from '../../acl';
import BaseHandler from './handlers';
import { RouteSchema } from './schema';

const routes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const h = new BaseHandler(app);

  app.route({
    method: 'GET',
    url: '/',
    schema: RouteSchema.base,
    handler: h.base,
  });

  // cache introspection is debug tooling — full admins only
  app.route({
    method: 'POST',
    url: '/otp',
    onRequest: app.auth.can(Permission.SYSTEM_ADMIN),
    schema: RouteSchema.arrayofString,
    handler: h.otpKeys,
  });

  app.route({
    method: 'POST',
    url: '/cache',
    onRequest: app.auth.can(Permission.SYSTEM_ADMIN),
    schema: RouteSchema.cacheData,
    handler: h.cacheData,
  });

  app.route({
    method: 'POST',
    url: '/flush',
    onRequest: app.auth.can(Permission.SYSTEM_ADMIN),
    schema: RouteSchema.flushCache,
    handler: h.flushCache,
  });
};

export default routes;
