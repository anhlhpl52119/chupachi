import { Decimal } from 'decimal.js';

import type { Ledger, MovementInput } from './api/ledgers';

export function movementError(
  body: MovementInput,
  unit: Ledger['unit'],
  hasOtherOpening: boolean,
): string | null {
  if (
    !/^(?:0|[1-9]\d{0,23})(?:\.\d{1,8})?$/.test(body.quantity) ||
    new Decimal(body.quantity).lte(0)
  )
    return 'Số lượng phải lớn hơn 0, tối đa 8 chữ số thập phân.';
  if (
    !/^(?:0|[1-9]\d{0,18})$/.test(body.amount) ||
    new Decimal(body.amount).gt('9223372036854775807')
  )
    return 'Số tiền phải là số nguyên VND hợp lệ.';
  if (body.isOpening && hasOtherOpening) return 'Sổ đã có số dư đầu kỳ.';
  if (body.isOpening && (body.direction !== 'increase' || !new Decimal(body.amount).isZero()))
    return 'Số dư đầu kỳ phải là tăng và có giá trị tiền bằng 0.';
  if (!body.isOpening && unit === 'CASH' && !new Decimal(body.quantity).eq(body.amount))
    return 'Với tiền mặt, số lượng phải bằng số tiền VND.';
  if (!body.transactionDate) return 'Vui lòng chọn ngày giao dịch.';
  return null;
}
