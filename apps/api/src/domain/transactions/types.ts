import type { Static } from 'typebox';

import type { Data } from './schema';

export type CreateTransaction = Static<typeof Data.createBody>;
export type UpdateTransaction = Static<typeof Data.updateBody>;
export type TransactionIdParams = Static<typeof Data.idParams>;
export type TransactionListQuery = Static<typeof Data.listQuery>;
export type CreateTransactionLabel = Static<typeof Data.createLabelBody>;
