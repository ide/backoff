# `@ide/backoff`

Computes truncated exponential backoff intervals with jitter.

## Installation

```sh
npm install @ide/backoff
```

## Usage

```ts
import { computeNextBackoffInterval } from '@ide/backoff';

const previousRetryCount = 0;
const delayMs = computeNextBackoffInterval(100, previousRetryCount, {
  multiplier: 2,
  randomizationFactor: 0.25,
  minBackoff: 100,
  maxBackoff: 30_000,
});
```

## API

### `computeNextBackoffInterval(initialBackoff, previousRetryCount, options?)`

Returns the next backoff interval, in the same units as `initialBackoff`, computed as `initialBackoff * multiplier ** previousRetryCount` with uniform random jitter within `±randomizationFactor` and clamped to `[minBackoff, maxBackoff]`. If `minBackoff` exceeds `maxBackoff`, `maxBackoff` takes precedence.

#### Parameters

- `initialBackoff` (`number`): Base interval for the first retry. Must be `> 0`.
- `previousRetryCount` (`number`): Number of prior retries. Must be `>= 0`.
- `options` (`BackoffOptions`, optional):

| Option | Type | Default | Constraint |
| --- | --- | --- | --- |
| `multiplier` | `number` | `1.5` | `>= 1` |
| `randomizationFactor` | `number` | `0.25` | `0 <= value <= 1` |
| `minBackoff` | `number` | `initialBackoff` | `>= 0` |
| `maxBackoff` | `number` | `Infinity` | `>= 0` |
