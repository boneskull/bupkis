// @cspell:ignore widgit equall

import { describe, it } from 'node:test';
import { stripVTControlCharacters } from 'node:util';

import {
  AssertionError,
  AssertionImplementationError,
  UnknownAssertionError,
} from '../../src/error.js';
import {
  createAsyncAssertion,
  type Expect,
  expectAsync,
  use,
  z,
} from '../../src/index.js';
import { type AnySyncAssertionList } from '../../src/types.js';
import { expect } from '../custom-assertions.js';

describe('core API', () => {
  describe('expect()', () => {
    it('should have property "fail" of type function', () => {
      expect(expect.fail, 'to be a function');
    });

    describe('expect.fail()', () => {
      it('should throw an AssertionError when called without arguments', () => {
        expect(() => expect.fail(), 'to throw');
      });
    });

    describe('expect.use()', () => {
      it('should create a new API with custom assertions', () => {
        class Foo {
          bar = 'bar';
        }
        const myAssertion = expect.createAssertion(
          ['to be a Foo'],
          z.instanceof(Foo),
        );

        const assertions = [
          myAssertion,
        ] as const satisfies AnySyncAssertionList;

        const {
          expect: myExpected,
          expectAsync: _,
          use: myUse,
        } = expect.use(assertions);

        const foo = new Foo();

        expect(() => myExpected(foo, 'to be a Foo'), 'to pass');

        expect(() => myExpected(foo.bar, 'to be a string'), 'to pass');

        expect(myUse, 'to be a function');
      });

      it('should validate type safety and proper error messages', () => {
        class Foo {
          bar = 'bar';
        }
        const myAssertion = expect.createAssertion(
          ['to be a Foo'],
          z.instanceof(Foo),
        );
        const { expect: myExpected } = expect.use([myAssertion]);

        // Test failure case
        let error: Error | undefined;
        try {
          myExpected('not a foo', 'to be a Foo');
        } catch (err) {
          error = err as Error;
        }

        expect(error, 'to be a', 'object');
        expect(error, 'to be an Error');
        expect(error?.message, 'to be a', 'string');
        expect(error!.message, 'to include', '<Foo>');
      });

      it('should contain the entire API', () => {
        // Check original expect has all required properties

        const fnProps = [
          'fail',
          'createAssertion',
          'createAsyncAssertion',
          'use',
        ] as const satisfies (keyof Expect)[];

        fnProps.forEach((prop) => {
          expect(expect[prop], 'to be a function');
        });

        fnProps.forEach((prop) => {
          expect(expectAsync[prop], 'to be a function');
        });

        // Check extended expect retains all properties
        const customAssertion = expect.createAssertion(
          ['to be custom'],
          z.string(),
        );
        const { expect: expect2, expectAsync: expectAsync2 } = expect.use([
          customAssertion,
        ]);

        fnProps.forEach((prop) => {
          expect(expect2[prop], 'to be a function');
        });
        fnProps.forEach((prop) => {
          expect(expectAsync2[prop], 'to be a function');
        });
      });
    });

    describe('Error handling', () => {
      it('should provide nice error messages', () => {
        // Test that schema-based assertions provide readable error messages
        let error: Error | undefined;
        expect(() => {
          try {
            expect(42, 'to be a string');
          } catch (err) {
            error = err as Error;
            throw err;
          }
        }, 'to fail');
        expect(error, 'to be an Error');
        expect(
          stripVTControlCharacters(error!.message),
          'to match',
          /expected string but received number/i,
        );

        // Test another schema-based assertion
        let error2: Error | undefined;
        expect(() => {
          try {
            expect('not a number', 'to be a number');
          } catch (err) {
            error2 = err as Error;
            throw err;
          }
        }, 'to fail');
        expect(
          stripVTControlCharacters(error2!.message),
          'to match',
          /expected number but received string/i,
        );
      });

      it('should work with parameterized schema factory', () => {
        // Test that schema factories work with runtime parameters
        // These use z.number().gt() and z.number().lt() under the hood
        expect(() => expect(5, 'to be greater than', 3), 'to pass');
        expect(() => expect(2, 'to be greater than', 5), 'to fail');

        expect(() => expect(3, 'to be less than', 5), 'to pass');
        expect(() => expect(7, 'to be less than', 5), 'to fail');
      });

      it('should throw UnknownAssertionError for unknown assertions', () => {
        expect(
          () => {
            // @ts-expect-error -- intentional failure
            expect(42, 'to do something impossible');
            // @ts-expect-error -- intentional failure
            expect(42, 'to equal');
          },
          'to throw a',
          UnknownAssertionError,
          'satisfying',
          /Invalid arguments\. No assertion matched/,
        );
      });

      it('should suggest a similar phrase after stripping negation', () => {
        expect(
          () => {
            // @ts-expect-error -- misspelled assertion
            expect(42, 'not to equall', 43);
          },
          'to throw a',
          UnknownAssertionError,
          'satisfying',
          /Did you mean 'to equal'/,
        );
      });

      it('should show signatures for an incompatible subject', () => {
        expect(
          () => expect(42, 'to be empty'),
          'to throw a',
          UnknownAssertionError,
          'satisfying',
          /Possible signatures:[\s\S]*\{string\} 'to be empty'/,
        );
      });

      it('should show argument types when an argument is missing', () => {
        expect(
          // @ts-expect-error -- missing comparison value
          () => expect(42, 'to be greater than'),
          'to throw a',
          UnknownAssertionError,
          'satisfying',
          /\{number\} 'to be greater than'.*\{number\}/,
        );
      });

      it('should look up misspelled custom phrases on the current instance', () => {
        const { expect: local } = expect.use([
          expect.createAssertion(['to be a widget'], z.string()),
        ]);
        expect(
          // @ts-expect-error -- wrong type and misspelled custom assertion
          () => local(42, 'to be a widgit'),
          'to throw a',
          UnknownAssertionError,
          'satisfying',
          /Did you mean 'to be a widget'/,
        );
      });

      describe('when non-AssertionError is thrown from an assertion implementation (sync)', () => {
        describe('when the error is a ZodError', () => {
          it('should re-throw as an AssertionError', async () => {
            const schema = z.string().min(5);
            const faultyAssertion = expect.createAssertion(
              ['to be a long string'],
              (subject) => {
                schema.parse(subject);
              },
            );
            const { expect: expect2 } = expect.use([faultyAssertion]);

            expect2(
              () => expect2('foo', 'to be a long string'),
              'to throw an',
              AssertionError,
            );
          });
        });

        it('should throw AssertionImplementationError', () => {
          const faultyAssertion = expect.createAssertion(
            ['to be faulty'],
            () => {
              throw new Error('Gadzooks!');
            },
          );

          const { expect: myExpect } = expect.use([faultyAssertion]);

          expect(
            () => myExpect('test', 'to be faulty'),
            'to throw an',
            AssertionImplementationError,
          );
        });

        it('should throw AssertionImplementationError with negation', () => {
          const faultyAssertion = expect.createAssertion(
            ['to be faulty'],
            () => {
              throw new Error('Gadzooks!');
            },
          );

          const { expect: expect2 } = expect.use([faultyAssertion]);

          expect2(
            () => expect2('test', 'not to be faulty'),
            'to throw an',
            AssertionImplementationError,
          );
        });
      });

      describe('when non-AssertionError is thrown from an assertion implementation (async)', () => {
        describe('when the error is a ZodError', () => {
          it('should re-throw as an AssertionError', async () => {
            const schema = z.string().min(5);
            const faultyAssertion = expect.createAsyncAssertion(
              ['to be a long string'],
              async (subject) => {
                schema.parse(subject);
              },
            );
            const { expectAsync } = expect.use([faultyAssertion]);

            await expectAsync(
              () => expectAsync('foo', 'to be a long string'),
              'to reject with an',
              AssertionError,
            );
          });
        });

        it('should throw AssertionImplementationError', async () => {
          const faultyAssertion = expect.createAsyncAssertion(
            ['to be faulty'],
            async () => {
              throw new Error('Gadzooks!');
            },
          );

          const { expectAsync } = expect.use([faultyAssertion]);

          await expectAsync(
            () => expectAsync('test', 'to be faulty'),
            'to reject with an',
            AssertionImplementationError,
          );
        });

        it('should throw AssertionImplementationError with negation', async () => {
          const faultyAssertion = expect.createAsyncAssertion(
            ['to be faulty'],
            async () => {
              throw new Error('Gadzooks!');
            },
          );

          const { expectAsync } = expect.use([faultyAssertion]);

          await expectAsync(
            () => expectAsync('test', 'not to be faulty'),
            'to reject with an',
            AssertionImplementationError,
          );
        });
      });
    });

    describe('Type assertion edge cases', () => {
      it('should handle capitalized type names in switch statement', () => {
        // Test uncovered switch cases for capitalized types
        expect(() => expect({}, 'to be an', 'Object'), 'to pass');
        expect(() => expect('test', 'to be an', 'Object'), 'to fail');

        expect(() => expect(() => {}, 'to be a', 'Function'), 'to pass');
        expect(() => expect(42, 'to be a', 'Function'), 'to fail');

        expect(() => expect([], 'to be an', 'Array'), 'to pass');
        expect(() => expect(42, 'to be an', 'Array'), 'to fail');

        expect(() => expect(10n, 'to be a', 'BigInt'), 'to pass');
        expect(() => expect(42, 'to be a', 'BigInt'), 'to fail');

        expect(() => expect(Symbol('test'), 'to be a', 'Symbol'), 'to pass');
        expect(() => expect('test', 'to be a', 'Symbol'), 'to fail');
      });

      it('should handle the default case in type assertion switch', () => {
        // This tests the default case: if (typeof subject !== type) return false
        expect(() => expect('hello', 'to be a', 'string'), 'to pass');
        expect(() => expect(42, 'to be a', 'string'), 'to fail');

        expect(() => expect(42, 'to be a', 'number'), 'to pass');
        expect(() => expect('42', 'to be a', 'number'), 'to fail');

        expect(() => expect(true, 'to be a', 'boolean'), 'to pass');
        expect(() => expect('true', 'to be a', 'boolean'), 'to fail');

        expect(() => expect(undefined, 'to be a', 'undefined'), 'to pass');
        expect(() => expect(null, 'to be a', 'undefined'), 'to fail');
      });
    });

    describe('Function throwing edge cases', () => {
      it('should handle edge case when thrown value is not an object for object parameter matching', () => {
        // Test the case where error is not an object but object parameter is provided
        // This should trigger the "else return false" branch in the object parameter handling
        expect(() => {
          expect(
            () => {
              // eslint-disable-next-line @typescript-eslint/only-throw-error
              throw 'plain string error';
            },
            'to throw',
            { message: 'expected' },
          );
        }, 'to fail');

        expect(() => {
          expect(
            () => {
              // eslint-disable-next-line @typescript-eslint/only-throw-error
              throw 42; // number error
            },
            'to throw',
            { code: 'ERR_TEST' },
          );
        }, 'to fail');

        expect(() => {
          expect(
            () => {
              // eslint-disable-next-line @typescript-eslint/only-throw-error
              throw null; // null error
            },
            'to throw',
            { message: 'expected' },
          );
        }, 'to fail');
      });

      it('should handle complex error object parameter matching', () => {
        expect(
          () => {
            const error = new Error('test message');
            throw error;
          },
          'to throw',
          { message: 'test message' },
        );

        // Test successful simple object matching first
        expect(() => {
          expect(
            () => {
              const error = new Error('test message');
              throw error;
            },
            'to throw',
            { message: 'test message' },
          );
        }, 'to pass');

        // Test that it fails when object doesn't match
        expect(() => {
          expect(
            () => {
              throw new Error('different message');
            },
            'to throw',
            { message: 'expected message' },
          );
        }, 'to fail');
      });
    });

    describe('Chaining expectations', () => {
      describe('when combined with negation', () => {
        it('should allow chaining with "and"', () => {
          expect(
            () =>
              expect(42, 'to be a', 'number', 'and', 'not to be less than', 10),
            'to pass',
          );
        });
      });

      describe('when not combined with negation', () => {
        it('should allow chaining with "and"', () => {
          expect(
            () =>
              expect(42, 'to be a', 'number', 'and', 'to be less than', 100),
            'to pass',
          );
        });
      });

      describe('when an assertion has a bare "and" in its parts', () => {
        it('should not throw UnknownAssertionError', () => {
          expect(
            () =>
              expect(
                Date.now(),
                'to be between',
                Date.now() - 1000,
                'and',
                Date.now() + 1000,
                'and',
                'to be an integer',
              ),
            'to pass',
          );
        });

        it('should throw an AssertionError', () => {
          expect(
            () =>
              expect(
                new Date(Date.now()),
                'to be between',
                new Date(Date.now() - 1000),
                'and',
                new Date(Date.now() + 1000),
                'and',
                'to be a string',
              ),
            'to throw an',
            AssertionError,
            'satisfying',
            /Comparing two different types of values/,
          );
        });
      });

      describe('when chained with mutually exclusive assertions', () => {
        it('should type-check each assertion individually', () => {
          expect(() => expect(5, 'to be greater than', 3), 'to pass');

          // Type-legal but throws at runtime
          expect(
            () => expect(5, 'to end with', 'x'),
            'to throw an',
            UnknownAssertionError,
          );
        });

        it('should fail to type-check and to execute', () => {
          expect(
            () =>
              expect(
                // @ts-expect-error -- mutually exclusive assertions
                5,
                'to be greater than',
                3,
                'and',
                'to end with',
                'x',
              ),
            'to throw an',
            UnknownAssertionError,
          );
        });
      });

      it('should throw UnknownAssertionError for unknown assertions', () => {
        expect(
          () => {
            // @ts-expect-error -- intentional failure
            expect(13, 'to equal', 13, 'and');
          },
          'to throw a',
          UnknownAssertionError,
        );

        expect(
          () => {
            // @ts-expect-error -- intentional failure
            expect(13, 'to equal', 13, 'and', 42);
          },
          'to throw a',
          UnknownAssertionError,
        );

        expect(
          () => {
            // @ts-expect-error -- Intentional failure
            expect(13, 'to equal', 13, 'and', 'not a real assertion');
          },
          'to throw a',
          UnknownAssertionError,
        );
      });
    });

    describe('Schema-based async assertions', () => {
      describe('non-unknown subject type', () => {
        it('should reject when provided invalid parameters', async () => {
          const customAsyncAssertion = createAsyncAssertion(
            [z.string(), 'to be valid with param', z.number()],
            z.string().min(1),
          );

          const { expectAsync } = use([customAsyncAssertion]);
          await expectAsync(
            () =>
              // @ts-expect-error -- intentional failure
              expectAsync('hello', 'to be valid with param', 'not-a-number'),
            'to reject with an',
            UnknownAssertionError,
          );
        });
      });

      describe('unknown subject type', () => {
        it('should reject when provided invalid parameters', async () => {
          const customAsyncAssertion2 = createAsyncAssertion(
            ['to validate against', z.boolean()],
            z.string(),
          );

          const { expectAsync } = use([customAsyncAssertion2]);

          await expectAsync(
            () =>
              // @ts-expect-error -- intentional failure
              expectAsync('test', 'to validate against', { not: 'boolean' }),
            'to reject with an',
            UnknownAssertionError,
          );
        });
      });
    });
  });

  describe('sync/async assertion isolation', () => {
    describe('when an async assertion is used with the sync expect', () => {
      it('should be a type error and throw at runtime', () => {
        expect(
          () =>
            // @ts-expect-error -- sync expect cannot access async assertions
            expect(Promise.resolve(1), 'to resolve'),
          'to throw an',
          UnknownAssertionError,
        );
      });
    });

    describe('when a sync assertion is used with the async expectAsync', () => {
      it('should be a type error and throw at runtime', async () => {
        await expectAsync(
          () =>
            // @ts-expect-error -- async expectAsync cannot access sync assertions
            expectAsync(42, 'to be a number'),
          'to reject with an',
          UnknownAssertionError,
        );
      });
    });
  });

  describe('phrase index optimization', () => {
    it('should dispatch assertions correctly with phrase indexing', () => {
      // Basic dispatch still works - this exercises the phrase index path
      expect('hello', 'to be a string');
      expect(42, 'to be a number');
      expect(true, 'to be true');
    });

    it('should handle phrase literal choices correctly', () => {
      // These use phrase literal choices internally
      expect(5, 'to be greater than or equal to', 3);
      expect(5, 'to be at least', 3); // alternate phrase for same assertion
      expect(5, 'to be gte', 3); // another alternate
    });

    it('should handle assertions with subject-first slots', () => {
      // Subject is at position 0, phrase at position 1
      expect({ a: 1 }, 'to satisfy', { a: expect.it('to be a number') });
    });

    it('should index custom assertions correctly', () => {
      // Custom assertions are indexed just like built-in ones
      const customAssertion = expect.createAssertion(
        ['to be custom thing'],
        (subject) => subject === 'custom',
      );
      const { expect: customExpect } = expect.use([customAssertion]);

      expect(() => customExpect('custom', 'to be custom thing'), 'to pass');
    });

    it('should support negated custom assertions', () => {
      const customAssertion = expect.createAssertion(
        ['to be custom thing'],
        (subject) => subject === 'custom',
      );
      const { expect: customExpect } = expect.use([customAssertion]);

      expect(() => customExpect('coztum', 'not to be custom thing'), 'to pass');
    });

    it('should enforce typing on custom assertions correctly', () => {
      const customAssertion = expect.createAssertion(
        ['to be custom thing'],
        (subject) => subject === 'custom',
      );
      const { expect: customExpect } = expect.use([customAssertion]);

      expect(
        () =>
          // @ts-expect-error -- intentional failure
          customExpect('custom', 'to be coztum thing'),
        'to throw a',
        UnknownAssertionError,
      );
    });

    it('should work with negated assertions', () => {
      // Negation is processed before phrase extraction
      expect('hello', 'not to be a number');
      expect(42, 'not to be a string');
    });

    it('should work with async assertions', async () => {
      // Async path also uses phrase indexing
      await expectAsync(Promise.resolve(42), 'to resolve');
      await expectAsync(Promise.reject(new Error('fail')), 'to reject');
    });

    it('should handle exact match priority correctly', () => {
      // When multiple assertions match, exactMatch should be prioritized
      // The 'to be a' and 'to be an' phrases are shared by instanceOf and typeOf assertions
      expect([], 'to be a', 'Array'); // typeOf assertion (exact match on enum)
      expect(new Date(), 'to be an instance of', Date); // instanceOf assertion
    });
  });
});
