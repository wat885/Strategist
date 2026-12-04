import { RngState } from './schema/entities.js';

/**
 * Deterministic xoshiro128** PRNG for 100% reproducible simulations & replays.
 */
function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

export function createRngState(seed: number): RngState {
  // SplitMix32 seeding
  let z = seed >>> 0;
  const next = () => {
    z = (z + 0x9e3779b9) >>> 0;
    let t = z ^ (z >>> 16);
    t = Math.imul(t, 0x21f0aaad) >>> 0;
    t = t ^ (t >>> 15);
    t = Math.imul(t, 0x735a2d97) >>> 0;
    return (t ^ (t >>> 15)) >>> 0;
  };
  return { s0: next() || 1, s1: next(), s2: next(), s3: next() };
}

export function nextUint32(rng: RngState): number {
  const result = Math.imul(rotl(Math.imul(rng.s1, 5) >>> 0, 7), 9) >>> 0;
  const t = (rng.s1 << 9) >>> 0;

  rng.s2 = (rng.s2 ^ rng.s0) >>> 0;
  rng.s3 = (rng.s3 ^ rng.s1) >>> 0;
  rng.s1 = (rng.s1 ^ rng.s2) >>> 0;
  rng.s0 = (rng.s0 ^ rng.s3) >>> 0;
  rng.s2 = (rng.s2 ^ t) >>> 0;
  rng.s3 = rotl(rng.s3, 11);

  return result;
}

export function nextFloat(rng: RngState): number {
  return nextUint32(rng) / 0x100000000;
}

export function nextInt(rng: RngState, minInclusive: number, maxInclusive: number): number {
  if (maxInclusive <= minInclusive) return minInclusive;
  const span = maxInclusive - minInclusive + 1;
  return minInclusive + (nextUint32(rng) % span);
}

/**
 * Roll against a percentage chance (0..100).
 */
export function rollPercent(rng: RngState, chancePercent: number): boolean {
  if (chancePercent <= 0) return false;
  if (chancePercent >= 100) return true;
  return nextFloat(rng) * 100 < chancePercent;
}
