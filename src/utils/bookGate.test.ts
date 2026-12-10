import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOK_FLIP_SEQUENCE,
  COLOR_DURATION_MS,
  canOpenSignIn,
  getNextBookColor,
  isAdminEmail,
  isRedPage,
  validateVerificationForm,
} from './bookGate';

test('book flip sequence spends 10 seconds per color and cycles cleanly', () => {
  assert.equal(COLOR_DURATION_MS, 10_000);
  assert.deepEqual(BOOK_FLIP_SEQUENCE, ['blue', 'green', 'orange', 'red']);
  assert.equal(getNextBookColor('neutral'), 'blue');
  assert.equal(getNextBookColor('blue'), 'green');
  assert.equal(getNextBookColor('green'), 'orange');
  assert.equal(getNextBookColor('orange'), 'red');
  assert.equal(getNextBookColor('red'), 'blue');
});

test('sign-in is strictly blocked until the page shows red', () => {
  assert.equal(isRedPage('neutral'), false);
  assert.equal(isRedPage('blue'), false);
  assert.equal(isRedPage('green'), false);
  assert.equal(isRedPage('orange'), false);
  assert.equal(isRedPage('red'), true);

  assert.equal(canOpenSignIn('neutral'), false);
  assert.equal(canOpenSignIn('blue'), false);
  assert.equal(canOpenSignIn('green'), false);
  assert.equal(canOpenSignIn('orange'), false);
  assert.equal(canOpenSignIn('red'), true);
});

test('admin email check requires exact email and verified status', () => {
  assert.equal(isAdminEmail('blankdweb@gmail.com', true), true);
  assert.equal(isAdminEmail('blankdweb@gmail.com', false), false);
  assert.equal(isAdminEmail('blankdweb@gmail.com', undefined), false);
  assert.equal(isAdminEmail('other@gmail.com', true), false);
  assert.equal(isAdminEmail(null, true), false);
});

test('verification form enforces camera access or fallback media plus name and info', () => {
  assert.equal(
    validateVerificationForm({
      name: 'Alice',
      info: 'Team member',
      hasCameraAccess: false,
      hasPhoto: false,
      hasRecording: false,
    }).valid,
    false,
  );

  assert.equal(
    validateVerificationForm({
      name: '   ',
      info: 'Team member',
      hasCameraAccess: true,
      hasPhoto: false,
      hasRecording: false,
    }).valid,
    false,
  );

  assert.equal(
    validateVerificationForm({
      name: 'Alice',
      info: '   ',
      hasCameraAccess: true,
      hasPhoto: false,
      hasRecording: false,
    }).valid,
    false,
  );

  assert.equal(
    validateVerificationForm({
      name: 'Alice',
      info: 'Team member',
      hasCameraAccess: false,
      isFallbackMode: true,
      hasPhoto: true,
      hasRecording: false,
    }).valid,
    false,
  );

  assert.deepEqual(
    validateVerificationForm({
      name: 'Alice',
      info: 'Requesting reader access',
      hasCameraAccess: true,
      hasPhoto: false,
      hasRecording: false,
    }),
    { valid: true, error: null },
  );

  assert.deepEqual(
    validateVerificationForm({
      name: 'Alice',
      info: 'Requesting reader access',
      hasCameraAccess: false,
      isFallbackMode: true,
      hasPhoto: true,
      hasRecording: true,
    }),
    { valid: true, error: null },
  );
});
