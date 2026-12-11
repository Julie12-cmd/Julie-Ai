export type AuthMode = 'login' | 'signup';

export interface AuthValidationResult {
  valid: boolean;
  email: string;
  password: string;
  error?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateAuthInput(
  rawEmail: string,
  rawPassword: string,
  mode: AuthMode
): AuthValidationResult {
  const email = rawEmail.trim().toLowerCase();
  const password = rawPassword;

  if (!email) {
    return { valid: false, email, password, error: 'Please enter your email address.' };
  }
  if (!EMAIL_REGEX.test(email)) {
    return { valid: false, email, password, error: 'Please enter a valid email address (e.g., name@example.com).' };
  }
  if (!password || password.trim().length === 0) {
    return { valid: false, email, password, error: 'Please enter your password.' };
  }
  if (password.length < 6) {
    return {
      valid: false,
      email,
      password,
      error: 'Password must be at least 6 characters long.',
    };
  }
  if (mode === 'signup' && (!/[A-Za-z]/.test(password) || !/\d/.test(password))) {
    return {
      valid: false,
      email,
      password,
      error: 'For account security, please include at least one letter and one number in your password.',
    };
  }

  return { valid: true, email, password };
}

export function extractFirebaseAuthCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string') {
    return (error as { code: string }).code;
  }
  if (error instanceof Error) {
    const match = error.message.match(/auth\/[a-z-]+/i);
    if (match) return match[0].toLowerCase();
  }
  return '';
}

export function formatAuthErrorMessage(error: unknown): string {
  const code = extractFirebaseAuthCode(error);

  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please switch to Login instead.';
    case 'auth/invalid-email':
      return 'That email address is not valid. Please check for typos and try again.';
    case 'auth/weak-password':
      return 'Password is too weak. Please choose at least 6 characters with letters and numbers.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your credentials or create a new account.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support for assistance.';
    case 'auth/too-many-requests':
      return 'Too many login attempts. Please wait a minute and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In was cancelled before completing.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in request was replaced by a newer attempt. Please try again.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Please allow pop-ups or try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in your Firebase Console (Authentication → Sign-in method → Email/Password).';
    case 'auth/unauthorized-domain':
      return 'This app domain is not authorized in Firebase Console (Authentication → Settings → Authorized domains).';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase. Please check your internet connection and try again.';
    default:
      if (error instanceof Error && error.message && !error.message.startsWith('Firebase:')) {
        return error.message;
      }
      return 'Authentication could not be completed. Please try again.';
  }
}
