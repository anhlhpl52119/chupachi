import type { FastifyReply, FastifyRequest } from 'fastify';

import type { CreateBody, MovementBody, UpdateBody } from './schema';
import type { LedgerService } from './service';

type Id = { id: number };
export class LedgerHandler {
  constructor(private readonly service: LedgerService) {}

  list = async () => ({ items: await this.service.list() });

  listMovements = async (req: FastifyRequest<{ Params: Id }>) => ({
    items: await this.service.listMovements(req.params.id),
  });

  createMovement = async (
    req: FastifyRequest<{ Params: Id; Body: MovementBody }>,
    reply: FastifyReply,
  ) => reply.code(201).send(await this.service.saveMovement(req.params.id, req.body, req.user.id));

  updateMovement = async (
    req: FastifyRequest<{ Params: Id & { transactionId: number }; Body: MovementBody }>,
  ) => this.service.saveMovement(req.params.id, req.body, req.user.id, req.params.transactionId);

  removeMovement = async (
    req: FastifyRequest<{ Params: Id & { transactionId: number } }>,
    reply: FastifyReply,
  ) => {
    await this.service.removeMovement(req.params.id, req.params.transactionId);
    return reply.code(204).send();
  };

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
