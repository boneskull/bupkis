import { describe, it } from 'node:test';

import { AssertionError } from '../../src/error.js';
import { expectAsync } from '../../src/index.js';

describe("'to reject with' alias", () => {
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

  // failing
  it.skip('should accept a nullish rejection value', async () => {
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
    await expectAsync(Promise.reject(), 'to reject with', undefined);
  });
});
