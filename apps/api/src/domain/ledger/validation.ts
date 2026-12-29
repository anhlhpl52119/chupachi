import { Decimal } from 'decimal.js';

import type { MovementBody } from './schema';

/** Shared by HTTP and development seeds; no monetary value is converted to number. */
export function normalizeMovement(body: MovementBody): MovementBody {
  if (
    !/^(?:0|[1-9][0-9]{0,23})(?:\.[0-9]{1,8})?$/.test(body.quantity) ||
    !/^(?:0|[1-9][0-9]{0,18})$/.test(body.amount)
  )
    throw new Error('Invalid amount or quantity');

  const quantity = new Decimal(body.quantity);
  const amount = new Decimal(body.amount);
  if (quantity.lte(0) || amount.gt('9223372036854775807'))
    throw new Error('Invalid amount or quantity');

  return { ...body, quantity: quantity.toFixed(), amount: amount.toFixed() };
}

export function movementRuleError(
  body: MovementBody,
  unit: string,
  opening: boolean,
): string | undefined {
  if (opening && (body.direction !== 'increase' || !new Decimal(body.amount).isZero()))
    return 'Opening movements must be increases with zero amount';

  if (unit === 'CASH' && !opening && !new Decimal(body.quantity).eq(body.amount))
    return 'CASH quantity must equal amount';

  return undefined;
}
