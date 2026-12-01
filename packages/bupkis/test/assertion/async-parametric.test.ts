import { describe, it } from 'node:test';

import { AssertionError } from '../../src/error.js';
import { expectAsync } from '../../src/index.js';

describe('"to reject" assertions', () => {
  // The alias must behave identically for every subject kind that can reject.
  const subjects = {
    function: () => () => Promise.reject(new Error('oops')),
    promise: () => Promise.reject(new Error('oops')),
  } as const;

  for (const [kind, makeSubject] of Object.entries(subjects)) {
    describe(`${kind} subject`, () => {
      it('should pass when the error message matches a string', async () => {
        await expectAsync(makeSubject(), 'to reject with', 'oops');
      });

      it('should pass when the error message matches a RegExp', async () => {
        await expectAsync(makeSubject(), 'to reject with', /oo/);
      });

      it('should pass when the error satisfies an object shape', async () => {
        await expectAsync(makeSubject(), 'to reject with', {
          message: 'oops',
        });
      });

      it('should fail when the error does not match', async () => {
        await expectAsync(
          async () => {
            await expectAsync(makeSubject(), 'to reject with', 'nope');
          },
          'to reject with an',
          AssertionError,
        );
      });

      it('should pass negated when the error does not match', async () => {
        await expectAsync(makeSubject(), 'not to reject with', 'nope');
      });
    });
  }

  for (const [index, value] of ['oops', 42, { code: 1 }, () => {}].entries()) {
    it(`should accept any non-nullish rejection value (${index})`, async () => {
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      await expectAsync(Promise.reject(value), 'to reject with', value);
    });
  }

  // `null` and `undefined` are legitimate rejection values; they must not be
  // confused with "the subject did not reject", for either subject kind.
  /* eslint-disable @typescript-eslint/prefer-promise-reject-errors */
  const nullishSubjects = [
    ['function (null)', () => () => Promise.reject(null), null],
    ['function (undefined)', () => () => Promise.reject(undefined), undefined],
    ['promise (null)', () => Promise.reject(null), null],
    ['promise (undefined)', () => Promise.reject(undefined), undefined],
  ] as const;
  /* eslint-enable @typescript-eslint/prefer-promise-reject-errors */

  for (const [name, makeSubject, value] of nullishSubjects) {
    describe(`${name} subject`, () => {
      it('should pass "to reject"', async () => {
        await expectAsync(makeSubject(), 'to reject');
      });

      it('should fail "not to reject"', async () => {
        await expectAsync(
          async () => {
            await expectAsync(makeSubject(), 'not to reject');
          },
          'to reject with an',
          AssertionError,
        );
      });

      it('should pass "to reject with" the same value', async () => {
        await expectAsync(makeSubject(), 'to reject with', value);
      });

      it('should fail "to reject with" a different value', async () => {
        await expectAsync(
          async () => {
            await expectAsync(makeSubject(), 'to reject with', 'oops');
          },
          'to reject with an',
          AssertionError,
        );
      });

      it('should fail "to reject with a" with a descriptive failure', async () => {
        await expectAsync(
          async () => {
            await expectAsync(makeSubject(), 'to reject with a', TypeError);
          },
          'to reject with an',
          AssertionError,
        );
      });
    });
  }

  it('should throw when the subject does not reject', async () => {
    await expectAsync(
      () => expectAsync(Promise.resolve('success'), 'to reject with', 'oops'),
      'to reject with an',
      AssertionError,
    );
  });
});
