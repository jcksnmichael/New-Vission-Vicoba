import { auth } from '../firebase';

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
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  
  // For user-friendly messages
  let userMessage = 'An unexpected error occurred. Please try again.';
  const errorMessage = error instanceof Error ? error.message : String(error);

  if (errorMessage.includes('permission-denied') || errorMessage.includes('Missing or insufficient permissions')) {
    userMessage = 'You do not have permission to perform this action.';
  } else if (errorMessage.includes('unavailable') || errorMessage.includes('network-error')) {
    userMessage = 'Network error. Please check your connection.';
  } else if (errorMessage.includes('quota-exceeded')) {
    userMessage = 'Storage quota exceeded. Please contact support.';
  }

  // We throw a new error with the JSON string as required by the instructions
  const finalError = new Error(JSON.stringify(errInfo));
  (finalError as any).userMessage = userMessage;
  throw finalError;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message);
      if (parsed.error) {
        // If it's a FirestoreErrorInfo JSON, we might have a userMessage attached
        return (error as any).userMessage || 'A database error occurred.';
      }
    } catch {
      return error.message;
    }
  }
  return String(error);
}
