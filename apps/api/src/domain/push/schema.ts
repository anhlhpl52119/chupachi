import { Type, type Static } from 'typebox';

const endpoint = Type.String({ minLength: 1, maxLength: 2048 });
const subscription = Type.Object(
  {
    endpoint,
    keys: Type.Object(
      {
        p256dh: Type.String({ pattern: '^[A-Za-z0-9_-]{87}$' }),
        auth: Type.String({ pattern: '^[A-Za-z0-9_-]{22}$' }),
      },
      { additionalProperties: false },
    ),
  },
  { additionalProperties: false },
);
const selector = Type.Object({ endpoint }, { additionalProperties: false });
export type Subscription = Static<typeof subscription>;
export type Selector = Static<typeof selector>;
const error = Type.Object({
  error: Type.Boolean(),
  statusCode: Type.Integer(),
  message: Type.String(),
  requestId: Type.Optional(Type.String()),
});
const errors = {
  400: error,
  401: error,
  404: error,
  409: error,
  429: error,
  500: error,
  502: error,
  503: error,
};
const success = Type.Object({ ok: Type.Literal(true) });
export const RouteSchema = {
  key: {
    tags: ['push'],
    summary: 'Get Web Push public key',
    response: { 200: Type.Object({ publicKey: Type.String() }), ...errors },
  },
  register: {
    tags: ['push'],
    summary: 'Register current device subscription',
    body: subscription,
    response: { 200: success, ...errors },
  },
  remove: {
    tags: ['push'],
    summary: 'Remove current device subscription',
    body: selector,
    response: { 200: success, ...errors },
  },
  test: {
    tags: ['push'],
    summary: 'Send a test push to current device',
    body: selector,
    response: { 200: success, ...errors },
  },
};
