import { describe, expect, it } from 'vitest'
import { hashSeed, localDate, SeededRng } from '../src/core/rng'
import { MAX_ENEMIES, difficulty, expForLevel, scoreFor, waveSize } from '../src/core/progression'
import { drawCards, initialLevels, skills } from '../src/core/upgrades'
import { Arena, ARENA_RX, ARENA_RZ } from '../src/core/arena'
import type { Cue } from '../src/core/types'

describe('seeded streams', () => {
  it('repeats the same [0,1) sequence with a 32-bit seed', () => {
    const a = new SeededRng(0),
      b = new SeededRng(0)
    for (let i = 0; i < 100; i++) {
      const value = a.next()
      expect(value).toEqual(b.next())
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
  it('hashes local calendar days without UTC conversion', () => {
    const day = localDate(new Date(2026, 11, 27, 23, 59))
    expect(day).toBe('2026-12-27')
    expect(localDate(new Date(2026, 1, 3))).toBe('2026-02-03')
    expect(hashSeed(day)).toBe(hashSeed(localDate(new Date(2026, 11, 27, 0, 1))))
    expect(hashSeed(day)).not.toBe(hashSeed('2026-12-28'))
  })
})
describe('progression', () => {
  it('starts at 15/25/40/60 and increases', () => {
    expect([1, 2, 3, 4].map(expForLevel)).toEqual([15, 25, 40, 60])
    expect(expForLevel(12)).toBeGreaterThan(expForLevel(11))
  })
  it('ramps health, speed and spawn frequency but caps population', () => {
    const start = difficulty(0),
      end = difficulty(600)
    expect(start.target).toBe(12)
    expect(end.health).toBeGreaterThan(start.health)
    expect(end.speed).toBeGreaterThan(start.speed)
    expect(end.interval).toBeLessThan(start.interval)
    expect(end.interval).toBeGreaterThan(0)
    expect(end.target).toBe(52)
  })
  it('reinforces successive waves within the specified range', () => {
    expect([1, 4, 90].map(waveSize)).toEqual([10, 16, 36])
  })
  it('scores kills and bonus bosses separately', () => expect(scoreFor(123, 80, 2)).toBe(19230))
})
describe('upgrades', () => {
  it('offers three distinct skills, without mutating levels', () => {
    const levels = initialLevels(),
      rng = new SeededRng(124)
    for (let i = 0; i < 100; i++) {
      const cards = drawCards(levels, rng)
      expect(new Set(cards.map((c) => c.id)).size).toBe(3)
    }
    expect(levels).toEqual(initialLevels())
  })
  it('excludes capped skills even when all rarities are exhausted', () => {
    const levels = initialLevels(),
      rng = new SeededRng(10)
    for (const s of skills) levels[s.id] = s.max
    expect(drawCards(levels, rng)).toEqual([])
    levels.shield--
    expect(drawCards(levels, rng).map((c) => c.id)).toEqual(['shield'])
  })
  it('rolls categories with 60/30/10 weights, and luck raises both rare rates', () => {
    function sample(luck: number) {
      const rng = new SeededRng(86),
        levels = { ...initialLevels(), luck }
      const counts = [0, 0, 0]
      for (let i = 0; i < 10000; i++) counts[drawCards(levels, rng)[0].rank]++
      return counts.map((n) => n / 10000)
    }
    const a = sample(0),
      b = sample(3)
    for (let i = 0; i < 3; i++) expect(Math.abs(a[i] - [0.6, 0.3, 0.1][i])).toBeLessThan(0.02)
    expect(b[1]).toBeGreaterThan(a[1])
    expect(b[2]).toBeGreaterThan(a[2])
  })
})
const still = { x: 0, z: 0, dash: false }
function tick(g: Arena, seconds: number) {
  for (let i = 0; i < Math.round(seconds * 60); i++) g.update(1 / 60, still)
}
function run() {
  const game = new Arena()
  game.start(hashSeed('2026-12-27'), true)
  return game
}
describe('battle simulation', () => {
  it('places the first pack evenly around the rim', () => {
    const pack = run().enemies.filter((e) => e.active)
    const angles = pack.map((e) => Math.atan2(e.z / ARENA_RZ, e.x / ARENA_RX)).sort((a, b) => a - b)
    for (const [i, e] of pack.entries()) {
      expect(Math.hypot(e.x / 21, e.z / 8.8)).toBeCloseTo(0.95)
      expect(angles[i] - angles[0]).toBeCloseTo(i * 2 * Math.PI / 7)
    }
  })
  it('contains movement and dashes along both axes and at an angle', () => {
    for (const [x, z] of [[1, 0], [0, -1], [-1, 1]]) {
      const g = run()
      for (let i = 0; i < 240; i++) {
        g.update(1 / 60, { x, z, dash: i === 200 })
        expect(Math.hypot(g.x / ARENA_RX, g.z / ARENA_RZ)).toBeLessThanOrEqual(1 + 1e-10)
      }
      expect(Math.hypot(g.x / ARENA_RX, g.z / ARENA_RZ)).toBeCloseTo(1)
    }
  })
  it('bounds enemies after knockback and separation even mid-dash', () => {
    const g = run()
    for (const e of g.enemies.filter((e) => e.active)) {
      e.kx = e.kz = 200
    }
    for (let i = 0; i < 90; i++) {
      g.update(1 / 60, { ...still, dash: i === 0 })
      for (const e of g.enemies.filter((e) => e.active))
        expect(Math.hypot(e.x / ARENA_RX, e.z / ARENA_RZ)).toBeLessThanOrEqual(1.06 + 1e-10)
    }
  })
  it('starts with one sword and seven wolves, then auto-kills and offers a choice', () => {
    const g = run()
    expect(g.enemies.filter((e) => e.active).map((e) => e.kind)).toEqual(Array(7).fill('wolf'))
    expect(g.swords.filter((s) => s.phase === 'orbit')).toHaveLength(1)
    tick(g, 20)
    expect(g.kills).toBeGreaterThan(0)
    expect(g.state).toBe('upgrade')
    const s = g.snapshot()
    tick(g, 2)
    expect(g.snapshot()).toEqual(s)
    g.choose(0)
    expect(g.state).toBe('playing')
    expect(g.levels[s.cards[0].id]).toBe(1)
  })
  it('repeats enemy placements and upgrade order for the daily seed after a restart', () => {
    const a = run()
    tick(a, 20)
    const s = a.snapshot()
    const positions = a.enemies.filter((e) => e.active).map((e) => [e.x, e.z, e.kind])
    a.choose(0)
    tick(a, 1)
    a.start(hashSeed('2026-12-27'), true)
    tick(a, 20)
    expect(a.snapshot()).toEqual(s)
    expect(a.enemies.filter((e) => e.active).map((e) => [e.x, e.z, e.kind])).toEqual(positions)
  })
  it('supports pausing, xp grants and debug-sized grants without locking the choice', () => {
    const g = run()
    g.state = 'paused'
    tick(g, 1)
    expect(g.elapsed).toBe(0)
    g.state = 'playing'
    g.grantXp(9999)
    expect(g.cards.length).toBe(3)
    g.choose(2)
    tick(g, 0.2)
    expect(g.state).toBe('playing')
  })
  it('grants dash invulnerability and damages each enemy once along the path', () => {
    const g = run(),
      e = g.enemies[0]
    e.x = 0
    e.z = -1
    e.hp = 100
    g.update(1 / 60, { ...still, dash: true })
    tick(g, 0.16)
    expect(g.hp).toBe(100)
    expect(e.hp).toBe(50)
    expect(g.z).toBeLessThan(-5)
    expect(g.dashCooldown).toBeGreaterThan(3.7)
  })
  it('keeps a visible contact gap even at zero distance without preventing subsequent hits', () => {
    const g = run()
    for (const e of g.enemies.filter((e) => e.active)) e.x = e.z = 0
    tick(g, 1 / 60)
    expect(g.hp).toBe(90)
    for (let i = 0; i < 48; i++) {
      tick(g, 1 / 60)
      for (const e of g.enemies) {
        if (e.active) expect(Math.hypot(e.x - g.x, e.z - g.z)).toBeGreaterThanOrEqual(e.radius + 0.479)
      }
    }
    expect(g.hp).toBe(80)
  })
  it('reports a live boss at two minutes and clears it on restart', () => {
    const g = run()
    g.elapsed = 119.98
    tick(g, 1 / 60)
    expect(g.snapshot().boss).toBeNull()
    tick(g, 1 / 60)
    const snap = g.snapshot()
    expect(snap.boss?.hp).toBeGreaterThan(0)
    expect(snap.boss?.maxHp).toBe(g.boss?.maxHp)
    expect(g.boss?.kind).toBe('boss')
    expect(Math.abs(g.boss!.x)).toBeLessThan(1)
    expect(g.boss!.z).toBeLessThan(-7)
    g.start(12)
    expect(g.snapshot()).toMatchObject({ boss: null, bosses: 0, bestCombo: 0 })
  })
  it('triggers spells, 27s waves, two stronger bosses and stays within the pool', () => {
    const events: Cue[] = []
    const g = new Arena((type) => events.push(type))
    g.start(9)
    for (const s of skills) g.levels[s.id] = s.max
    g.enemies[0].x = 2
    g.enemies[0].z = 0
    let firstHp = 0,
      max = 0
    for (let i = 0; i < 241 * 60; i++) {
      g.hp = g.maxHp
      g.update(1 / 60, still)
      max = Math.max(max, g.enemyCount)
      if (!firstHp) firstHp = g.enemies.find((e) => e.kind === 'boss')?.maxHp ?? 0
    }
    for (const type of ['myriad', 'thunder', 'burn', 'qi', 'ice', 'shield', 'stars', 'impact'])
      expect(events).toContain(type)
    expect(max).toBeLessThanOrEqual(MAX_ENEMIES)
    expect(events.filter((e) => e === 'wave')).toHaveLength(8)
    expect(events.filter((e) => e === 'boss')).toHaveLength(2)
    expect(firstHp).toBeGreaterThan(0)
    expect(g.enemies.some((e) => e.kind === 'boss' && e.maxHp > firstHp)).toBe(true)
  })
  it('ends on lethal damage and resets pooled entities on restart', () => {
    const g = run()
    g.hp = 0.1
    g.enemies[0].x = g.enemies[0].z = 0
    tick(g, 0.1)
    expect(g.state).toBe('dead')
    g.start(2)
    expect(g.snapshot()).toMatchObject({
      hp: 100,
      kills: 0,
      state: 'playing',
      enemies: 7,
      orbs: 0,
      score: 0,
    })
  })
})
