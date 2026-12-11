import test from 'node:test';
import assert from 'node:assert/strict';
import { formatAuthErrorMessage, validateAuthInput } from './authLogic';

test('validateAuthInput rejects invalid email and weak passwords', () => {
  assert.equal(validateAuthInput('', 'Secret123', 'login').valid, false);
  assert.equal(validateAuthInput('not-an-email', 'Secret123', 'login').valid, false);
  assert.equal(validateAuthInput('user@example.com', '12345', 'login').valid, false);
  assert.equal(validateAuthInput('user@example.com', 'abcdef', 'signup').valid, false);
  assert.equal(validateAuthInput('user@example.com', '123456', 'signup').valid, false);
});

test('validateAuthInput accepts valid credentials and normalizes email', () => {
  const signup = validateAuthInput('  Creator@Example.COM ', 'Sandy@2002', 'signup');
  assert.equal(signup.valid, true);
  assert.equal(signup.email, 'creator@example.com');

  const login = validateAuthInput('user@example.com', 'simplepass', 'login');
  assert.equal(login.valid, true);
});

test('formatAuthErrorMessage maps Firebase auth codes to clear user-friendly copy', () => {
  assert.match(
    formatAuthErrorMessage({ code: 'auth/email-already-in-use' }),
    /already exists/i
  );
  assert.match(
    formatAuthErrorMessage({ code: 'auth/invalid-credential' }),
    /Incorrect email or password/i
  );
  assert.match(
    formatAuthErrorMessage({ code: 'auth/popup-closed-by-user' }),
    /cancelled/i
  );
  assert.match(
    formatAuthErrorMessage({ code: 'auth/operation-not-allowed' }),
    /Firebase Console/i
  );
  assert.match(
    formatAuthErrorMessage(new Error('Firebase: Error (auth/network-request-failed).')),
    /internet connection/i
  );
});
