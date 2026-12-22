# Security Specification — Kirit.C.Patel. Building Material Billing

## Data Invariants
1. Every document across `users`, `customers`, `materials`, `invoices`, `payments`, and `invoiceNumbers` is strictly isolated to its `ownerId` (`request.auth.uid`).
2. Write operations require an authenticated, email-verified user (`request.auth.token.email_verified == true`).
3. Document IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` characters.
4. `ownerId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. Invoice line items are bounded to `1..30` items per document; all financial values are numeric and non-negative.
6. Cancelled invoices (`status == 'cancelled'`) are terminally locked and cannot be updated again.
7. `invoiceNumbers/{lockId}` documents are immutable (`allow update: if false;`) to prevent duplicate invoice numbers.
8. PII (customer mobile, address, GSTIN, owner settings) is never readable by non-owners.
9. All `allow list` rules explicitly enforce `resource.data.ownerId == request.auth.uid`.

## Dirty Dozen Test Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read** on `/customers/cust_1`
2. **Cross-tenant read** (`userB` reading `userA`'s `/invoices/inv_1`)
3. **Unverified email write** (`email_verified: false` creating `/customers/cust_2`)
4. **Owner spoofing** (creating `/customers/cust_3` with `ownerId: "victimUid"`)
5. **Shadow field injection** (adding `isAdmin: true` to `/users/{uid}`)
6. **ID poisoning** (creating `/materials/<200-char-invalid-id>`)
7. **Client timestamp forgery** (`createdAt` set to custom past date instead of `request.time`)
8. **Negative financial amount** (`grandTotal: -500` on `/invoices/inv_2`)
9. **Unbounded items array** (`items` with 35 entries on `/invoices/inv_3`)
10. **Modifying cancelled invoice** (updating an invoice where `existing().status == 'cancelled'`)
11. **Duplicate invoice lock overwrite** (`update` on `/invoiceNumbers/lock_1`)
12. **Blanket list scraping** (`list` on `/payments` without filtering `where('ownerId', '==', uid)`)
