import type { FastifyReply, FastifyRequest } from 'fastify';

import type { CreateBody, UpdateBody } from './schema';
import type { LedgerService } from './service';

type Id = { id: number };
export class LedgerHandler {
  constructor(private readonly service: LedgerService) {}
  list = async () => ({ items: await this.service.list() });
  get = async (req: FastifyRequest<{ Params: Id }>) => this.service.get(req.params.id);
  create = async (req: FastifyRequest<{ Body: CreateBody }>, reply: FastifyReply) =>
    reply.code(201).send(await this.service.create(req.body));
  update = async (req: FastifyRequest<{ Params: Id; Body: UpdateBody }>) =>
    this.service.update(req.params.id, req.body.name);
  remove = async (req: FastifyRequest<{ Params: Id }>, reply: FastifyReply) => {
    await this.service.remove(req.params.id);
    return reply.code(204).send();
  };
}
