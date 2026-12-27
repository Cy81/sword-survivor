import type { Arena } from '../core/arena'
import type { Enemy, Kind } from '../core/types'
import { height, orderAt, Sprites, tau } from './sprites'

const facesRight = (kind: Kind) => kind === 'archer' || kind === 'wraith'
const deadTime = 0.11
interface Ghost {
  x: number
  z: number
  face: number
  time: number
  dash: boolean
}
interface Fallen {
  kind: Kind
  x: number
  z: number
  face: number
  time: number
}

export class Actors {
  private face = 1
  private ghosts: Ghost[] = []
  private fallen: Fallen[] = []
  private lastGhost = -1
  private direction = new Map<Enemy, { serial: number, face: number }>()

  reset() {
    this.ghosts.length = this.fallen.length = 0
    this.direction.clear()
    this.lastGhost = -1
    this.face = 1
  }

  fall(e: Enemy) {
    this.fallen.push({ kind: e.kind, x: e.x, z: e.z, time: deadTime, face: this.direction.get(e)?.face ?? 1 })
    this.direction.delete(e)
  }

  tick(g: Arena, dt: number) {
    for (const list of [this.ghosts, this.fallen]) {
      for (let i = list.length - 1; i >= 0; i--)
        if ((list[i].time -= dt) <= 0) list.splice(i, 1)
    }
    if (Math.abs(g.vx) > 0.3) this.face = Math.sign(g.vx)
    const dash = g.dash > 0
    if (Math.hypot(g.vx, g.vz) > 2 && g.elapsed - this.lastGhost >= (dash ? 0.045 : 0.065)) {
      this.lastGhost = g.elapsed
      this.ghosts.push({ x: g.x, z: g.z, face: this.face, dash, time: dash ? 0.3 : 0.23 })
      if (this.ghosts.length > 4) this.ghosts.shift()
    }
  }

  draw(s: Sprites, g: Arena, t: number, menu: boolean) {
    const x = menu ? 3.3 : g.x, z = menu ? 1.12 : g.z
    const h = height.hero * (menu ? 3.72 : 1)
    const aura = menu ? 13.3 : 5.14
    if (!menu) {
      // Darken the painted inlay locally so the white robe stays legible in the centre.
      s.plane(s.fx.shadow, 0, 2, 0, 39, 19, 0, 0x061422, 0.49, false)
      const shade = s.plane(s.fx.shadow, x, 0, z, h * 1.38, h * 1.26, orderAt(z) - 0.05, 0x061224, 0.65, false)
      shade.translateY(h * 0.46)
    }
    s.ground(s.fx.sigil, x, z, aura, 0x54fff8, 0.76 + 0.17 * Math.sin(t * 3), -t * 0.42)
    s.glow(x, h * 0.47, z, h * 1.37, 0x32efff, menu ? 0.105 : 0.115, orderAt(z) - 0.03)
    for (const ghost of this.ghosts) {
      const p = s.actor('hero', ghost.x, 0, ghost.z, h, ghost.face, ghost.time * (ghost.dash ? 2.1 : 1.1), false)
      p.material.color.setHex(0x57fffd)
      p.renderOrder = 7
    }
    const hero = s.actor('hero', x, menu ? 0.12 + 0.1 * Math.sin(t * 1.9) : 0, z,
      h * (1 + 0.007 * Math.sin(t * 3)), this.face)
    hero.material.color.setScalar(menu ? 1.32 : 1.28)
    if (menu) return
    hero.renderOrder += 0.6
    if (g.invulnerable > 0) hero.material.color.multiplyScalar(1 + 0.4 * Math.sin(t * 36))
    if (g.shield) {
      const b = s.plane(s.fx.barrier, x, 0, z, 7, 7, 58, 0xffc35d, 0.78 + 0.18 * Math.sin(t * 4))
      b.translateY(h * 0.49)
    }
    if (g.levels.fire) {
      s.ground(s.fx.flame, x, z, 10, 0xff7532, 0.87, t * 0.61)
      s.ground(s.fx.ring, x, z, 9.6, 0xff531e, 0.35)
      for (let i = 0; i < 44; i++) {
        const f = (i * 0.37 + t * 1.34) % 1, a = i * tau / 44 + t * 0.54
        s.spark(x + Math.cos(a) * 4.1, 1.36 * f, z + Math.sin(a) * 4.1,
          0.15, 0.45, -0.4, f > 0.35 ? 0xffba35 : 0xff4219, 3 * (1 - f))
      }
    }
    for (const e of g.enemies) if (e.active) this.enemy(s, g, e, t)
    for (const e of this.fallen) {
      const ratio = e.time / deadTime
      const p = s.actor(e.kind, e.x, 0, e.z, height[e.kind] * (1.15 - 0.15 * ratio), e.face, ratio, false)
      p.material.color.setScalar(1.6 + ratio * 1.8)
    }
  }

  private enemy(s: Sprites, g: Arena, e: Enemy, t: number) {
    const { x, z, kind, serial } = e
    const boss = kind === 'boss', shade = kind === 'shadow', spirit = kind === 'wraith'
    const phase = t * (boss ? 2.2 : spirit ? 3.6 : e.speed * 3.2) + serial
    const frozen = e.freeze > 0
    const y = frozen ? 0 : spirit ? 0.35 + 0.25 * Math.sin(phase) :
      (boss ? 0.045 : 0.095) * Math.abs(Math.sin(phase))
    const sign = Math.sign(g.x - x) * (facesRight(kind) ? 1 : -1)
    const previous = this.direction.get(e)
    const face = Math.abs(g.x - x) > 0.25 && !frozen ? sign : previous?.serial === serial ? previous.face : 1
    if (face !== previous?.face || serial !== previous?.serial) this.direction.set(e, { serial, face })
    if (boss) {
      s.ground(s.fx.formation, x, z, 11.2, 0xff2415, 0.84, t * 0.34)
      s.glow(x, 3.1, z, 11, 0xff1909, 0.96 + 0.33 * Math.sin(phase), orderAt(z) - 0.02)
    }
    const occludesHero = z - g.z > 0.34 && z - g.z < 4 && Math.abs(g.x - x) < e.radius + 0.9
    const p = s.actor(kind, x, y, z, height[kind], face, occludesHero ? 0.6 : spirit ? 0.9 : 1)
    if (shade && !frozen) {
      p.rotateZ(face * 0.15 * Math.sin(phase))
      p.scale.x *= 1.13 + 0.075 * Math.sin(phase)
    }
    const color = p.material.color
    color.setScalar(boss ? 1.62 : kind === 'stone' ? 1.13 : 1.52)
    if (e.frost > 0 || frozen) color.setRGB(0.6, 0.85, 1.25).multiplyScalar(frozen ? 2 : 1.4)
    if (e.flash > 0) {
      const k = e.flash / 0.12 * (e.critical ? 4 : 2.2)
      color.r += k
      color.g += k * 0.91
      color.b += k * 0.82
    }
  }
}
