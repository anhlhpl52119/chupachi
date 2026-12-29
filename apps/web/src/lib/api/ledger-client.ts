import type { Client } from 'openapi-fetch';

import type { paths } from './schema';

type List = paths['/v1/ledgers/']['get']['responses'][200]['content']['application/json'];
type Movements =
  paths['/v1/ledgers/{id}/transactions']['get']['responses'][200]['content']['application/json'];
export type Ledger = List['items'][number];
export type Movement = Movements['items'][number];
export type LedgerInput =
  paths['/v1/ledgers/']['post']['requestBody']['content']['application/json'];
export type MovementInput =
  paths['/v1/ledgers/{id}/transactions']['post']['requestBody']['content']['application/json'];

function checked<T>(result: {
  data?: T;
  error?: { message?: string; code?: string };
  response: Response;
}): T {
  if (!result.response.ok) {
    const message =
      result.error?.code === 'LEDGER_OPENING_EXISTS'
        ? 'Sổ đã có số dư đầu kỳ.'
        : result.error?.message;
    throw new Error(message || 'Không thể thực hiện yêu cầu. Vui lòng thử lại.');
  }
  return result.data as T;
}

export function createLedgerApi(api: Client<paths>) {
  return {
    list: async () => checked(await api.GET('/v1/ledgers/')),
    create: async (body: LedgerInput) => checked(await api.POST('/v1/ledgers/', { body })),
    rename: async (id: number, name: string) =>
      checked(await api.PUT('/v1/ledgers/{id}', { params: { path: { id } }, body: { name } })),
    delete: async (id: number) =>
      checked(await api.DELETE('/v1/ledgers/{id}', { params: { path: { id } } })),
    movements: async (id: number) =>
      checked(await api.GET('/v1/ledgers/{id}/transactions', { params: { path: { id } } })),
    createMovement: async (id: number, body: MovementInput) =>
      checked(await api.POST('/v1/ledgers/{id}/transactions', { params: { path: { id } }, body })),
    updateMovement: async (id: number, transactionId: number, body: MovementInput) =>
      checked(
        await api.PUT('/v1/ledgers/{id}/transactions/{transactionId}', {
          params: { path: { id, transactionId } },
          body,
        }),
      ),
    deleteMovement: async (id: number, transactionId: number) =>
      checked(
        await api.DELETE('/v1/ledgers/{id}/transactions/{transactionId}', {
          params: { path: { id, transactionId } },
        }),
      ),
  };
}
