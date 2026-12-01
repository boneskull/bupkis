import { describe, it } from 'node:test';

import { AssertionError } from '../../src/error.js';
import { expect } from '../../src/index.js';

describe('instance-of assertions with abstract classes', () => {
  abstract class AbstractBase {
    abstract name(): string;
  }

  class Derived extends AbstractBase {
    name = () => 'derived';
  }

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

  it('should still work with concrete classes', () => {
    expect(new Derived(), 'to be an instance of', Derived);
    expect(new Date(), 'to be a', Date);
  });
});
