# Trusted Backend Migration Plan (Firebase Cloud Functions v2)

> **Status:** Planning document only. No backend services have been deployed and no production data has been modified.

## 1. Why Move Sensitive Financial Writes to a Trusted Backend
Today, financial invariants are enforced by client-side TypeScript transactions (`src/services/db.ts`) plus `firestore.rules`. Firestore Rules can validate field types, ranges, ownership, and immutability, **but they cannot reliably recompute line-item sums, enforce cross-document overpayment ceilings against `payments/`, or guarantee server-generated sequential invoice numbers**. Moving these mutations behind HTTPS Callable Cloud Functions (`onCall`) ensures a tampered client cannot forge totals or bypass accounting rules.

## 2. Operations That Must Move

| Operation | Current Location | Target Cloud Function | Why It Must Be Server-Side |
|---|---|---|---|
| `createInvoiceAtomic` | `src/services/db.ts` | `createInvoice` (`onCall`) | Recompute line totals, discount, tax, and `grandTotal` server-side; allocate sequential invoice number & lock atomically; verify idempotency key |
| `updateInvoiceDetails` | `src/services/db.ts` | `updateInvoice` (`onCall`) | Block `grandTotal < live amountPaid` (or emit structured credit/refund prompt); keep `amountPaid` strictly derived from payment ledger |
| `cancelInvoiceRecord` | `src/services/db.ts` | `cancelInvoice` (`onCall`) | Check `amountPaid > 0`, flag refund-pending state, write immutable audit log entry, update customer aggregates atomically |
| `recordPayment` | `src/services/db.ts` | `recordPayment` (`onCall`) | Enforce idempotency key, overpayment ceiling, refund ceiling (including refunds on cancelled invoices via server privileges without weakening client rules), update customer totals in the same transaction |
| `voidPayment` | `src/services/db.ts` | `voidPayment` (`onCall`) | Atomically void payment, update invoice `amountPaid`/`balanceDue`, AND update customer aggregates inside the same transaction |
| `syncCustomerAggregates` | `src/services/db.ts` | `reconcileCustomer` (`onCall` + scheduled) | Remove `limit(500)` client cap; use Firestore aggregation queries or unbounded server pagination |
| Scheduled Backups | Manual JSON download | Scheduled Export (Cloud Scheduler) | Automated daily exports with 30-day retention into a restricted Cloud Storage bucket |

Read-only queries (`onSnapshot` listeners for dashboard/lists) and non-financial edits (customer contact info, material catalog, branding uploads) can remain client-side under `firestore.rules`.

## 3. Prerequisites & Permissions
1. **Billing Plan:** Firebase project `gen-lang-client-0613659995` must be on the **Blaze (Pay-As-You-Go)** plan (Cloud Functions, Cloud Scheduler, and scheduled Firestore exports require Blaze).
2. **Database Target:** Always pass explicit database ID `ai-studio-5052b6fb-d018-4c3f-bfe2-13094c7fb406` to `getFirestore(app, DATABASE_ID)` in Admin SDK initialization.
3. **Least-Privilege IAM Service Account:**
   - Runtime service account for functions: `roles/datastore.user` (Firestore read/write only — no Project Owner/Editor).
   - Scheduled backup service account: `roles/datastore.importExportAdmin` + `roles/storage.objectCreator` scoped to the backup bucket only.
   - **Never** embed service-account JSON keys or Admin SDK credentials in frontend code or `VITE_*` variables.
4. **Auth Verification in Every Function:**
   - Reject if `!request.auth` or `request.auth.token.email_verified !== true`.
   - Scope every read/write strictly to `request.auth.uid == doc.ownerId`.
   - Enable **Firebase App Check** (reCAPTCHA Enterprise) in production to block automated abuse.

## 4. Backward Compatibility Strategy (Zero Downtime)
1. **Keep identical Firestore document schemas:** Cloud Functions write the exact same field names/types already defined in `firebase-blueprint.json` plus optional `auditLog` subcollection documents (`/invoices/{id}/audit/{eventId}`).
2. **Phase 1 — Shadow deployment:** Deploy Cloud Functions to a staging Firebase project first; run Emulator & integration tests against a restored backup copy.
3. **Phase 2 — Feature-flagged client switch:** Add a runtime flag (`VITE_USE_CLOUD_FUNCTIONS=true`) in `src/services/db.ts`. When `false`, existing client transactions continue working identically. Existing mobile/PWA cached clients remain unaffected.
4. **Phase 3 — Lock down direct financial writes:** Once 100% of active clients run the Cloud Functions build, tighten `firestore.rules` on `/invoices`, `/payments`, and `/invoiceNumbers` to `allow create, update, delete: if false;` (reads remain owner-scoped; Admin SDK bypasses rules inside verified functions).

## 5. Rollback Plan
- **Client/Function bug before Phase 3:** Set `VITE_USE_CLOUD_FUNCTIONS=false` and republish the prior Netlify deploy (**Netlify → Deploys → Publish deploy**). Data schema is unchanged, so older clients immediately resume safely.
- **After Phase 3:** Redeploy the prior `firestore.rules` commit from Git (`firebase deploy --only firestore:rules`), then republish the previous Netlify deploy.
- **Data corruption:** Restore the pre-migration Cloud Storage export or verified JSON backup into a staging DB first, validate invoice/payment sums, then promote/re-import.

## 6. Known Gaps to Fix Alongside Migration
1. **Refund on cancelled invoice:** Currently `firestore.rules` blocks ALL `invoices` updates when `existing().status == 'active'` is false, so recording a refund against a cancelled invoice fails with `PERMISSION_DENIED`.
2. **Editing invoice below `amountPaid`:** `updateInvoiceDetails` currently clamps `balanceDue` to `0` instead of rejecting or flagging an overpayment/credit.
3. **Customer aggregate consistency:** `voidPayment` updates customer totals outside the transaction; `syncCustomerAggregates` caps queries at `limit(500)`.
4. **Cancelling a paid invoice:** Should warn users and prompt for refund tracking when `amountPaid > 0`.
