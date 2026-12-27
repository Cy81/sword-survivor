export function hashSeed(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return h >>> 0
}

export function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((v) => String(v).padStart(2, '0'))
    .join('-')
}

// Mulberry32. Keep gameplay random streams independent of cosmetic effects.
export class SeededRng {
  constructor(private seed: number) {}
  next() {
    let x = (this.seed = (this.seed + 0x6d2b79f5) | 0)
    x = Math.imul(x ^ (x >>> 15), 1 | x)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
  int(n: number) {
    return Math.floor(this.next() * n)
  }
}
