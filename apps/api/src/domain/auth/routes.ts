import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import { Permission } from '../../acl';
import AuthHandler from './handler';
import AuthRepository from './repository';
import { RouteSchema } from './schema';
import AuthService from './service';

const routes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const repo = new AuthRepository(app.db);
  const svc = new AuthService(app, repo);
  const h = new AuthHandler(app, svc, repo);

  app.route({
    method: 'POST',
    url: '/register',
    onRequest: app.auth.can(Permission.SYSTEM_ADMIN),
    schema: RouteSchema.register,
    handler: h.register,
  });

  app.route({
    method: 'POST',
    url: '/login',
    schema: RouteSchema.login,
    handler: h.login,
  });

  app.route({
    method: 'POST',
    url: '/refresh',
    schema: RouteSchema.refresh,
    handler: h.refresh,
  });

  app.route({
    method: 'POST',
    url: '/logout',
    schema: RouteSchema.logout,
    handler: h.logout,
  });

  app.route({
    method: 'POST',
    url: '/logout-all',
    onRequest: app.authenticate,
    schema: RouteSchema.logoutAll,
    handler: h.logoutAll,
  });

  app.route({
    method: 'GET',
    url: '/me',
    onRequest: app.authenticate,
    schema: RouteSchema.me,
    handler: h.me,
  });

  app.route({
    method: 'POST',
    url: '/otp-code',
    schema: RouteSchema.requestOTP,
    handler: h.requestOTP,
  });

  app.route({
    method: 'POST',
    url: '/reset-password',
    schema: RouteSchema.resetPassword,
    handler: h.resetPassword,
  });
};

export default routes;
