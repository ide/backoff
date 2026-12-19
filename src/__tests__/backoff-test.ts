import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { computeNextBackoffInterval, type BackoffOptions } from '../backoff.ts';

describe('computeNextBackoffInterval', (): void => {
  it('applies default options', (t): void => {
    const randomMock = t.mock.method(Math, 'random', () => 0.5);
    assert.equal(computeNextBackoffInterval(100, 0), 100);
    assert.equal(computeNextBackoffInterval(100, 1), 150);
    assert.equal(computeNextBackoffInterval(100, 2), 225);

    // Clamp downward jitter on the first retry because minBackoff defaults to initialBackoff
    randomMock.mock.mockImplementation(() => 0);
    assert.equal(computeNextBackoffInterval(100, 0), 100);
    assert.equal(computeNextBackoffInterval(100, 2), 168.75);

    // At randomizationFactor 0.25, 0.75 + 0.5 * (1 - Number.EPSILON) rounds to 1.25 in IEEE 754
    randomMock.mock.mockImplementation(() => 1 - Number.EPSILON);
    assert.equal(computeNextBackoffInterval(100, 2), 281.25);
  });

  it('computes exponential backoff without jitter', (): void => {
    assert.equal(computeNextBackoffInterval(1, 0, { multiplier: 2, randomizationFactor: 0 }), 1);
    assert.equal(computeNextBackoffInterval(1, 1, { multiplier: 2, randomizationFactor: 0 }), 2);
    assert.equal(computeNextBackoffInterval(1, 2, { multiplier: 2, randomizationFactor: 0 }), 4);
  });

  it('applies jitter across the full randomization range', (t): void => {
    const options: BackoffOptions = { multiplier: 2, randomizationFactor: 0.5 };
    const randomMock = t.mock.method(Math, 'random', () => 0);
    assert.equal(computeNextBackoffInterval(1, 2, options), 2);

    randomMock.mock.mockImplementation(() => 0.5);
    assert.equal(computeNextBackoffInterval(1, 2, options), 4);

    randomMock.mock.mockImplementation(() => 1 - Number.EPSILON);
    assert.equal(computeNextBackoffInterval(1, 2, options), 4 * (1.5 - Number.EPSILON));
  });

  it('supports constant backoff with a multiplier of 1, including infinite retries', (): void => {
    assert.equal(computeNextBackoffInterval(1, 0, { multiplier: 1, randomizationFactor: 0 }), 1);
    assert.equal(computeNextBackoffInterval(1, 1, { multiplier: 1, randomizationFactor: 0 }), 1);
    assert.equal(computeNextBackoffInterval(1, 2, { multiplier: 1, randomizationFactor: 0 }), 1);
    assert.equal(
      computeNextBackoffInterval(1, Infinity, { multiplier: 1, randomizationFactor: 0 }),
      1,
    );
  });

  it('clamps results to minBackoff and maxBackoff', (t): void => {
    assert.equal(computeNextBackoffInterval(1, 0, { minBackoff: 2, randomizationFactor: 0 }), 2);
    assert.equal(computeNextBackoffInterval(1, 10, { maxBackoff: 30, randomizationFactor: 0 }), 30);
    assert.equal(computeNextBackoffInterval(1, 0, { maxBackoff: 0, randomizationFactor: 0 }), 0);

    // Clamp to maxBackoff when initialBackoff or minBackoff exceeds it
    assert.equal(computeNextBackoffInterval(100, 0, { maxBackoff: 50 }), 50);
    assert.equal(
      computeNextBackoffInterval(10, 0, { minBackoff: 100, maxBackoff: 50 }),
      50,
    );

    // Allow jittered backoff to reach 0 when minBackoff is 0
    t.mock.method(Math, 'random', () => 0);
    assert.equal(
      computeNextBackoffInterval(100, 0, { randomizationFactor: 1, minBackoff: 0 }),
      0,
    );
  });

  it('avoids NaN when exponential backoff overflows to Infinity', (t): void => {
    const randomMock = t.mock.method(Math, 'random', () => 0);
    assert.equal(
      computeNextBackoffInterval(1, 1024, {
        multiplier: 2,
        randomizationFactor: 1,
        minBackoff: 0,
        maxBackoff: 60_000,
      }),
      0,
    );
    assert.equal(
      computeNextBackoffInterval(1, 1024, {
        multiplier: 2,
        randomizationFactor: 1,
        minBackoff: 10,
        maxBackoff: 60_000,
      }),
      10,
    );

    randomMock.mock.mockImplementation(() => 0.5);
    assert.equal(
      computeNextBackoffInterval(1, 1024, {
        multiplier: 2,
        randomizationFactor: 1,
        maxBackoff: 60_000,
      }),
      60_000,
    );
    assert.equal(
      computeNextBackoffInterval(1, 1024, {
        multiplier: 2,
        randomizationFactor: 1,
      }),
      Infinity,
    );
  });

  it('validates arguments', (): void => {
    for (const initialBackoff of [0, -1, NaN]) {
      assert.throws(() => computeNextBackoffInterval(initialBackoff, 0), {
        name: 'AssertionError',
        message: 'The initial backoff interval must be positive',
      });
    }

    for (const previousRetryCount of [-1, NaN]) {
      assert.throws(() => computeNextBackoffInterval(1, previousRetryCount), {
        name: 'AssertionError',
        message: 'The previous retry count must not be negative',
      });
    }

    for (const multiplier of [0.5, NaN]) {
      assert.throws(() => computeNextBackoffInterval(1, 0, { multiplier }), {
        name: 'AssertionError',
        message: 'The backoff multiplier must be greater than or equal to 1',
      });
    }

    for (const randomizationFactor of [-0.1, 1.1, NaN]) {
      assert.throws(() => computeNextBackoffInterval(1, 0, { randomizationFactor }), {
        name: 'AssertionError',
        message: 'The randomization factor must be between 0 and 1, inclusive',
      });
    }

    for (const minBackoff of [-1, NaN]) {
      assert.throws(() => computeNextBackoffInterval(1, 0, { minBackoff }), {
        name: 'AssertionError',
        message: 'The minimum backoff interval must be positive',
      });
    }

    for (const maxBackoff of [-1, NaN]) {
      assert.throws(() => computeNextBackoffInterval(1, 0, { maxBackoff }), {
        name: 'AssertionError',
        message: 'The maximum backoff interval must not be negative',
      });
    }
  });
});
