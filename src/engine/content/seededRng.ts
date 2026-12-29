/**
 * Pure deterministic PRNG & canonical hashing utilities for reproducible
 * procedural challenge generation.
 *
 * Invariant: Given identical (generatorId, version, seed, params), every call
 * produces the exact same sequence across Node.js, Bun, and all browsers.
 */

export interface SeededRng {
  readonly seed: string;
  /** Uniform float in [0, 1) */
  nextFloat(): number;
  /** Uniform integer in [0, maxExclusive) */
  nextInt(maxExclusive: number): number;
  /** Uniform integer in [minInclusive, maxInclusive] */
  nextRange(minInclusive: number, maxInclusive: number): number;
  /** Pick one element deterministically */
  pick<T>(items: readonly T[]): T;
  /** Deterministic Fisher-Yates shuffle returning a new array */
  shuffle<T>(items: readonly T[]): T[];
}

/** FNV-1a 32-bit hash for fast deterministic seed mixing */
export function fnv1a32(input: string, initial = 0x811c9dc5): number {
  let h = initial >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Produces a stable 128-bit hex digest (32 hex chars) from any string using
 * four independent salted FNV-1a + Murmur3 finalizer lanes. Works identically
 * synchronously in both browser and Node.js runtimes.
 */
export function stableHash128(input: string): string {
  const salts = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35];
  return salts
    .map((salt, idx) => {
      let h = fnv1a32(`${idx}:${input}`, salt);
      h ^= h >>> 16;
      h = Math.imul(h, 0x85ebca6b) >>> 0;
      h ^= h >>> 13;
      h = Math.imul(h, 0xc2b2ae35) >>> 0;
      h ^= h >>> 16;
      return (h >>> 0).toString(16).padStart(8, '0');
    })
    .join('');
}

/** Stable canonical JSON stringifier with recursively sorted object keys */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalJson(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

/** Derives a deterministic child hex seed from job/batch/offset parameters */
export function deriveDeterministicSeed(namespace: string, index: number): string {
  return stableHash128(`${namespace}::${index}`).slice(0, 16);
}

/**
 * Mulberry32 deterministic PRNG seeded from an arbitrary string seed.
 */
export function createSeededRng(seed: string): SeededRng {
  let state = fnv1a32(seed) || 0x6d2b79f5;

  const nextFloat = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const nextInt = (maxExclusive: number): number => {
    if (maxExclusive <= 1) return 0;
    return Math.floor(nextFloat() * maxExclusive);
  };

  const nextRange = (minInclusive: number, maxInclusive: number): number => {
    if (maxInclusive <= minInclusive) return minInclusive;
    return minInclusive + nextInt(maxInclusive - minInclusive + 1);
  };

  const pick = <T>(items: readonly T[]): T => items[nextInt(items.length)];

  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = nextInt(i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  return { seed, nextFloat, nextInt, nextRange, pick, shuffle };
}
