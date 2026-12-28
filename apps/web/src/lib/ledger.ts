import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { Decimal } from 'decimal.js';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(isoWeek);

// Calendar dates are determined in Vietnam, independent of the device timezone.
export function vietnamDates(now = new Date()) {
  const date = dayjs(now).tz('Asia/Ho_Chi_Minh');
  return {
    today: date.format('YYYY-MM-DD'),
    from: date.startOf('month').format('YYYY-MM-DD'),
    to: date.endOf('month').format('YYYY-MM-DD'),
  };
}

export function vietnamWeek(date: string) {
  const monday = dayjs.utc(date).startOf('isoWeek');
  return ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((label, index) => ({
    label,
    date: monday.add(index, 'day').format('YYYY-MM-DD'),
  }));
}

export function formatAmount(amount: string) {
  // String grouping avoids both floating point conversion and Decimal precision rounding.
  return `${amount.replace(/\B(?=(\d{3})+(?!\d))/g, '.')} ₫`;
}
export function validAmount(amount: string) {
  return /^\d+$/.test(amount) && new Decimal(amount).gt(0);
}
