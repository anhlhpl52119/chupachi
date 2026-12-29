import type { FastifyReply, FastifyRequest } from 'fastify';

import type TransactionService from './service';
import type {
  CreateTransaction,
  CreateTransactionLabel,
  TransactionIdParams,
  TransactionListQuery,
  UpdateTransaction,
} from './types';

class TransactionHandler {
  constructor(private readonly svc: TransactionService) {}

  public list = async (req: FastifyRequest<{ Querystring: TransactionListQuery }>) =>
    this.svc.listTransactions(req.query);

  public create = async (req: FastifyRequest<{ Body: CreateTransaction }>, reply: FastifyReply) =>
    reply.code(201).send(await this.svc.saveTransaction(req.body, req.user.id));

  public update = async (
    req: FastifyRequest<{ Params: TransactionIdParams; Body: UpdateTransaction }>,
  ) => this.svc.saveTransaction(req.body, req.user.id, req.params.id);

  public delete = async (
    req: FastifyRequest<{ Params: TransactionIdParams }>,
    reply: FastifyReply,
  ) => {
    await this.svc.deleteTransaction(req.params.id);
    return reply.code(204).send();
  };

  public listLabels = async () => ({ items: await this.svc.listLabels() });

  public createLabel = async (
    req: FastifyRequest<{ Body: CreateTransactionLabel }>,
    reply: FastifyReply,
  ) => reply.code(201).send(await this.svc.createLabel(req.body.name));

  public deleteLabel = async (
    req: FastifyRequest<{ Params: TransactionIdParams }>,
    reply: FastifyReply,
  ) => {
    await this.svc.deleteLabel(req.params.id);
    return reply.code(204).send();
  };

  public listUsers = async () => ({ items: await this.svc.listUsers() });
}

export default TransactionHandler;
