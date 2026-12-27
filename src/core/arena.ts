import { SeededRng } from './rng'
import {
  BOSS_PERIOD,
  difficulty,
  expForLevel,
  MAX_ENEMIES,
  scoreFor,
  WAVE_PERIOD,
  waveSize,
} from './progression'
import { drawCards, initialLevels, type Skill } from './upgrades'
import type { Enemy, Input, Kind, Notify, Orb, Point, Rain, Shot, State, Sword } from './types'

export const ARENA_RX = 21
export const ARENA_RZ = 8.8

function constrain(point: Point, limit = 1) {
  const r = Math.hypot(point.x / ARENA_RX, point.z / ARENA_RZ)
  if (r > limit) {
    point.x *= limit / r
    point.z *= limit / r
  }
}

const tau = Math.PI * 2
const stats: Record<Kind, [number, number, number, number]> = {
  // Health, speed, collision radius, contact damage
  wolf: [24, 2.72, 0.52, 10],
  shadow: [18, 4.16, 0.37, 9],
  stone: [112, 1.36, 0.91, 17],
  archer: [34, 1.88, 0.57, 11],
  wraith: [56, 2.46, 0.6, 13],
  boss: [1380, 1.72, 1.95, 24],
}
function pool<T>(n: number, init: () => T) {
  return Array.from({ length: n }, init)
}
function dist(a: Point, b: Point) {
  return Math.hypot(b.x - a.x, b.z - a.z)
}
function angleDiff(a: number, b: number) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b))
}
function free(x: { active: boolean }) {
  return !x.active
}

export class Arena {
  state: State = 'menu'
  elapsed = 0
  level = 1
  kills = 0
  bosses = 0
  maxHp = 100
  hp = this.maxHp
  combo = 0
  bestCombo = 0
  xp = 0
  levels = initialLevels()
  cards: Skill[] = []
  x = 0
  z = 0
  vx = 0
  vz = 0
  angle = 0
  shield = 0
  dash = 0
  dashCooldown = 0
  invulnerable = 0
  daily = false
  enemies = pool<Enemy>(MAX_ENEMIES, () => ({
    active: false,
    serial: 0,
    x: 0,
    z: 0,
    kind: 'wolf',
    hp: 0,
    maxHp: 0,
    radius: 0,
    speed: 0,
    kx: 0,
    kz: 0,
    flash: 0,
    critical: false,
    freeze: 0,
    frost: 0,
    cooldown: 0,
    mark: 0,
    dashHit: 0,
    qiHit: 0,
    damage: 0,
  }))
  orbs = pool<Orb>(400, () => ({ active: false, x: 0, z: 0, xp: 0, age: 0, following: false }))
  swords = pool<Sword>(9, () => ({ x: 0, z: 0, y: 1, dx: 0, dy: 0, dz: 1, phase: 'off', serial: 0 }))
  shots = pool<Shot>(96, () => ({ x: 0, z: 0, active: false, vx: 0, vz: 0, damage: 0, life: 0, serial: 0 }))
  rain = pool<Rain>(22, () => ({ x: 0, z: 0, life: 0, duration: 0 }))
  crescent = { x: 0, z: 0, dx: 0, dz: 0, life: 0 }
  private timers = initialLevels()
  private spawnRng = new SeededRng(0)
  private combatRng = new SeededRng(0)
  private cardRng = new SeededRng(0)
  private nextWave = WAVE_PERIOD
  private nextBoss = BOSS_PERIOD
  private nextSpawn = 0
  private nextAttack = 0
  private attackIndex = 0
  private comboTime = 0
  private dashId = 0
  private castId = 0
  private serial = 0
  private qiId = 0
  constructor(private notify: Notify = () => {}) {}
  get score() {
    return scoreFor(this.elapsed, this.kills, this.bosses)
  }
  get enemyCount() {
    return this.enemies.reduce((n, e) => n + Number(e.active), 0)
  }
  get boss() {
    return this.enemies.find((e) => e.active && e.kind === 'boss')
  }
  get dashInterval() {
    return 4 - this.levels.step * 0.7
  }
  start(seed: number, daily = false) {
    this.state = 'playing'
    this.daily = daily
    this.spawnRng = new SeededRng(seed)
    this.combatRng = new SeededRng(seed ^ 0xa53c)
    this.cardRng = new SeededRng(seed ^ 0xc89b)
    this.elapsed = this.kills = this.bosses = this.xp = this.combo = this.bestCombo = this.comboTime = 0
    this.hp = this.maxHp
    this.level = 1
    this.levels = initialLevels()
    this.timers = initialLevels()
    this.cards = []
    this.x =
      this.z =
      this.vx =
      this.vz =
      this.angle =
      this.shield =
      this.dash =
      this.dashCooldown =
      this.invulnerable =
        0
    this.dashId = this.castId = this.qiId = this.serial = this.attackIndex = this.crescent.life = 0
    this.nextAttack = 0.44
    this.nextSpawn = 0.6
    this.nextWave = WAVE_PERIOD
    this.nextBoss = BOSS_PERIOD
    for (const items of [this.shots, this.orbs, this.enemies]) for (const e of items) e.active = false
    for (const e of this.rain) e.life = 0
    for (const s of this.swords) s.phase = 'off'
    for (let i = 0; i < 7; i++) this.spawn('wolf', (i * tau) / 7 + 0.23, 0.95)
    this.updateSwords(0)
  }
  snapshot() {
    const boss = this.boss
    return {
      state: this.state,
      elapsed: this.elapsed,
      x: this.x, z: this.z, xp: this.xp, daily: this.daily,
      level: this.level,
      kills: this.kills,
      bosses: this.bosses,
      boss: boss ? { x: boss.x, z: boss.z, hp: boss.hp, maxHp: boss.maxHp } : null,
      enemies: this.enemyCount,
      orbs: this.orbs.reduce((n, o) => n + Number(o.active), 0),
      hp: this.hp,
      maxHp: this.maxHp,
      combo: this.combo,
      bestCombo: this.bestCombo,
      cards: this.cards.map((s) => ({ id: s.id })),
      upgrades: { ...this.levels },
      score: this.score,
    }
  }
  grantXp(value: number) {
    if (this.state !== 'playing' || value <= 0 || !Number.isFinite(value)) return
    this.xp += value
    const need = expForLevel(this.level)
    if (this.xp < need) return
    this.xp -= need
    this.level++
    this.cards = drawCards(this.levels, this.cardRng)
    if (this.cards.length) {
      this.state = 'upgrade'
      this.notify('upgrade', this.x, this.z)
    }
  }
  choose(i: number) {
    const card = this.cards[i]
    if (this.state !== 'upgrade' || !card) return
    this.levels[card.id]++
    if (card.id === 'shield') {
      this.shield = this.levels.shield
      this.timers.shield = 12
    } else this.timers[card.id] = 0.27
    this.notify('choose', this.x, this.z)
    this.cards = []
    this.state = 'playing'
  }
  private spawn(kind: Kind, theta: number, scale = 1.02) {
    let e = this.enemies.find(free)
    if (!e && kind === 'boss') e = this.enemies.find((m) => m.kind !== 'boss')
    if (!e) return
    const [health, speed, radius, damage] = stats[kind]
    const diff = difficulty(this.elapsed)
    e.active = true
    e.serial = ++this.serial
    e.x = Math.cos(theta) * ARENA_RX * scale
    e.z = Math.sin(theta) * ARENA_RZ * scale
    e.critical = false
    e.kind = kind
    e.hp = e.maxHp = health * diff.health
    e.speed = speed * diff.speed
    e.damage = damage * diff.damage
    e.radius = radius
    e.kx = e.kz = e.mark = e.frost = e.freeze = e.flash = e.dashHit = e.qiHit = 0
    e.cooldown = 1 + this.spawnRng.next()
    if (kind === 'boss') this.notify('boss', e.x, e.z)
  }
  private spawnRandom(a: number) {
    const t = this.elapsed,
      p = this.spawnRng.next()
    const kind =
      t > 65 && p < 0.1
        ? 'wraith'
        : t > 35 && p < 0.21
          ? 'archer'
          : t > 23 && p < 0.33
            ? 'stone'
            : t > 12 && p < 0.53
              ? 'shadow'
              : 'wolf'
    this.spawn(kind, a)
  }
  private spawns() {
    const rng = this.spawnRng
    if (this.elapsed + 1e-8 >= this.nextBoss) {
      this.spawn('boss', this.nextBoss === BOSS_PERIOD ? -Math.PI / 2 : tau * rng.next(), 0.95)
      this.nextBoss += BOSS_PERIOD
    }
    if (this.elapsed + 1e-8 >= this.nextWave) {
      const n = waveSize(this.nextWave / WAVE_PERIOD)
      this.nextWave += WAVE_PERIOD
      this.notify('wave', this.x, this.z)
      // Bring stragglers back into the wave if the pool is full.
      let slots = MAX_ENEMIES - this.enemyCount
      if (slots < n) {
        const far = this.enemies
          .filter((e) => e.active && e.kind !== 'boss')
          .sort((a, b) => dist(b, this) - dist(a, this))
        for (const e of far) {
          if (slots >= n || dist(e, this) < 9) break
          e.active = false
          slots++
        }
      }
      for (let i = 0; i < n; i++) this.spawnRandom((tau * (i + rng.next())) / n)
    }
    if (this.elapsed >= this.nextSpawn) {
      const diff = difficulty(this.elapsed)
      const count = this.enemyCount
      if (count < diff.target) this.spawnRandom(tau * rng.next())
      this.nextSpawn = this.elapsed + (count < diff.target * 0.8 ? 0.32 : diff.interval)
    }
  }
  private nearest(p: Point, r: number, exclude = 0) {
    let best: Enemy | undefined,
      min = r * r
    for (const e of this.enemies)
      if (e.active && (!exclude || e.mark !== exclude)) {
        const d = (e.x - p.x) ** 2 + (e.z - p.z) ** 2
        if (d < min) {
          min = d
          best = e
        }
      }
    return best
  }
  private drop(e: Enemy, xp: number) {
    const o = this.orbs.find(free)
    if (!o) return
    o.x = e.x
    o.z = e.z
    o.active = true
    o.following = false
    o.xp = xp
    o.age = 0
  }
  private hit(e: Enemy, base: number, sword = false) {
    const l = this.levels
    const crit = this.combatRng.next() < l.crit * 0.08
    const damage = base * (1 + l.luck * 0.1) * (crit ? 1.8 + 0.2 * l.crit : 1)
    e.hp -= damage
    e.critical = crit
    e.flash = 0.12
    const k = (e.kind === 'boss' ? 1 : 6) / Math.max(0.1, dist(e, this))
    e.kx = (e.x - this.x) * k
    e.kz = (e.z - this.z) * k
    this.notify(crit ? 'crit' : 'hit', e.x, e.z, undefined, undefined, e, damage)
    if (sword && l.ice) {
      e.frost = 2
      if (this.combatRng.next() < 0.12 + 0.04 * (l.ice - 1)) e.freeze = 1
      this.notify('ice', e.x, e.z)
    }
    if (e.hp > 0) return
    e.active = false
    this.kills++
    if (e.kind === 'boss') this.bosses++
    this.bestCombo = Math.max(this.bestCombo, ++this.combo)
    this.comboTime = 2.5
    this.notify(e.kind === 'boss' ? 'bossKill' : 'kill', e.x, e.z, undefined, undefined, e)
    this.drop(e, e.kind === 'boss' ? 65 : e.kind === 'stone' ? 6 : 3)
    if (this.combatRng.next() < 0.065) this.drop(e, 0)
  }
  private hurt(damage: number) {
    if (this.invulnerable > 0 || this.dash > 0 || this.hp <= 0) return
    this.invulnerable = 0.71
    if (this.shield) {
      this.shield--
      this.notify('break', this.x, this.z)
      this.notify('shield', this.x, this.z)
      return
    }
    this.hp = Math.max(0, this.hp - damage)
    this.notify('hurt', this.x, this.z)
    if (this.hp === 0) {
      this.state = 'dead'
      this.notify('dead', this.x, this.z)
    }
  }
  private move(dt: number, input: Input) {
    this.dashCooldown -= dt
    this.invulnerable -= dt
    this.dash -= dt
    if (this.dash <= 0) {
      const len = Math.hypot(input.x, input.z)
      const desired = len > 0.01 ? Math.atan2(-input.x, -input.z) : this.angle
      this.angle += angleDiff(desired, this.angle) * (1 - Math.exp(-15 * dt))
      const speed = (6.6 * (1 + 0.1 * this.levels.step)) / Math.max(1, len)
      this.vx += (input.x * speed - this.vx) * (1 - Math.exp(-12 * dt))
      this.vz += (input.z * speed - this.vz) * (1 - Math.exp(-12 * dt))
      if (input.dash && this.dashCooldown <= 0) {
        this.dash = 0.2
        this.dashId++
        this.dashCooldown = this.dashInterval
        this.angle = desired
        this.vx = -Math.sin(desired) * 32
        this.vz = -Math.cos(desired) * 32
        this.notify('dash', this.x, this.z)
      }
    }
    this.x += this.vx * dt
    this.z += this.vz * dt
    constrain(this)
  }
  private updateEnemies(dt: number) {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i]
      if (!e.active) continue
      const d = Math.max(0.001, dist(e, this))
      const dx = (this.x - e.x) / d,
        dz = (this.z - e.z) / d
      e.flash -= dt
      e.frost -= dt
      e.freeze -= dt
      if (e.freeze <= 0) e.cooldown -= dt
      let speed = e.speed * (e.frost > 0 ? 0.8 : 1)
      if (e.kind === 'archer') {
        if (d < 10) speed = d < 7 ? -speed : 0
        if (e.cooldown <= 0 && d < 15) {
          this.projectile(e, dx * 6, dz * 6, e.damage)
          e.cooldown = 2.65
        }
      }
      if (e.kind === 'wraith' && e.cooldown < 0) {
        speed *= 3.35
        if (e.cooldown < -0.45) e.cooldown = 3
      }
      if (e.kind === 'boss' && e.cooldown <= 0) {
        for (let n = 0; n < 12; n++) {
          const a = (n * tau) / 12 + this.elapsed
          this.projectile(e, Math.sin(a) * 5.3, Math.cos(a) * 5.3, e.damage * 0.58)
        }
        e.cooldown = 2.35
      }
      if (e.freeze > 0) speed = 0
      if (this.dash > 0 && e.dashHit !== this.dashId && d < e.radius + 1.18) {
        e.dashHit = this.dashId
        this.hit(e, 50)
        if (!e.active) continue
      } else if (d < e.radius + 0.51 && e.freeze <= 0) {
        this.hurt(e.damage)
        if (this.hp <= 0) return
        speed = -1.7
      }
      e.x += dt * (dx * speed + e.kx)
      e.z += dt * (dz * speed + e.kz)
      e.kx *= Math.exp(-10 * dt)
      e.kz *= Math.exp(-10 * dt)
      for (let j = 0; j < i; j++) {
        const b = this.enemies[j]
        if (!b.active) continue
        const x = e.x - b.x,
          z = e.z - b.z,
          // Make room for wide silhouettes without enlarging the contact hitboxes.
          min = (e.radius + b.radius) * (e.kind === 'boss' || b.kind === 'boss' ? 1.12 : 1.54)
        if (x * x + z * z >= min * min) continue
        const factor = (min / Math.max(0.01, Math.hypot(x, z)) - 1) * 0.34
        e.x += x * factor
        e.z += z * factor
        b.x -= x * factor
        b.z -= z * factor
      }
    }
    // Resolve after crowd separation, which can push earlier enemies back into
    // the player. Leave a small overlap with the 0.51 contact hitbox.
    for (const e of this.enemies) {
      if (!e.active) continue
      if (this.dash <= 0) {
        const x = e.x - this.x, z = e.z - this.z
        const min = e.radius + 0.48
        if (x * x + z * z < min * min) {
          const d = Math.hypot(x, z)
          e.x = this.x + (d ? x / d : 1) * min
          e.z = this.z + (d ? z / d : 0) * min
        }
      }
      constrain(e, 1.06)
    }
  }
  private updateSwords(dt: number) {
    const count = 1 + this.levels.sword
    const t = this.elapsed
    const turn = this.attackIndex % count
    for (let i = 0; i < count; i++) {
      const s = this.swords[i]
      const a = t * 2.87 + (tau * i) / count
      const ox = this.x + Math.cos(a) * 2.33,
        oz = this.z + Math.sin(a) * 2.33 * 0.55,
        oy = 1.7 + Math.sin(a * 2) * 0.36
      if (s.phase === 'off') {
        s.x = ox
        s.y = oy
        s.z = oz
        s.phase = 'orbit'
      }
      if (t >= this.nextAttack && turn === i && s.phase === 'orbit') {
        const e = this.nearest(this, 11.5)
        if (e) {
          s.target = e
          s.serial = e.serial
          s.phase = 'strike'
          this.nextAttack = t + 0.69 / count
          this.attackIndex++
        }
      }
      const e = s.target
      if (s.phase === 'strike' && (!e?.active || s.serial !== e.serial)) s.phase = 'return'
      if (s.phase === 'orbit') {
        s.x = ox
        s.y = oy
        s.z = oz
        s.dx = -Math.sin(a)
        s.dz = Math.cos(a) * 0.55
        s.dy = 0.31 * Math.cos(2 * a)
        continue
      }
      const strike = s.phase === 'strike'
      const x = (strike ? e!.x : ox) - s.x,
        y = (strike ? 0.84 : oy) - s.y,
        z = (strike ? e!.z : oz) - s.z
      const d = Math.max(0.001, Math.hypot(x, y, z))
      const f = Math.min(1, ((strike ? 42 : 32) * dt) / d)
      s.dx = x / d
      s.dz = z / d
      s.dy = y / d
      s.x += x * f
      s.y += y * f
      s.z += z * f
      if (f === 1) {
        if (strike) this.hit(e!, 36 * (1 + 0.15 * this.levels.sword), true)
        s.phase = strike ? 'return' : 'orbit'
      }
    }
  }
  private projectile(p: Point, vx: number, vz: number, damage: number, target?: Enemy) {
    const shot = this.shots.find(free)
    if (!shot) return
    shot.x = p.x
    shot.z = p.z
    shot.vx = vx
    shot.vz = vz
    shot.damage = damage
    shot.target = target
    shot.serial = target?.serial ?? 0
    shot.life = 4
    shot.active = true
  }
  private updateShots(dt: number) {
    for (const s of this.shots)
      if (s.active) {
        s.life -= dt
        if (s.life <= 0) {
          s.active = false
          continue
        }
        if (s.target) {
          if (!s.target.active || s.target.serial !== s.serial) {
            const e = this.nearest(s, 20)
            if (!e) {
              s.active = false
              continue
            }
            s.target = e
            s.serial = e.serial
          }
          const d = dist(s, s.target)
          if (d < dt * 24 + 0.35) {
            this.notify('starHit', s.target.x, s.target.z)
            this.hit(s.target, s.damage)
            s.active = false
            continue
          }
          s.vx = ((s.target.x - s.x) / d) * 24
          s.vz = ((s.target.z - s.z) / d) * 24
        } else if (dist(s, this) < 0.8) {
          this.hurt(s.damage)
          s.active = false
          if (this.hp <= 0) return
        }
        s.x += s.vx * dt
        s.z += s.vz * dt
      }
  }
  private magic(dt: number) {
    const l = this.levels,
      t = this.timers
    if (l.shield && (t.shield -= dt) <= 0) {
      this.shield = l.shield
      t.shield += 12
      this.notify('shield', this.x, this.z)
    }
    if (l.fire && (t.fire -= dt) <= 0) {
      t.fire += 0.45
      for (const e of this.enemies)
        if (e.active && dist(e, this) < 4.2 + e.radius) {
          this.hit(e, 22 + 6 * (l.fire - 1))
          this.notify('burn', e.x, e.z)
        }
    }
    if (l.qi && (t.qi -= dt) <= 0) {
      const c = this.crescent
      c.x = this.x
      c.z = this.z
      c.dx = -Math.sin(this.angle)
      c.dz = -Math.cos(this.angle)
      c.life = 1.23
      t.qi += 5
      this.qiId++
      this.notify('qi', this.x, this.z)
    }
    const c = this.crescent
    if (c.life > 0) {
      c.life -= dt
      c.x += c.dx * dt * 18
      c.z += c.dz * dt * 18
      for (const e of this.enemies)
        if (e.active && e.qiHit !== this.qiId) {
          const x = e.x - c.x,
            z = e.z - c.z,
            side = x * c.dz - z * c.dx
          if (
            Math.abs(side) < 4.6 + e.radius &&
            Math.abs(x * c.dx + z * c.dz + 0.087 * side * side) < e.radius + 0.82
          ) {
            this.hit(e, 80 + 25 * (l.qi - 1))
            e.qiHit = this.qiId
          }
        }
    }
    if (l.stars && (t.stars -= dt) <= 0) {
      this.castId++
      let count = 0
      for (let i = 0; i < 3 + l.stars; i++) {
        const e = this.nearest(this, 22, this.castId)
        if (!e) break
        e.mark = this.castId
        this.projectile(this, 0, 0, 45 + (l.stars - 1) * 12, e)
        count++
      }
      if (count) {
        this.notify('stars', this.x, this.z)
        t.stars = 5
      }
    }
    if (l.thunder && (t.thunder -= dt) <= 0) {
      this.castId++
      let p: Point = this
      for (let i = 0; i < l.thunder + 2; i++) {
        const e = this.nearest(p, 16, this.castId)
        if (!e) break
        e.mark = this.castId
        this.notify(i ? 'arc' : 'thunder', e.x, e.z, p.x, p.z)
        this.hit(e, 55)
        p = e
        t.thunder = 3.5
      }
    }
    if (l.myriad && (t.myriad -= dt) <= 0) {
      t.myriad += 4.5 - 0.4 * (l.myriad - 1)
      this.notify('myriad', this.x, this.z)
      this.castId++
      for (let i = 0; i < 10 + 3 * (l.myriad - 1); i++) {
        const r = this.rain[i],
          e = this.nearest(this, 15, this.castId)
        const a = this.combatRng.next() * tau,
          d = 2 + this.combatRng.next() * 7
        if (e) e.mark = this.castId
        r.x = e ? e.x : this.x + Math.sin(a) * d
        r.z = e ? e.z : this.z + Math.cos(a) * d
        r.life = r.duration = 0.28 + 0.038 * i
      }
    }
    for (const r of this.rain)
      if (r.life > 0 && (r.life -= dt) <= 0) {
        this.notify('impact', r.x, r.z)
        for (const e of this.enemies) if (e.active && dist(r, e) < 2.45 + e.radius) this.hit(e, 60)
      }
  }
  private collect(dt: number) {
    const l = this.levels.spirit
    for (const o of this.orbs)
      if (o.active) {
        o.age += dt
        if (o.age < 0.25) continue
        const d = dist(o, this)
        if (!o.following && d > 11 * (1 + 0.6 * l) && l < 5) continue
        o.following = true
        const step = dt * Math.min(37, 9 + o.age * 11)
        if (d < step + 0.45) {
          o.active = false
          if (o.xp) {
            this.notify('collect', o.x, o.z, this.x, this.z)
            this.grantXp(o.xp * (1 + 0.15 * l))
          } else {
            this.hp = Math.min(this.maxHp, this.hp + 18)
            this.notify('heal', this.x, this.z)
          }
          if (this.state !== 'playing') return
        } else {
          o.x += ((this.x - o.x) * step) / d
          o.z += ((this.z - o.z) * step) / d
        }
      }
  }
  update(dt: number, input: Input) {
    if (this.state !== 'playing') return
    this.elapsed += dt
    if ((this.comboTime -= dt) <= 0) this.combo = 0
    this.hp = Math.min(this.maxHp, this.hp + dt * 0.6 * this.levels.heal)
    this.move(dt, input)
    this.spawns()
    this.updateEnemies(dt)
    if (this.hp <= 0) return
    this.updateSwords(dt)
    this.magic(dt)
    this.updateShots(dt)
    if (this.hp > 0) this.collect(dt)
  }
}
