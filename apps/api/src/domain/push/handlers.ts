import type { FastifyRequest } from 'fastify';

import type { Selector, Subscription } from './schema';
import type { PushService } from './service';

export class PushHandler {
  constructor(private readonly service: PushService) {}

  key = async (req: FastifyRequest) => this.service.key(req.user.id);

  register = async (req: FastifyRequest<{ Body: Subscription }>) =>
    this.service.register(req.user.id, req.body);

  remove = async (req: FastifyRequest<{ Body: Selector }>) =>
    this.service.remove(req.user.id, req.body.endpoint);

  test = async (req: FastifyRequest<{ Body: Selector }>) =>
    this.service.test(req.user.id, req.body.endpoint);
}
