export const Relationship = {
  HUSBAND: 'HUSBAND',
  WIFE: 'WIFE',
} as const;

export type Relationship = (typeof Relationship)[keyof typeof Relationship];

// Vietnamese domestic mobile numbers and international E.164 numbers.
export const PHONE_PATTERN = '^(?:0[35789][0-9]{8}|\\+[1-9][0-9]{7,14})$';

export function normalizePhone(phone: string): string {
  return phone.startsWith('0') ? `+84${phone.slice(1)}` : phone;
}
