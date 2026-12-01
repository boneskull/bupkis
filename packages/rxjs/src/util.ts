/**
 * Utility functions for working with RxJS Observables in assertions.
 *
 * @packageDocumentation
 */

import type { Observable } from 'rxjs';

/**
 * Result of collecting all emissions from an Observable until completion or
 * error.
 *
 * @template T - The type of values emitted by the Observable
 */
interface CollectResult<T> {
  /**
   * Whether the Observable completed successfully (called the `complete`
   * callback).
   */
  completed: boolean;

  /**
   * The error emitted by the Observable, if any.
   *
   * Observables may legitimately error with `undefined` or `null`, so this
   * value alone cannot tell you whether an error occurred; check
   * {@link CollectResult.errored} instead.
   */
  error: unknown;

  /**
   * Whether the Observable errored (called the `error` callback), regardless of
   * the value it errored with.
   */
  errored: boolean;

  /**
   * All values emitted by the Observable before completion or error.
   */
  values: T[];
}

/**
 * Subscribes to an Observable and collects all emitted values until it
 * completes or errors.
 *
 * This utility handles the Observable lifecycle correctly:
 *
 * - Collects all `next` emissions into an array
 * - Captures the `error` if the Observable errors
 * - Records whether the Observable `completed`
 *
 * @remarks
 * The returned Promise only resolves when the Observable terminates (either
 * completes or errors). For Observables that never terminate, this will hang
 * indefinitely. Use test framework timeouts to handle such cases.
 * @example
 *
 * ```typescript
 * import { of, throwError } from 'rxjs';
 *
 * // Successful completion
 * const result = await collectObservable(of(1, 2, 3));
 * console.log(result);
 * // { completed: true, errored: false, error: undefined, values: [1, 2, 3] }
 *
 * // Error case
 * const errorResult = await collectObservable(
 *   throwError(() => new Error('oops')),
 * );
 * console.log(errorResult);
 * // { completed: false, errored: true, error: Error('oops'), values: [] }
 * ```
 *
 * @template T - The type of values emitted by the Observable
 * @function
 * @param observable - The Observable to collect emissions from
 * @returns A Promise resolving to the collection result
 */
export const collectObservable = <T>(
  observable: Observable<T>,
): Promise<CollectResult<T>> =>
  new Promise((resolve) => {
    const values: T[] = [];
    let completed = false;
    let errored = false;
    let error: unknown;

    observable.subscribe({
      complete() {
        completed = true;
        resolve({ completed, error, errored, values });
      },
      error(err: unknown) {
        errored = true;
        error = err;
        resolve({ completed, error, errored, values });
      },
      next(value) {
        values.push(value);
      },
    });
  });
