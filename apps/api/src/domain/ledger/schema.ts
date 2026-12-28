import { Type, type Static } from 'typebox';

const id = Type.Integer({ minimum: 1, maximum: 2147483647 });
const name = Type.String({ minLength: 1, maxLength: 255 });
const type = Type.Union([
  Type.Literal('investment'),
  Type.Literal('saving'),
  Type.Literal('lending'),
  Type.Literal('borrowing'),
]);
const unit = Type.Union([Type.Literal('CASH'), Type.Literal('GOLD')]);
export const createBody = Type.Object({ name, type, unit }, { additionalProperties: false });
export const updateBody = Type.Object({ name }, { additionalProperties: false });
export type CreateBody = Static<typeof createBody>;
export type UpdateBody = Static<typeof updateBody>;
const record = Type.Object({
  id,
  name,
  type,
  unit,
  balance: Type.String(),
  createdAt: Type.String({ format: 'date-time' }),
  updatedAt: Type.String({ format: 'date-time' }),
});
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
    tags: ['ledgers'],
    summary: 'List ledgers',
    response: { 200: Type.Object({ items: Type.Array(record) }), ...errors },
  },
  get: { tags: ['ledgers'], summary: 'Get a ledger', params, response: { 200: record, ...errors } },
  create: {
    tags: ['ledgers'],
    summary: 'Create a ledger',
    body: createBody,
    response: { 201: record, ...errors },
  },
  update: {
    tags: ['ledgers'],
    summary: 'Rename a ledger',
    params,
    body: updateBody,
    response: { 200: record, ...errors },
  },
  delete: {
    tags: ['ledgers'],
    summary: 'Delete an unreferenced ledger',
    params,
    response: { 204: Type.Null(), ...errors },
  },
};
