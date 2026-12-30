import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import { Permission } from '../../acl';
import TransactionRepository from '../transactions/repository';
import TransactionService from '../transactions/service';
import AgentHandler from './handler';
import { RouteSchema } from './schema';

const routes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const repo = new TransactionRepository(app.db);
  const svc = new TransactionService(app, repo);
  const agentHandler = new AgentHandler(app, svc);

  app.route({
    method: 'POST',
    url: '/conversations',
    onRequest: app.auth.can(Permission.TRANSACTION_WRITE),
    schema: RouteSchema.create,
    handler: agentHandler.create,
  });
  app.route({
    method: 'GET',
    url: '/conversations/:conversationId',
    onRequest: app.auth.can(Permission.TRANSACTION_WRITE),
    schema: RouteSchema.get,
    handler: agentHandler.get,
  });

  app.route({
    method: 'POST',
    url: '/chat',
    // Chat text is cached as data, not rendered as HTML. Transaction notes
    // are separately validated by the tool.
    config: { inputGuardSkipBody: true },
    preValidation: async (req) => {
      const body = req.body;
      if (
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        typeof (body as Record<string, unknown>).conversationId !== 'string' ||
        typeof (body as Record<string, unknown>).message !== 'string' ||
        Object.keys(body).some((key) => key !== 'conversationId' && key !== 'message')
      ) {
        throw app.httpErrors.badRequest('Only a conversationId and text message are accepted');
      }
    },
    onRequest: app.auth.can(Permission.TRANSACTION_WRITE),
    schema: RouteSchema.chat,
    handler: agentHandler.chat,
  });
};

export default routes;
