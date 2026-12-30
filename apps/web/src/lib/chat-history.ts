import type { UIMessage } from 'ai';

export function toolFields(input: unknown) {
  if (!input || typeof input !== 'object') return [];
  const value = input as Record<string, unknown>;
  const fields: string[] = [];
  if (value.type === 'income') fields.push('Thu');
  if (value.type === 'outcome') fields.push('Chi');
  if (typeof value.amount === 'string' && /^[1-9][0-9]{0,18}$/.test(value.amount))
    fields.push(`${value.amount.replace(/\B(?=(\d{3})+(?!\d))/g, '.')} VND`);
  if (
    typeof value.transactionDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.transactionDate)
  )
    fields.push(value.transactionDate);
  return fields;
}

export function toolStatus(
  state: string,
  output: unknown,
  current: boolean,
  turn: 'working' | 'finished' | 'uncertain',
) {
  if (current && turn === 'uncertain') return 'uncertain';
  if (state === 'output-error' || state === 'output-denied') return 'uncertain';
  if (state === 'output-available') {
    if (!toolSucceeded(output)) return 'uncertain';
    return current && turn !== 'finished' ? 'working' : 'recorded';
  }
  return current && turn === 'working' ? 'working' : 'uncertain';
}

export function streamFinished(event: {
  isAbort: boolean;
  isDisconnect: boolean;
  isError: boolean;
  finishReason?: string;
}) {
  return (
    !event.isAbort &&
    !event.isDisconnect &&
    !event.isError &&
    (event.finishReason === 'stop' || event.finishReason === 'tool-calls')
  );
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
