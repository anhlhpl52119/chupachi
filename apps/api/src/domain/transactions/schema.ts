import { Type } from 'typebox';

const id = Type.Integer({ minimum: 1, maximum: 2147483647 });
const date = Type.String({ format: 'date' });
const amount = Type.String({
  pattern: '^[1-9][0-9]{0,18}$',
  description: 'Positive integer VND, at most 9223372036854775807',
});
const labels = Type.Array(id, { uniqueItems: true });
const common = {
  type: Type.Union([Type.Literal('income'), Type.Literal('outcome')]),
  amount,
  transactionDate: date,
  note: Type.Union([Type.Null(), Type.String()]),
  labelIds: labels,
};
export namespace Data {
  export const createBody = Type.Object(
    { userId: Type.Optional(id), ...common },
    { additionalProperties: false },
  );
  export const updateBody = Type.Object({ userId: id, ...common }, { additionalProperties: false });
  export const idParams = Type.Object({ id });
  export const listQuery = Type.Object({
    from: Type.Optional(date),
    to: Type.Optional(date),
    userId: Type.Optional(id),
    labelIds: Type.Optional(Type.String({ pattern: '^(?:[1-9][0-9]*(?:,[1-9][0-9]*)*)?$' })),
  });
  export const createLabelBody = Type.Object(
    { name: Type.String({ minLength: 1, maxLength: 255 }) },
    { additionalProperties: false },
  );
}
const record = Type.Object({
  id,
  userId: id,
  ...common,
  amount: Type.String({ pattern: '^(?:0|[1-9][0-9]*)$' }),
  ledgerId: Type.Union([Type.Null(), id]),
  unit: Type.Union([Type.Null(), Type.Literal('CASH'), Type.Literal('GOLD')]),
  quantity: Type.Union([Type.Null(), Type.String()]),
  createdAt: Type.String({ format: 'date-time' }),
  updatedAt: Type.String({ format: 'date-time' }),
});
const item = Type.Object({ id, name: Type.String() });
const error = Type.Object({
  error: Type.Boolean(),
  statusCode: Type.Integer(),
  message: Type.String(),
  code: Type.Optional(Type.String()),
  requestId: Type.Optional(Type.String()),
});
const errors = { 400: error, 401: error, 403: error, 404: error, 409: error, 500: error };
export const RouteSchema = {
  list: {
    tags: ['transactions'],
    summary: 'List transactions',
    querystring: Data.listQuery,
    response: {
      200: Type.Object({
        items: Type.Array(record),
        totals: Type.Object({
          income: Type.String(),
          outcome: Type.String(),
          balance: Type.String(),
        }),
      }),
      ...errors,
    },
  },
  create: {
    tags: ['transactions'],
    summary: 'Create a transaction',
    body: Data.createBody,
    response: { 201: record, ...errors },
  },
  update: {
    tags: ['transactions'],
    summary: 'Update a transaction',
    params: Data.idParams,
    body: Data.updateBody,
    response: { 200: record, ...errors },
  },
  delete: {
    tags: ['transactions'],
    summary: 'Delete a transaction',
    params: Data.idParams,
    response: { 204: Type.Null(), ...errors },
  },
  listLabels: {
    tags: ['transactions'],
    summary: 'List transaction labels',
    response: { 200: Type.Object({ items: Type.Array(item) }), ...errors },
  },
  createLabel: {
    tags: ['transactions'],
    summary: 'Create a transaction label',
    body: Data.createLabelBody,
    response: { 201: item, ...errors },
  },
  deleteLabel: {
    tags: ['transactions'],
    summary: 'Delete a transaction label',
    params: Data.idParams,
    response: { 204: Type.Null(), ...errors },
  },
  listUsers: {
    tags: ['transactions'],
    summary: 'List transaction users',
    response: { 200: Type.Object({ items: Type.Array(item) }), ...errors },
  },
};
