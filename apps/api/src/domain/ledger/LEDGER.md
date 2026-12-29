# Ledger business logic

- A ledger tracks `saving` or `investment` assets in `CASH` or `GOLD`.
- The balance is not stored on the ledger: `balance = total quantity increased − total quantity decreased`. It can be negative.
- Each ledger transaction creates a linked income/expense transaction included in reports:
  - `increase`: increases assets and creates an `outcome`.
  - `decrease`: decreases assets and creates an `income`.
- `quantity` is the asset amount and must be positive; `amount` is the value in VND. Ordinary `CASH` movements require `quantity` equal to `amount`. `GOLD` amount can be zero, such as for a gift.
- An explicit `isOpening: true` marks an opening balance for either unit. It must be an increase with zero VND amount and positive quantity. At most one opening exists per ledger, even when added after other movements. Omitting `isOpening` defaults to false on creation and preserves the existing value on update; an update may change the marker only if all resulting rules hold. Deleting an opening allows a replacement. Openings are linked to real zero-VND outcome transactions and do not change cash-flow totals. A second opening returns 409 `LEDGER_OPENING_EXISTS`.
- Creating, updating, or deleting a ledger transaction also updates its linked transaction. Linked transactions cannot be updated or deleted directly through the ordinary transactions API.
- A ledger cannot be deleted while it has ledger transactions. Income/expense reports reflect cash flow, not profit/loss or changes in total assets.
