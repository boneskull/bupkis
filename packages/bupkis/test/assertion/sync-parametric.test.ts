import { describe, it } from 'node:test';

import { AssertionError } from '../../src/error.js';
import { expect } from '../../src/index.js';

describe('"to throw" assertions', () => {
  it('should support "to throw" assertion', () => {
    expect(() => {
      throw new Error('test');
    }, 'to throw');
  });

  // `null` and `undefined` are legitimate thrown values; they must not be
  // confused with "the function did not throw".
  const nullishThrowers = [
    [
      'null',
      () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw null;
      },
      null,
    ],
    [
      'undefined',
      () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw undefined;
      },
      undefined,
    ],
  ] as const;

  for (const [name, thrower, value] of nullishThrowers) {
    describe(`when the function throws ${name}`, () => {
      it('should pass "to throw"', () => {
        expect(thrower, 'to throw');
      });

      it('should fail "not to throw"', () => {
        expect(
          () => {
            expect(thrower, 'not to throw');
          },
          'to throw an',
          AssertionError,
        );
      });

      it(`should pass "to throw" when satisfying ${name}`, () => {
        expect(thrower, 'to throw', value);
      });

      it('should fail "to throw" when not satisfying the thrown value', () => {
        expect(
          () => {
            expect(thrower, 'to throw', 'oops');
          },
          'to throw an',
          AssertionError,
        );
      });

      it('should fail "to throw a" with a descriptive failure', () => {
        expect(
          () => {
            expect(thrower, 'to throw a', TypeError);
          },
          'to throw an',
          AssertionError,
        );
      });

      it('should fail "to throw a ... satisfying" with a descriptive failure', () => {
        expect(
          () => {
            expect(thrower, 'to throw a', TypeError, 'satisfying', {
              message: 'oops',
            });
          },
          'to throw an',
          AssertionError,
        );
      });
    });
  }

  describe('when the function does not throw', () => {
    it('should fail "to throw"', () => {
      expect(
        () => {
          expect(() => 'ok', 'to throw');
        },
        'to throw an',
        AssertionError,
      );
    });

    it('should fail "to throw" when satisfying a value', () => {
      expect(
        () => {
          expect(() => 'ok', 'to throw', undefined);
        },
        'to throw an',
        AssertionError,
      );
    });

    it('should fail "to throw a"', () => {
      expect(
        () => {
          expect(() => 'ok', 'to throw a', TypeError);
        },
        'to throw an',
        AssertionError,
      );
    });
  });
});

describe('"to be a/an" assertions', () => {
  abstract class AbstractBase {
    abstract name(): string;
  }

  class Derived extends AbstractBase {
    name = () => 'derived';
  }
  describe('with abstract classes', () => {
    class Unrelated {}

    const phrases = ['to be a', 'to be an', 'to be an instance of'] as const;

    for (const phrase of phrases) {
      describe(`'${phrase}'`, () => {
        it('should pass when subject extends the abstract class', () => {
          expect(new Derived(), phrase, AbstractBase);
        });

        it('should fail when subject does not extend the abstract class', () => {
          expect(
            () => {
              expect(new Unrelated(), phrase, AbstractBase);
            },
            'to throw an',
            AssertionError,
          );
        });

        it('should pass negated when subject does not extend the abstract class', () => {
          const negated = phrase.replace(
            'to be',
            'not to be',
          ) as `not ${typeof phrase}`;
          expect(new Unrelated(), negated, AbstractBase);
        });
      });
    }
  });

  it('should work with concrete classes', () => {
    expect(new Derived(), 'to be an instance of', Derived);
    expect(new Date(), 'to be a', Date);
  });
});
