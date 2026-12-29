import { api } from './index';

// Temporary contract for the independently developed transactions API. Regenerate
// schema.d.ts from the integrated server and replace this adapter after integration.
export interface Transaction {
  id: number;
  userId: number;
  type: 'income' | 'outcome';
  amount: string;
  transactionDate: string;
  note: string | null;
  labelIds: number[];
  ledgerId: number | null;
  createdAt: string;
  updatedAt: string;
}
export interface NamedItem {
  id: number;
  name: string;
}
export interface TransactionInput {
  userId: number;
  type: Transaction['type'];
  amount: string;
  transactionDate: string;
  note: string | null;
  labelIds: number[];
}
export interface TransactionList {
  items: Transaction[];
  totals: { income: string; outcome: string; balance: string };
}
type Result<T> = Promise<{ data?: T; response: Response }>;
type Client = {
  GET(path: string, options?: object): Result<unknown>;
  POST(path: string, options: object): Result<unknown>;
  PUT(path: string, options: object): Result<unknown>;
  DELETE(path: string, options: object): Result<unknown>;
};
const client = api as unknown as Client;

async function checked<T>(result: Result<unknown>): Promise<T> {
  const { response, data } = await result;
  if (!response.ok) throw new Error('Transaction request failed');
  return data as T;
}

export const transactions = {
  list: (query: { from: string; to: string; userId?: number; labelIds?: string }) =>
    checked<TransactionList>(client.GET('/v1/transactions/', { params: { query } })),
  labels: () => checked<{ items: NamedItem[] }>(client.GET('/v1/transactions/labels')),
  users: () => checked<{ items: NamedItem[] }>(client.GET('/v1/transactions/users')),
  createLabel: (name: string) =>
    checked<NamedItem>(client.POST('/v1/transactions/labels', { body: { name } })),
  deleteLabel: (id: number) =>
    checked<void>(client.DELETE('/v1/transactions/labels/{id}', { params: { path: { id } } })),
  create: (body: TransactionInput) =>
    checked<Transaction>(client.POST('/v1/transactions/', { body })),
  update: (id: number, body: TransactionInput) =>
    checked<Transaction>(client.PUT('/v1/transactions/{id}', { params: { path: { id } }, body })),
  delete: (id: number) =>
    checked<void>(client.DELETE('/v1/transactions/{id}', { params: { path: { id } } })),
};
