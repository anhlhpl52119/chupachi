import type { UIMessage } from 'ai';

export function toolSummary(input: unknown) {
  if (!input || typeof input !== 'object') return '';
  const value = input as Record<string, unknown>;
  if (typeof value.amount !== 'string' || typeof value.transactionDate !== 'string') return '';
  let kind = 'Giao dịch';
  if (value.type === 'income') kind = 'Thu';
  if (value.type === 'outcome') kind = 'Chi';
  return `${kind}: ${value.amount.slice(0, 32)} VND · ${value.transactionDate.slice(0, 32)}`;
}

export function toolSucceeded(output: unknown) {
  return !!output && typeof output === 'object' && 'success' in output && output.success === true;
}

// The server owns all prior turns, including model reasoning and tool results.
export function chatRequest(conversationId: string, messages: UIMessage[]) {
  const latest = messages.at(-1);
  if (!conversationId || latest?.role !== 'user') throw new Error('Invalid chat request');
  const message = latest.parts
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('');
  if (!message.trim()) throw new Error('Invalid chat request');
  return { conversationId, message };
}
