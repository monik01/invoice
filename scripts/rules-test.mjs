/**
 * Firebase Emulator Suite Security & Transaction Rules Verification Script
 *
 * Prerequisites (in a Java 11+ development environment):
 *   1. npm install --save-dev @firebase/rules-unit-testing
 *   2. firebase emulators:exec --only auth,firestore "node scripts/rules-test.mjs"
 *
 * NOTE: This script does NOT touch production data. It runs strictly against the
 * local Firestore & Auth emulators using a synthetic demo project ID.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

const PROJECT_ID = 'demo-kcpatel-security-test';
const OWNER_UID = 'owner_uid_001';
const OTHER_UID = 'attacker_uid_002';
const UNVERIFIED_UID = 'unverified_uid_003';

const rules = fs.readFileSync('firestore.rules', 'utf8');

const testEnv = await initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: {
    rules,
    host: '127.0.0.1',
    port: 8080,
  },
});

const results = [];
async function run(name, fn) {
  try {
    await fn();
    results.push({ name, status: 'PASS' });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, status: 'FAIL', error: err instanceof Error ? err.message : String(err) });
    console.error(`FAIL: ${name} ->`, err);
  }
}

try {
  await testEnv.clearFirestore();

  const anonDb = testEnv.unauthenticatedContext().firestore();
  const ownerDb = testEnv.authenticatedContext(OWNER_UID, { email: 'owner@example.com', email_verified: true }).firestore();
  const otherDb = testEnv.authenticatedContext(OTHER_UID, { email: 'other@example.com', email_verified: true }).firestore();
  const unverifiedDb = testEnv.authenticatedContext(UNVERIFIED_UID, { email: 'uv@example.com', email_verified: false }).firestore();

  const baseCustomer = (ownerId = OWNER_UID) => ({
    ownerId,
    name: 'Test Customer',
    mobile: '9999999999',
    address: 'Main Road',
    villageOrCity: 'Anand',
    gstin: '',
    totalPurchases: 6000,
    totalPaid: 2000,
    balanceDue: 4000,
    invoiceCount: 1,
    isArchived: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const baseInvoice = (ownerId = OWNER_UID, customerId = 'cust_1') => ({
    ownerId,
    invoiceNumber: '1',
    invoiceNumberNumeric: 1,
    customerId,
    customerName: 'Test Customer',
    customerMobile: '9999999999',
    customerAddress: 'Main Road',
    customerVillage: 'Anand',
    customerGstin: '',
    invoiceDate: '2026-12-22',
    deliveryDate: '2026-12-22',
    deliveryLocation: 'Site A',
    vehicleNumber: 'GJ-06-AB-1234',
    description: '',
    items: [{ id: 'li_1', name: 'White Sand', quantity: 1, unit: 'Brass', rate: 6000, amount: 6000 }],
    subtotal: 6000,
    discount: 0,
    additionalCharges: 0,
    transportCharges: 0,
    taxPercent: 0,
    taxAmount: 0,
    grandTotal: 6000,
    amountPaid: 2000,
    balanceDue: 4000,
    paymentStatus: 'partially_paid',
    status: 'active',
    cancelReason: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const basePayment = (ownerId = OWNER_UID, invoiceId = 'inv_1', customerId = 'cust_1', amount = 2000, entryType = 'payment') => ({
    ownerId,
    invoiceId,
    invoiceNumber: '1',
    customerId,
    customerName: 'Test Customer',
    amount,
    paymentDate: '2026-12-22',
    method: 'cash',
    notes: 'Test receipt',
    entryType,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await run('Unauthenticated customer read denied', () =>
    assertFails(getDoc(doc(anonDb, 'customers', 'cust_1'))),
  );
  await run('Unauthenticated customer write denied', () =>
    assertFails(setDoc(doc(anonDb, 'customers', 'cust_anon'), baseCustomer())),
  );
  await run('Unverified email write denied', () =>
    assertFails(setDoc(doc(unverifiedDb, 'customers', 'cust_uv'), baseCustomer(UNVERIFIED_UID))),
  );
  await run('Authorized owner creates customer', () =>
    assertSucceeds(setDoc(doc(ownerDb, 'customers', 'cust_1'), baseCustomer())),
  );
  await run('Unauthorized user cannot read owner customer', () =>
    assertFails(getDoc(doc(otherDb, 'customers', 'cust_1'))),
  );
  await run('Unauthorized user cannot modify owner customer', () =>
    assertFails(updateDoc(doc(otherDb, 'customers', 'cust_1'), { name: 'Hacked', updatedAt: serverTimestamp() })),
  );
  await run('Owner creates invoice + lock + initial payment', async () => {
    await assertSucceeds(setDoc(doc(ownerDb, 'invoiceNumbers', `${OWNER_UID}_1`), {
      ownerId: OWNER_UID,
      invoiceId: 'inv_1',
      invoiceNumber: '1',
      createdAt: serverTimestamp(),
    }));
    await assertSucceeds(setDoc(doc(ownerDb, 'invoices', 'inv_1'), baseInvoice()));
    await assertSucceeds(setDoc(doc(ownerDb, 'payments', 'pay_1'), basePayment()));
  });
  await run('Unauthorized user cannot read owner invoice', () =>
    assertFails(getDoc(doc(otherDb, 'invoices', 'inv_1'))),
  );
  await run('Duplicate invoice lock overwrite denied', () =>
    assertFails(updateDoc(doc(ownerDb, 'invoiceNumbers', `${OWNER_UID}_1`), { invoiceId: 'inv_2' })),
  );
  await run('Negative financial amount rejected by rules', () =>
    assertFails(setDoc(doc(ownerDb, 'invoices', 'inv_neg'), { ...baseInvoice(), grandTotal: -100 })),
  );
  await run('Hard delete on payment history denied', () =>
    assertFails(deleteDoc(doc(ownerDb, 'payments', 'pay_1'))),
  );
  await run('Hard delete on invoice denied', () =>
    assertFails(deleteDoc(doc(ownerDb, 'invoices', 'inv_1'))),
  );
  await run('Direct amount modification on historical payment denied', () =>
    assertFails(updateDoc(doc(ownerDb, 'payments', 'pay_1'), { amount: 9999, updatedAt: serverTimestamp() })),
  );
  await run('Customer archive update allowed', () =>
    assertSucceeds(updateDoc(doc(ownerDb, 'customers', 'cust_1'), { isArchived: true, updatedAt: serverTimestamp() })),
  );
  await run('Refund entry on active invoice allowed', () =>
    assertSucceeds(setDoc(doc(ownerDb, 'payments', 'ref_1'), basePayment(OWNER_UID, 'inv_1', 'cust_1', 500, 'refund'))),
  );
  await run('Payment voiding allowed once, then locked', async () => {
    await assertSucceeds(updateDoc(doc(ownerDb, 'payments', 'pay_1'), {
      status: 'voided',
      voidReason: 'Duplicate entry',
      voidedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
    await assertFails(updateDoc(doc(ownerDb, 'payments', 'pay_1'), {
      notes: 'Tamper after void',
      updatedAt: serverTimestamp(),
    }));
  });
  await run('Invoice cancellation allowed once, then locked', async () => {
    await assertSucceeds(updateDoc(doc(ownerDb, 'invoices', 'inv_1'), {
      status: 'cancelled',
      paymentStatus: 'cancelled',
      cancelReason: 'Order returned',
      balanceDue: 0,
      updatedAt: serverTimestamp(),
    }));
    await assertFails(updateDoc(doc(ownerDb, 'invoices', 'inv_1'), {
      customerName: 'Edited After Cancel',
      updatedAt: serverTimestamp(),
    }));
  });
  await run('KNOWN GAP CHECK: refund invoice-balance update after cancel is currently denied', () =>
    assertFails(updateDoc(doc(ownerDb, 'invoices', 'inv_1'), {
      amountPaid: 1500,
      balanceDue: 0,
      paymentStatus: 'cancelled',
      updatedAt: serverTimestamp(),
    })),
  );

  const failed = results.filter((r) => r.status === 'FAIL');
  assert.equal(failed.length, 0, `${failed.length} test(s) failed`);
  console.log(`\nALL ${results.length} EMULATOR TESTS PASSED.`);
} finally {
  await testEnv.cleanup();
}
