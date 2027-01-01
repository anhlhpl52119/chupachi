import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import agentsRoutes from './domain/agents/routes';
import authRoutes from './domain/auth/routes';
import rootRoutes from './domain/base/routes';
import galleryRoutes from './domain/gallery/routes';
import ledgerRoutes from './domain/ledger/routes';
import pushRoutes from './domain/push/routes';
import queueRoutes from './domain/queue/routes';
import transactionRoutes from './domain/transactions/routes';

const routes: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.setNotFoundHandler((_request, reply) => {
    reply.code(404).send({ error: true, message: '404 - Route Not Found' });
  });

  await app.register(rootRoutes);
  await app.register(authRoutes, { prefix: '/v1/auth' });
  await app.register(agentsRoutes, { prefix: '/v1/agents' });
  await app.register(galleryRoutes, { prefix: '/v1/gallery' });
  await app.register(queueRoutes, { prefix: '/v1/queue' });
  await app.register(pushRoutes, { prefix: '/v1/push' });
  await app.register(transactionRoutes, { prefix: '/v1/transactions' });
  await app.register(ledgerRoutes, { prefix: '/v1/ledgers' });
};

export default routes;
