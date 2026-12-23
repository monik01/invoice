# Operations, Backup, Security & Deployment Guide

This guide covers database integrity, backup/recovery, security verification, environment separation, and Netlify deployment for **K.C. Patel Building Material Supply**.

## 1. Existing Firestore Database Structure
All collections are strictly isolated by `ownerId` (`request.auth.uid`):

- `/users/{userId}` — Business settings, logos, invoice prefix, and `nextInvoiceNumber` counter (delete blocked).
- `/customers/{customerId}` — Customer ledger and cached totals (`totalPurchases`, `totalPaid`, `balanceDue`, `invoiceCount`, optional `isArchived`). Customers with linked invoices are archived instead of permanently deleted.
- `/materials/{materialId}` — Material catalog (`isActive` flag supports archiving without deleting).
- `/invoices/{invoiceId}` — Sales invoices with bounded `items` (1–30 items), totals, `status` (`active` | `cancelled`), and immutable lock on cancelled invoices (delete blocked).
- `/payments/{paymentId}` — Non-destructive payment and refund ledger (`entryType`: `payment` | `refund`, `status`: `active` | `voided`, `voidReason`, `voidedAt`). Hard deletion is blocked at the Firestore rules level; reversals mark a record `voided`.
- `/invoiceNumbers/{uid}_{number}` — Immutable unique-invoice-number locks (`allow update: if false;`) preventing duplicates under concurrent creation.

### Composite Indexes
Declared in `firestore.indexes.json`:
- `invoices`: `(ownerId ASC, customerId ASC)`
- `invoices`: `(ownerId ASC, invoiceDate DESC)`
- `payments`: `(ownerId ASC, paymentDate DESC)`
- `payments`: `(ownerId ASC, invoiceId ASC)`

Deploy indexes with Firebase CLI:
```bash
firebase deploy --only firestore:indexes --project gen-lang-client-0613659995
```

## 2. Backup, Retention & Recovery Procedure

### In-App Manual Backup (Available Today)
1. Open **Settings → Backup & Restore → Download Backup**.
2. Store the exported `KCP_Billing_Backup_YYYY-MM-DD.json` in a secure location (e.g., encrypted Google Drive / offline drive).
3. **Recommended retention:** keep daily backups for 30 days, weekly backups for 12 weeks, and monthly backups for 12 months.

### Before Any Migration or Schema Change
1. Export a full Firestore snapshot to a Cloud Storage bucket (or download an in-app JSON backup).
2. Test restoring the snapshot into a **separate test Firebase project or Firestore Emulator** before touching production.
3. Never run destructive migrations against the production database `ai-studio-5052b6fb-d018-4c3f-bfe2-13094c7fb406`.

### Scheduled Cloud Backups (External GCP/Firebase Configuration Required)
Scheduled automated backups require Google Cloud Billing (Blaze plan) and a Cloud Storage backup bucket:
```bash
gcloud firestore backups schedules create \
  --database=ai-studio-5052b6fb-d018-4c3f-bfe2-13094c7fb406 \
  --recurrence=daily \
  --retention=30d
```
Or schedule `gcloud firestore export gs://<BACKUP_BUCKET>/kcp-billing` via Cloud Scheduler + Cloud Functions.

### Restore Procedure (Accidental Deletion / Corruption)
- **Option A — In-app JSON restore (single owner):** Open **Settings → Restore Backup**, select the verified JSON backup, review the record counts in the confirmation modal, and confirm. Always download a fresh backup first.
- **Option B — Full Firestore PITR / Export restore:**
  ```bash
  gcloud firestore import gs://<BACKUP_BUCKET>/<EXPORT_PREFIX> \
    --database=ai-studio-5052b6fb-d018-4c3f-bfe2-13094c7fb406
  ```
  Restore into a staging database first to verify counts and balances before switching traffic.

## 3. Environment Separation & Secrets
- **No Firebase Admin SDK credentials, service-account private keys, or database passwords exist in the frontend.**
- Client-side Firebase web config (`firebase-applet-config.json`) contains only public browser identifiers restricted by Firestore Security Rules and Firebase Authorized Domains.
- Separate environments by maintaining distinct Firebase projects (staging vs production) and replacing `firebase-applet-config.json` per environment during CI/CD builds.
- `.env.example` documents runtime variables used in the AI Studio host environment. No secret keys are prefixed with `VITE_`.

## 4. Netlify Build, Deployment & Rollback

### Build Settings
- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **Node version:** `20` or newer
- Netlify headers (`public/_headers`) and SPA fallback (`public/_redirects`) are copied into `dist/` automatically during build.

### Firebase Domain Setup (Required for Phone / Production Login)
Add your exact Netlify hostname (for example `your-site.netlify.app` and any custom domain) under:
**Firebase Console → Authentication → Settings → Authorized domains** for project `gen-lang-client-0613659995`.

### Rollback Procedure
1. Open **Netlify Dashboard → Deploys**.
2. Select the last known working production deploy.
3. Click **Publish deploy** to roll back immediately (zero rebuild delay).
4. If Firestore rules caused a regression, redeploy the previous `firestore.rules` revision from Git:
   ```bash
   git checkout <good-commit> -- firestore.rules
   firebase deploy --only firestore:rules --project gen-lang-client-0613659995
   ```

## 5. Security Rules & Emulator Verification
Static lint runs locally:
```bash
npx eslint firestore.rules
```
To execute full runtime Security Rules tests (requires Java 11+ and Firebase CLI):
```bash
firebase emulators:exec --only auth,firestore "npx tsx scripts/rules-test.ts"
```
Verify:
- Unauthenticated reads/writes are denied across all 6 collections.
- Cross-owner reads/writes are denied (`userB` accessing `userA` records).
- Unverified email writes are denied.
- Hard deletes on `/invoices/*`, `/users/*`, and `/payments/*` are denied.
- Updates to cancelled invoices or voided payments are denied.

## 6. Dependency Security Note
- `bun audit` reports 2 high advisories in `xlsx@0.18.5` (SheetJS removed newer versions from npm). In this app, `xlsx` is used **only for exporting reports (`XLSX.writeFile`)** and never parses untrusted uploaded Excel files. Consider migrating report export to `exceljs` or pure CSV if Excel import is ever added.
- 3 moderate advisories are inside transitive build/lint tooling (`glob`, `minimatch` via `vite-plugin-pwa`, `eslint`, and `@firebase/eslint-plugin-security-rules`) and are not bundled into the browser app.

## 7. Error Monitoring Policy
- Application error handlers (`src/firebase.ts`) log only non-PII diagnostic fields (`code`, `operationType`, `collection`, `isAuthenticated`, `emailVerified`).
- Customer names, mobile numbers, addresses, GSTINs, emails, and financial amounts are intentionally excluded from error logs.
