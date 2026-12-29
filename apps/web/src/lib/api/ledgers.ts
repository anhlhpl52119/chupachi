import { api } from './index';
import { createLedgerApi } from './ledger-client';

export type { Ledger, Movement, LedgerInput, MovementInput } from './ledger-client';
export const ledgers = createLedgerApi(api);
