import type { Arena } from '../core/arena'
import { artScale, orderAt, Sprites, tau } from './sprites'

function blade(s: Sprites, x: number, y: number, z: number, length: number, angle: number, power: number, order = 64) {
  const p = s.plane(s.art.sword, x, y, z, length * 0.268, length, order, 0xffffff, 1, false)
  p.rotateZ(angle)
  p.material.color.setScalar(1.62)
  const aura = s.plane(s.fx.glow, x, y, z, length * 0.44, length * 1.48, order + 0.1, 0x33f8ff, power)
  aura.rotateZ(angle)
  aura.translateY(-length * 0.16)
  const tip = s.plane(s.fx.star, x, y, z, length * 0.37, length * 0.37, order + 0.2, 0xcaffff, 0.82)
  tip.rotateZ(angle)
  tip.translateY(-length * 0.46)
}

export function swords(s: Sprites, game: Arena, t: number, menu: boolean) {
  if (menu) {
    for (let i = 0; i < 5; i++) {
      const a = t * 0.52 + tau * i / 5
      const x = 3.3 + Math.cos(a) * 8.5, z = 1.12 + Math.sin(a) * 4.3
      const y = 9.3 + 2.1 * Math.sin(a * 2)
      const order = z > 0 ? 64 : 18
      s.trail(x, y, z, s.angle(-Math.sin(a), 0.3 * Math.cos(2 * a), Math.cos(a) * 0.56),
        4, 0.87, 0x54fcff, 0.46, order - 1)
      blade(s, x, y, z, 4.9, 0.39 * Math.sin(a), 0.21, order)
    }
    return
  }
  for (const b of game.swords) {
    if (b.phase === 'off') continue
    const { x, y, z, dx, dy, dz } = b
    const orbit = b.phase === 'orbit'
    const a = s.angle(dx, dy * 1.77, dz)
    const order = orbit && z < game.z ? orderAt(z) : 64
    const lift = (y - 0.84) * 0.77
    s.trail(x, y + lift, z, a, orbit ? 2.6 : 5.1, orbit ? 0.53 : 0.87, 0x54faff, orbit ? 0.59 : 0.95, order - 1)
    if (!orbit) s.trail(x, y + lift, z, a, 4.3, 0.27, 0xd5ffff, 0.82)
    blade(s, x, y + lift, z, 3 * artScale, orbit ? -0.35 * dx : a + Math.PI / 2, 0.52, order)
  }
  for (const r of game.rain) {
    if (r.life <= 0) continue
    const k = r.life / r.duration
    const x = r.x - 2.5 * k, y = 16 * k, z = r.z - 1.2 * k
    const a = s.angle(2.5, -16, 1.2)
    s.ground(s.fx.ring, r.x, r.z, 1.65 - k, 0x77ffff, 0.42)
    s.trail(x, y, z, a, 9, 1.14, 0x6cfaff, 1.03)
    blade(s, x, y, z, 3.6, a + Math.PI / 2, 0.53)
  }
  for (const b of game.shots) {
    if (!b.active) continue
    const a = s.angle(b.vx, 0, b.vz)
    const color = b.target ? 0xcb85ff : 0xff3a23
    s.trail(b.x, 0.84, b.z, a, b.target ? 3.2 : 1.65, 0.54, color, 1.24)
    s.glow(b.x, 0.84, b.z, 1.22, color, 1.8)
    if (b.target) {
      const p = s.plane(s.art.sword, b.x, 0.84, b.z, 0.44, 1.65, 66, 0xe8aaff, 1)
      p.rotateZ(a + Math.PI / 2)
    } else {
      s.glow(b.x, 0.84, b.z, 0.39, 0xffde91, 2.4)
    }
  }
  const c = game.crescent
  if (c.life > 0) {
    const a = s.angle(c.dx, 0, c.dz)
    for (let i = 3; i >= 0; i--) {
      const p = s.plane(s.fx.arc, c.x, 0.85, c.z, 7.2, 3.5, 66, i ? 0x1aefff : 0xd7ffff, i ? 0.45 / i : 1.21)
      p.rotateZ(a - Math.PI / 2)
      p.translateY(-i * 0.57)
    }
  }
}
