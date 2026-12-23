import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export interface AuthErrorDetails {
  code: string;
  message: string;
  canTryRedirect: boolean;
}

export function formatAuthError(error: unknown): AuthErrorDetails {
  const code =
    typeof error === 'object' && error !== null && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error);
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        message: `This domain (${host}) is not authorized in Firebase. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`,
        canTryRedirect: false,
      };
    case 'auth/popup-blocked':
      return {
        code,
        message: 'Sign-in popup was blocked by your browser. Tap "Try redirect sign-in" below.',
        canTryRedirect: true,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'Sign-in popup closed before finishing. On phones, tap "Try redirect sign-in" below if this keeps happening.',
        canTryRedirect: true,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'Another sign-in request interrupted this one. Please try again.',
        canTryRedirect: true,
      };
    case 'auth/operation-not-supported-in-this-environment':
      return {
        code,
        message: 'Popup sign-in is not supported in this browser or app view. Tap "Try redirect sign-in" or open in Chrome.',
        canTryRedirect: true,
      };
    case 'auth/web-storage-unsupported':
      return {
        code,
        message: 'Browser cookies or storage are blocked. Enable cookies/storage and open the site directly in Chrome.',
        canTryRedirect: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'Network error while connecting to Google sign-in. Check your internet connection and try again.',
        canTryRedirect: false,
      };
    case 'auth/internal-error':
      return {
        code,
        message: 'Google sign-in hit a temporary error. Tap "Try redirect sign-in" or open the app in Chrome.',
        canTryRedirect: true,
      };
    default:
      return {
        code: code || 'auth/unknown',
        message: rawMessage || 'Could not sign in with Google.',
        canTryRedirect: true,
      };
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function formatFirestoreErrorMessage(error: unknown, operationType?: OperationType): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';
  const msg = error instanceof Error ? error.message : String(error);

  if (code === 'permission-denied' || msg.includes('permission-denied')) {
    return 'Permission denied. Please sign in with a verified Google account that owns this data.';
  }
  if (code === 'unavailable' || code === 'deadline-exceeded' || msg.includes('offline') || msg.includes('network')) {
    return 'Connection interrupted. Your entries are still here—check your internet and try again.';
  }
  if (code === 'aborted' || code === 'failed-precondition') {
    return 'Another update changed this record at the same time. Please retry.';
  }
  if (code === 'resource-exhausted' || msg.toLowerCase().includes('quota')) {
    return 'Daily database quota reached. Please try again after the quota resets.';
  }
  if (code === 'unauthenticated' || msg === 'AUTH_REQUIRED') {
    return 'Please sign in with Google to save changes.';
  }
  if (
    msg === 'DUPLICATE_INVOICE_NUMBER' ||
    msg.startsWith('OVERPAYMENT:') ||
    msg.startsWith('REFUND_EXCEEDS_PAID:') ||
    msg.startsWith('INVOICE_CANCELLED') ||
    msg.startsWith('PAYMENT_ALREADY_VOIDED') ||
    msg.startsWith('PAYMENT_NOT_FOUND')
  ) {
    return msg;
  }
  return operationType
    ? `Unable to complete ${operationType} right now. Please check your connection and try again.`
    : 'Unable to save right now. Please try again.';
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const code =
    typeof error === 'object' && error !== null && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : 'unknown';
  // Log only non-PII diagnostic metadata (never email, customer names, mobiles, or financial payloads).
  const safeCollection = path ? path.split('/')[0] : 'unknown';
  const safeMeta = {
    code,
    operationType,
    collection: safeCollection,
    isAuthenticated: Boolean(auth.currentUser),
    emailVerified: Boolean(auth.currentUser?.emailVerified),
  };
  console.error('Database operation failed:', safeMeta);

  const friendly = formatFirestoreErrorMessage(error, operationType);
  const err = new Error(friendly);
  (err as Error & { code?: string }).code = code;
  throw err;
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase connection check: client appears offline.');
    }
  }
}

void testConnection();
