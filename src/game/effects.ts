import type { Arena } from '../core/arena'
import type { Cue, Enemy, Kind } from '../core/types'
import { Sprites, tau } from './sprites'

const colors: Record<Kind, number> = {
  wolf: 0xb978ff, stone: 0xffb163, shadow: 0x308bc8,
  wraith: 0xa585ff, archer: 0x66ffb4, boss: 0xff3514,
}
const durations: Partial<Record<Cue, number>> = {
  hit: 0.12, crit: 0.15, myriad: 0.35, thunder: 0.18, arc: 0.18, impact: 0.29,
  ice: 0.28, dash: 0.22, bossKill: 0.66, shield: 0.4, starHit: 0.19, collect: 0.16, kill: 0.21,
}
interface Effect {
  type: Cue
  x: number
  z: number
  fromX: number
  fromZ: number
  life: number
  duration: number
  seed: number
  color: number
}

export class Effects {
  private events: Effect[] = []
  private particles = Array.from({ length: 660 }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    size: 0, color: 0, life: 0, duration: 0, gravity: 0,
  }))
  private index = 0

  reset() {
    this.events.length = 0
    for (const p of this.particles) p.life = 0
  }

  private burst(x: number, z: number, n: number, color: number, speed = 7, lift = false) {
    for (let i = 0; i < n; i++) {
      const p = this.particles[this.index++ % this.particles.length]
      const a = Math.random() * tau
      const v = (0.3 + Math.random()) * speed
      p.x = x + (lift ? Math.cos(a) : 0)
      p.z = z + (lift ? Math.sin(a) : 0)
      p.y = lift ? 0 : 0.85
      p.vx = Math.cos(a) * v
      p.vz = Math.sin(a) * v
      p.vy = speed * (0.4 + Math.random()) + (lift ? 4 : 0)
      p.gravity = lift ? 0 : 22
      p.duration = p.life = 0.19 + Math.random() * 0.3 + (lift ? 0.33 : 0)
      p.size = 0.16 + Math.random() * 0.29
      p.color = i % 5 ? color : 0xfff9d6
    }
  }

  cue(type: Cue, x: number, z: number, fromX = x, fromZ = z, enemy?: Enemy) {
    const duration = durations[type]
    const color = enemy ? colors[enemy.kind] : 0x87ffff
    if (duration) this.events.push({ type, x, z, fromX, fromZ, duration, life: duration, seed: Math.random(), color })
    switch (type) {
      case 'crit':
      case 'hit': this.burst(x, z, 7, 0x88ffff); break
      case 'kill': this.burst(x, z, 11, color, 6); break
      case 'bossKill':
        this.burst(x, z, 56, colors.boss, 16)
        this.burst(x, z, 25, 0xffc251, 9)
        break
      case 'thunder':
      case 'impact': this.burst(x, z, 10, 0xb5fff9, 9); break
      case 'starHit': this.burst(x, z, 8, 0xc78fff); break
      case 'break': this.burst(x, z, 26, 0xffd171, 11); break
      case 'ice': this.burst(x, z, 8, 0x53afff, 5); break
      case 'burn': this.burst(x, z, 5, 0xff6326, 1.5, true); break
      case 'heal': this.burst(x, z, 19, 0x61ff8c, 1, true); break
    }
  }

  tick(dt: number) {
    for (let i = this.events.length - 1; i >= 0; i--)
      if ((this.events[i].life -= dt) <= 0) this.events.splice(i, 1)
    for (const p of this.particles) {
      if (p.life <= 0) continue
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      p.vy -= dt * p.gravity
    }
  }

  draw(s: Sprites, g: Arena) {
    for (const p of this.particles) {
      if (p.life <= 0 || p.y < 0) continue
      const f = p.life / p.duration
      s.spark(p.x, p.y, p.z, p.size * 0.64, p.size * (1 + f),
        s.angle(p.vx, p.vy, p.vz) - Math.PI / 2, p.color, 3.4 * f)
    }
    for (const o of g.orbs) {
      if (!o.active) continue
      const y = 0.42 + 0.14 * Math.sin(4 * o.age)
      const color = o.xp ? 0x22fbe5 : 0x57ff6b
      s.orb(o.x, y, o.z, color, o.following)
      if (o.following) s.trail(o.x, y, o.z, s.angle(g.x - o.x, 0, g.z - o.z), 1.26, 0.24, color, 0.94)
    }
    for (const e of this.events) {
      const { type, x, z, fromX, fromZ, seed } = e
      const f = e.life / e.duration, progress = 1 - f
      switch (type) {
        case 'hit':
        case 'crit': {
          const size = type === 'crit' ? 5.1 : 3.6
          const p = s.plane(s.fx.arc, x, 1.1, z, size, size * 0.38, 72, 0xbdffff, f * 1.62)
          p.rotateZ((seed - 0.5) * 2.3 + (seed > 0.5 ? Math.PI : 0))
          s.glow(x, 1, z, 2.1, type === 'crit' ? 0xffd883 : 0xc3ffff, f * 0.92)
          break
        }
        case 'myriad':
          s.ground(s.fx.formation, x, z, 10, 0x5dfff7, 0.92 + 0.39 * Math.cos(f * 13), progress * 0.4)
          break
        case 'thunder':
        case 'arc': {
          const chain = type === 'arc'
          const dx = fromX - x, dz = fromZ - z
          const length = chain ? s.span(dx, dz) : 42
          const a = chain ? s.angle(dx, 0, dz) - Math.PI / 2 : (seed - 0.5) * 0.33
          const blink = Math.floor(progress * 3)
          const map = s.fx.bolts[(Math.floor(seed * 6) + blink) % 6]
          const intensity = 1 - (progress * 3 % 1) * 0.67
          for (const color of [0xf6ffff, 0x189aff]) {
            const p = s.plane(map, x, 0.86, z, chain ? 2.1 : 7.4, length, 74, color, intensity * (chain ? 1.65 : 1.24))
            p.rotateZ(a)
            p.translateY(length * 0.5)
            if (color === 0x189aff) p.scale.x *= 0.91
          }
          s.ground(s.fx.ring, x, z, 3.9 - f, 0x83faff, intensity)
          s.glow(x, 0.6, z, 3.9, 0x72cfff, f * 1.6)
          break
        }
        case 'ice': s.ground(s.fx.ring, x, z, 3.3 - f, 0x4dafff, f); break
        case 'shield': s.glow(x, 1.3, z, 5, 0xffb841, f); break
        case 'dash': {
          const a = s.angle(g.vx, 0, g.vz)
          for (let i = 0; i < 5; i++) {
            const p = s.trail(g.x, 1.8, g.z, a, 2.5 + progress * 6, 0.21, 0xcfffff, f * 1.8)
            p.translateY((i - 2) * 0.48)
          }
          break
        }
        case 'starHit':
          s.plane(s.fx.star, x, 1, z, 4, 4, 74, 0xe9c3ff, f * 2)
          break
        case 'collect':
          s.glow(x * f + g.x * progress, progress * 2, z * f + g.z * progress, 0.55, 0x75fff1, 1.8 * f)
          break
        case 'bossKill':
        case 'impact':
        case 'kill': {
          const big = type === 'bossKill'
          const size = big ? 19 : type === 'kill' ? 2.8 : 5
          s.ground(s.fx.ring, x, z, size * (1 - f * f * 0.9), e.color, f)
          if (type !== 'kill') s.glow(x, 0.86, z, size * 0.74, big ? 0xff6a19 : 0x51f5ff, f * 0.81)
        }
      }
    }
  }
}
