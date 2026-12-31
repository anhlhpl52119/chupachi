import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';

import {
  APICallError,
  createUIMessageStreamResponse,
  isToolUIPart,
  type LanguageModel,
  type UIMessage,
  type UIMessageChunk,
} from 'ai';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Static } from 'typebox';

import config from '../../config';
import type TransactionService from '../transactions/service';
import { ConversationRepository, MAX_TURNS } from './repository';
import type { ChatBody, ConversationParams } from './schema';
import { streamChat } from './service';

const failure = 'The response could not be completed. Check transactions before trying again.';

function safeInput(input: unknown) {
  if (!input || typeof input !== 'object') return {};

  const record = input as Record<string, unknown>;
  return {
    type: record.type === 'income' || record.type === 'outcome' ? record.type : undefined,
    amount:
      typeof record.amount === 'string' && /^[1-9][0-9]{0,18}$/.test(record.amount)
        ? record.amount
        : undefined,
    transactionDate:
      typeof record.transactionDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(record.transactionDate)
        ? record.transactionDate
        : undefined,
  };
}

function safeMessage(message: UIMessage): UIMessage {
  return {
    id: message.id || randomUUID(),
    role: 'assistant',
    parts: message.parts.flatMap((part): UIMessage['parts'] => {
      if (part.type === 'text') return [{ type: 'text', text: part.text }];

      if (isToolUIPart(part) && part.state === 'output-available') {
        const success =
          !!part.output &&
          typeof part.output === 'object' &&
          'success' in part.output &&
          part.output.success === true;
        return [
          {
            type: 'tool-createTransaction',
            toolCallId: part.toolCallId,
            state: 'output-available',
            input: safeInput(part.input),
            output: { success },
          },
        ];
      }

      return [];
    }),
  };
}

function safeChunk(chunk: UIMessageChunk): UIMessageChunk | null {
  if (chunk.type === 'start') return { type: 'start', messageId: chunk.messageId };

  if (chunk.type === 'finish') return { type: 'finish', finishReason: chunk.finishReason };

  if (chunk.type === 'tool-input-delta') return null;

  if (chunk.type === 'tool-input-start')
    return { type: chunk.type, toolCallId: chunk.toolCallId, toolName: chunk.toolName };

  if (chunk.type === 'tool-input-error')
    return {
      type: chunk.type,
      toolCallId: chunk.toolCallId,
      toolName: chunk.toolName,
      input: safeInput(chunk.input),
      errorText: failure,
    };

  if (chunk.type === 'tool-output-error')
    return { type: chunk.type, toolCallId: chunk.toolCallId, errorText: failure };

  if (chunk.type === 'finish-step') return { type: 'finish-step' };

  if (chunk.type === 'abort') return { type: 'abort' };

  if (
    ![
      'start',
      'finish',
      'start-step',
      'text-start',
      'text-delta',
      'text-end',
      'error',
      'tool-output-denied',
    ].includes(chunk.type) &&
    chunk.type !== 'tool-input-available' &&
    chunk.type !== 'tool-output-available'
  )
    return null;

  if (chunk.type === 'tool-input-available')
    return {
      type: chunk.type,
      toolCallId: chunk.toolCallId,
      toolName: chunk.toolName,
      input: safeInput(chunk.input),
    };

  if (chunk.type === 'tool-output-available')
    return {
      type: chunk.type,
      toolCallId: chunk.toolCallId,
      output: {
        success:
          !!chunk.output &&
          typeof chunk.output === 'object' &&
          'success' in chunk.output &&
          chunk.output.success === true,
      },
    };

  if ('providerMetadata' in chunk) {
    const { providerMetadata: _metadata, ...safe } = chunk;
    return safe as UIMessageChunk;
  }

  return chunk;
}

class AgentHandler {
  private readonly conversations: ConversationRepository;

  constructor(
    private readonly app: FastifyInstance,
    private readonly svc: TransactionService,
    private readonly model?: LanguageModel,
  ) {
    this.conversations = new ConversationRepository(app.db, app.cache);
  }

  public create = async (req: FastifyRequest) => ({
    conversationId: await this.conversations.create(req.user.id),
  });

  public get = async (req: FastifyRequest<{ Params: Static<typeof ConversationParams> }>) => {
    const conversation = await this.conversations.get(req.user.id, req.params.conversationId);
    if (!conversation) throw this.app.httpErrors.notFound('Conversation not found or expired');

    const pending = conversation.pending;
    return {
      messages: [
        ...conversation.display,
        ...(pending
          ? [
              {
                id: randomUUID(),
                role: 'user' as const,
                parts: [{ type: 'text', text: pending.message }],
              },
            ]
          : []),
      ],
      pending: !!pending,
    };
  };

  public chat = async (
    req: FastifyRequest<{ Body: Static<typeof ChatBody> }>,
    reply: FastifyReply,
  ) => {
    if (!config.aiGateway.apiKey)
      throw this.app.httpErrors.serviceUnavailable('AI chat is not configured');

    const { conversationId, message } = req.body;
    const current = await this.conversations.get(req.user.id, conversationId);
    if (!current) throw this.app.httpErrors.notFound('Conversation not found or expired');

    if (current.pending)
      throw this.app.httpErrors.conflict(
        'Previous turn is incomplete; check transactions and start a new conversation',
      );

    if (current.display.length >= MAX_TURNS * 2)
      throw this.app.httpErrors.conflict('Conversation limit reached; start a new conversation');

    const claim = await this.conversations.claim(req.user.id, conversationId, message);
    if (!claim) {
      if (!(await this.conversations.get(req.user.id, conversationId)))
        throw this.app.httpErrors.notFound('Conversation not found or expired');

      throw this.app.httpErrors.conflict('Conversation is busy or has reached its limit');
    }

    const userMessage: UIMessage = {
      id: randomUUID(),
      role: 'user',
      parts: [{ type: 'text', text: message }],
    };
    const modelMessages = [
      ...claim.conversation.model,
      { role: 'user' as const, content: message },
    ];
    let failed = false;
    let responseMessage: UIMessage | undefined;
    const result = streamChat(modelMessages, this.svc, req.user.id, this.model, ({ error }) => {
      failed = true;
      req.log.error(
        { upstreamStatus: APICallError.isInstance(error) ? error.statusCode : undefined },
        'AI chat stream failed',
      );
    });
    const upstream = result.toUIMessageStream({
      sendReasoning: false,
      generateMessageId: randomUUID,
      onError: () => failure,
      onEnd: (event) => {
        responseMessage = event.responseMessage;
        if (event.isAborted || event.isCancelled || event.outcome.status === 'failed')
          failed = true;
      },
    });
    let cancelled = false;
    // Keep draining after a disconnect so a completed tool result is persisted.
    const stream = new ReadableStream<UIMessageChunk>({
      start: async (controller) => {
        let finish: UIMessageChunk | undefined;
        const deferredOutputs: UIMessageChunk[] = [];
        const emit = (chunk: UIMessageChunk) => {
          if (!cancelled) controller.enqueue(chunk);
        };
        try {
          for await (const chunk of upstream) {
            if (
              chunk.type === 'error' ||
              chunk.type === 'tool-output-error' ||
              chunk.type === 'tool-input-error' ||
              chunk.type === 'tool-output-denied' ||
              chunk.type === 'abort'
            )
              failed = true;

            if (chunk.type === 'finish') {
              finish = chunk;
              continue;
            }

            const safe = safeChunk(chunk);
            if (safe && chunk.type === 'tool-output-available') deferredOutputs.push(safe);
            else if (safe) emit(safe);
          }
          const reason = await result.finishReason;
          if (reason !== 'stop' && reason !== 'tool-calls') failed = true;

          if (!responseMessage || !finish) failed = true;

          if (!failed && responseMessage) {
            const model = [...modelMessages, ...(await result.responseMessages)];
            const display = [
              ...claim.conversation.display,
              userMessage,
              safeMessage(responseMessage),
            ];
            if (
              !(await this.conversations.complete(req.user.id, conversationId, claim.token, {
                model,
                display,
              }))
            )
              failed = true;
          }

          if (failed) emit({ type: 'error', errorText: failure });
          else if (finish) {
            for (const output of deferredOutputs) emit(output);
            const safe = safeChunk(finish);
            if (safe) emit(safe);
          }
        } catch {
          req.log.error('AI chat completion or persistence failed');
          emit({ type: 'error', errorText: failure });
        } finally {
          if (!cancelled) controller.close();
        }
      },
      cancel: () => {
        cancelled = true;
      },
    });
    const response = createUIMessageStreamResponse({ stream });
    response.headers.forEach((value, key) => reply.header(key, value));
    return reply.send(Readable.fromWeb(response.body as import('node:stream/web').ReadableStream));
  };
}

export default AgentHandler;
