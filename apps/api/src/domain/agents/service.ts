import {
  createGateway,
  stepCountIs,
  streamText,
  tool,
  type LanguageModel,
  type ModelMessage,
  type StreamTextOnErrorCallback,
} from 'ai';
import { z } from 'zod';

import config from '../../config';
import { containsSuspiciousContent } from '../../plugins/input-guard';
import type TransactionService from '../transactions/service';

export const transactionInput = z
  .object({
    type: z.enum(['income', 'outcome']),
    amount: z
      .string()
      .regex(/^[1-9][0-9]{0,18}$/)
      .refine((value) => /^[1-9][0-9]{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n),
    transactionDate: z.iso.date(),
    note: z
      .string()
      .max(2000)
      .refine((value) => !containsSuspiciousContent(value))
      .nullable(),
  })
  .strict();

export function createTransactionTool(
  svc: Pick<TransactionService, 'saveTransaction'>,
  userId: number,
) {
  // Never retry a write inside one response, even if the model emits several calls.
  let attempted = false;
  return tool({
    description:
      'Create one unlabeled transaction for the signed-in user, only with all required details supplied by the user.',
    inputSchema: transactionInput,
    execute: async (input) => {
      if (attempted) throw new Error('Only one transaction attempt is allowed per response.');

      attempted = true;
      try {
        const record = await svc.saveTransaction({ ...input, labelIds: [] }, userId);
        return { success: true as const, transaction: record };
      } catch {
        throw new Error(
          'Transaction could not be confirmed. Check transactions before trying again.',
        );
      }
    },
  });
}

export function streamChat(
  messages: ModelMessage[],
  svc: TransactionService,
  userId: number,
  model?: LanguageModel,
  onError?: StreamTextOnErrorCallback,
) {
  const gateway = createGateway({ apiKey: config.aiGateway.apiKey });
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return streamText({
    model: model ?? gateway(config.aiGateway.model),
    system: `You are a household finance assistant. Reply in the user's language. Today in Vietnam is ${today}. For a transaction, never invent type, amount or date: ask when unclear. Amount is a positive whole number of VND. Use the tool only when the user explicitly requests a transaction and provides all required information. Resolve relative dates only when unambiguous. Do not create a transaction if the user requests labels, a different user, or multiple transactions; explain the limitation. The note is null if not supplied. Never claim a transaction was created unless the tool succeeds.`,
    messages,
    tools: { createTransaction: createTransactionTool(svc, userId) },
    stopWhen: stepCountIs(1),
    maxOutputTokens: 8192,
    maxRetries: 0,
    onError: onError ?? (() => {}),
  });
}
