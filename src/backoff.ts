import assert from 'assert';

export interface BackoffOptions {
  multiplier?: number;
  randomizationFactor?: number;
  minBackoff?: number;
  maxBackoff?: number;
}

export function computeNextBackoffInterval(
  initialBackoff: number,
  previousRetryCount: number,
  options: BackoffOptions = {},
): number {
  const {
    multiplier = 1.5,
    randomizationFactor = 0.25,
    minBackoff = initialBackoff,
    maxBackoff = Infinity,
  } = options;
  assert(initialBackoff > 0, 'The initial backoff interval must be positive');
  assert(previousRetryCount >= 0, 'The previous retry count must not be negative');
  assert(multiplier >= 1, 'The backoff multiplier must be greater than or equal to 1');
  assert(
    0 <= randomizationFactor && randomizationFactor <= 1,
    'The randomization factor must be between 0 and 1, inclusive',
  );
  assert(minBackoff >= 0, 'The minimum backoff interval must be positive');
  assert(maxBackoff >= 0, 'The maximum backoff interval must not be negative');

  // Skip exponentiation when multiplier is 1 because 1 ** Infinity is NaN
  const nextBackoff =
    multiplier === 1 ? initialBackoff : initialBackoff * multiplier ** previousRetryCount;
  // Apply jitter within the negative to positive range of the randomization factor
  const jitterFactor = 1 - randomizationFactor + 2 * randomizationFactor * Math.random();
  // Skip multiplying when jitterFactor is 0 because Infinity * 0 is NaN
  const jitteredBackoff = jitterFactor === 0 ? 0 : nextBackoff * jitterFactor;
  return Math.min(Math.max(jitteredBackoff, minBackoff), maxBackoff);
}
