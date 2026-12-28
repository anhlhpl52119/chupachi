import { Type, type Static } from 'typebox';

const id = Type.Integer({ minimum: 1, maximum: 2147483647 });
const date = Type.String({ format: 'date' });
const amount = Type.String({
  pattern: '^[1-9][0-9]{0,18}$',
  description: 'Positive integer VND, at most 9223372036854775807',
});
const labels = Type.Array(id, { uniqueItems: true });
const ledgerFields = {
  ledgerId: Type.Optional(Type.Union([Type.Null(), id])),
  unit: Type.Optional(Type.Union([Type.Null(), Type.Literal('CASH'), Type.Literal('GOLD')])),
  quantity: Type.Optional(
    Type.Union([
      Type.Null(),
      Type.String({ pattern: '^(?:0|[1-9][0-9]{0,23})(?:\\.[0-9]{1,8})?$' }),
    ]),
  ),
};
const common = {
  type: Type.Union([Type.Literal('income'), Type.Literal('outcome')]),
  amount,
  transactionDate: date,
  note: Type.Union([Type.Null(), Type.String()]),
  labelIds: labels,
  ...ledgerFields,
};
export const createBody = Type.Object(
  { userId: Type.Optional(id), ...common },
  { additionalProperties: false },
);
export const updateBody = Type.Object({ userId: id, ...common }, { additionalProperties: false });
export type CreateBody = Static<typeof createBody>;
export type UpdateBody = Static<typeof updateBody>;
const record = Type.Object({
  id,
  userId: id,
  ...common,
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
const params = Type.Object({ id });
export const RouteSchema = {
  list: {
    tags: ['transactions'],
    summary: 'List transactions',
    querystring: Type.Object({
      from: Type.Optional(date),
      to: Type.Optional(date),
      userId: Type.Optional(id),
      labelIds: Type.Optional(Type.String({ pattern: '^(?:[1-9][0-9]*(?:,[1-9][0-9]*)*)?$' })),
    }),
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
    body: createBody,
    response: { 201: record, ...errors },
  },
  update: {
    tags: ['transactions'],
    summary: 'Update a transaction',
    params,
    body: updateBody,
    response: { 200: record, ...errors },
  },
  delete: {
    tags: ['transactions'],
    summary: 'Delete a transaction',
    params,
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
    body: Type.Object(
      { name: Type.String({ minLength: 1, maxLength: 255 }) },
      { additionalProperties: false },
    ),
    response: { 201: item, ...errors },
  },
  deleteLabel: {
    tags: ['transactions'],
    summary: 'Delete a transaction label',
    params,
    response: { 204: Type.Null(), ...errors },
  },
  listUsers: {
    tags: ['transactions'],
    summary: 'List transaction users',
    response: { 200: Type.Object({ items: Type.Array(item) }), ...errors },
  },
};
