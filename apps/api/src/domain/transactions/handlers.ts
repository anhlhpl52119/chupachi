import type { FastifyReply, FastifyRequest } from 'fastify';

import type { CreateBody, UpdateBody } from './schema';
import type { TransactionService } from './service';

type Id = { id: number };
type ListQuery = { from?: string; to?: string; userId?: number; labelIds?: string };

export class TransactionHandler {
  constructor(private readonly service: TransactionService) {}

  public list = async (req: FastifyRequest<{ Querystring: ListQuery }>) =>
    this.service.list(req.query);

  public create = async (req: FastifyRequest<{ Body: CreateBody }>, reply: FastifyReply) =>
    reply.code(201).send(await this.service.save(req.body, req.user.id));

  public update = async (req: FastifyRequest<{ Params: Id; Body: UpdateBody }>) =>
    this.service.save(req.body, req.user.id, req.params.id);

  public remove = async (req: FastifyRequest<{ Params: Id }>, reply: FastifyReply) => {
    await this.service.remove(req.params.id);
    return reply.code(204).send();
  };

  public listLabels = async () => ({ items: await this.service.labels() });

  public createLabel = async (
    req: FastifyRequest<{ Body: { name: string } }>,
    reply: FastifyReply,
  ) => reply.code(201).send(await this.service.addLabel(req.body.name));

  public removeLabel = async (req: FastifyRequest<{ Params: Id }>, reply: FastifyReply) => {
    await this.service.removeLabel(req.params.id);
    return reply.code(204).send();
  };

  public listUsers = async () => ({ items: await this.service.users() });
}
