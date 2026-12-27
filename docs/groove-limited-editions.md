# Groove District limited editions

Design proposal only. All current shop items stay available in every color.

## First release

Try a separate Gold Top Hat with 100 numbered copies at 5,000 Groove Coins each. Keep the five existing top hat colors in the regular shop. A color change on an existing hat cannot unlock the limited edition.

Let anyone try it on. Show the supply and price before purchase, for example “34 of 100 left” and “5,000 Groove Coins.” Require a signed-in account and limit purchases to one per account. Show the owner's permanent number in the shop and Edit Avatar, for example “No. 037 / 100.” After sellout, keep the display model visible with “Sold out” and let owners continue to equip it. No trading or resale in the first release.

## Before enabling sales

1. Validate coin earnings on the server. Today's game accepts player-reported battle points, which makes a scarce item vulnerable to unfair claims. Reconcile existing balances and move earning and spending to a server-controlled ledger before offering a limited run.
2. Create a dedicated edition record in Supabase with a fixed supply, price and availability window. Track ownership by account ID with unique constraints on edition and serial, and edition and account. Keep private and live inventories separate.
3. Use one transaction for a purchase. Check the active account and existing ownership, lock the edition and balance in a consistent order, verify stock and funds, then debit, assign the next serial and save the receipt together. A retry after an interrupted response should return the same receipt without a second charge.
4. Refresh the supply on shop entry and after a claim. Keep the final stock decision on the server. If the last copy sells while someone is trying it on, explain the sellout and leave their balance unchanged.
5. Track try-ons, successful sales, unsuccessful claims, unique owners and time to sell out. Review those numbers before proposing a second edition.

## Release checks

- Race two accounts for the last copy. Exactly one succeeds and pays.
- Repeat a purchase from two devices on the same account. The account gets one serial and pays once.
- Verify that guests, insufficient funds and canceled transactions consume no inventory.
- Test expiration, switching accounts, reload after a lost response, and restoration of the same serial on another device.
- Confirm that regular colors stay available, and that a sold-out edition remains wearable in the district and in battles.
