import { Type } from 'typebox';

const id = Type.String({ format: 'uuid' });
export const ChatBody = Type.Object(
  {
    conversationId: id,
    message: Type.String({ minLength: 1, maxLength: 8000, pattern: '\\S' }),
  },
  { additionalProperties: false },
);
export const ConversationParams = Type.Object(
  { conversationId: id },
  { additionalProperties: false },
);

const error = Type.Object({
  error: Type.Boolean(),
  statusCode: Type.Integer(),
  message: Type.String(),
  code: Type.Optional(Type.String()),
  requestId: Type.Optional(Type.String()),
});
const commonErrors = {
  400: error,
  401: error,
  403: error,
  404: error,
  409: error,
  500: error,
  503: error,
};
const displayMessage = Type.Object({
  id: Type.String(),
  role: Type.Union([Type.Literal('user'), Type.Literal('assistant')]),
  parts: Type.Array(Type.Unknown()),
});
export const RouteSchema = {
  create: {
    tags: ['agents'],
    summary: 'Create a conversation',
    response: { 200: Type.Object({ conversationId: id }), ...commonErrors },
  },
  get: {
    tags: ['agents'],
    summary: 'Restore a conversation',
    params: ConversationParams,
    response: {
      200: Type.Object({ messages: Type.Array(displayMessage), pending: Type.Boolean() }),
      ...commonErrors,
    },
  },
  chat: {
    tags: ['agents'],
    summary: 'Stream an assistant response',
    body: ChatBody,
    response: {
      200: { content: { 'text/event-stream': { schema: Type.String() } } },
      ...commonErrors,
    },
  },
};
