import { PerspectiveCamera, Vector3 } from 'three'
import type { Arena } from '../core/arena'
import { height, floorX, floorZ } from './sprites'
import type { Enemy } from '../core/types'

export class Overlay {
  private numbers = Array.from({ length: 48 }, () => ({
    x: 0, z: 0, h: 0, value: '', crit: false, rotation: 0, life: 0, offset: 0,
  }))
  private next = 0
  private point = new Vector3()
  private ctx: CanvasRenderingContext2D

  constructor(canvas: HTMLCanvasElement, private camera: PerspectiveCamera) {
    this.ctx = canvas.getContext('2d')!
  }

  resize(w: number, h: number) {
    const canvas = this.ctx.canvas, dpr = Math.min(devicePixelRatio, 2)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    this.ctx.setTransform(canvas.width / 1280, 0, 0, canvas.height / 720, 0, 0)
    this.ctx.lineJoin = 'round'
    this.ctx.textAlign = 'center'
    this.ctx.lineWidth = 2.5
    this.ctx.strokeStyle = '#100d18'
  }

  hit(e: Enemy, amount: number) {
    const n = this.numbers[this.next++ % this.numbers.length]
    // Keep early impacts to either side of the boss, below the arrival banner.
    n.x = e.x + (e.kind === 'boss' ? (this.next % 2 ? 4.3 : -4.3) : Math.random() * 1.1 - 0.55)
    n.z = e.z
    n.h = e.kind === 'boss' ? height.boss * 0.68 : height[e.kind] + 0.17
    // Keep the same offset for the whole flight to prevent labels swapping mid-air.
    n.offset = 0
    const origin = this.project(n.x, n.z, n.h)
    const x = origin.x, y = origin.y
    for (const offset of [0, 38, -38, 76, -76, 114, -114]) {
      n.offset = offset
      const overlap = this.numbers.some(other => {
        if (other === n || other.life < 0.15) return false
        const p = this.project(other.x, other.z, other.h)
        const large = e.critical || other.crit
        return Math.abs(p.x + other.offset - x - offset) < (large ? 56 : 34) &&
          Math.abs(p.y - 44 * (1 - other.life / 0.7) - y) < (large ? 42 : 22)
      })
      if (!overlap) break
    }
    n.value = String(Math.round(amount))
    n.crit = e.critical
    n.rotation = n.crit ? Math.random() * 0.48 - 0.24 : 0
    n.life = 0.7
  }

  reset() {
    for (const n of this.numbers) n.life = 0
  }

  tick(dt: number) {
    for (const n of this.numbers) n.life -= dt
  }

  private project(x: number, z: number, h: number) {
    const v = this.point.set(floorX(x), 0, floorZ(z)).applyMatrix4(this.camera.matrixWorldInverse)
    const unit = -360 * this.camera.projectionMatrix.elements[5] / v.z
    v.applyMatrix4(this.camera.projectionMatrix)
    return v.set((v.x + 1) * 640, (1 - v.y) * 360 - unit * h, unit)
  }

  draw(g: Arena) {
    const c = this.ctx
    c.clearRect(0, 0, 1280, 720)
    if (g.state === 'menu') return
    for (const e of g.enemies) {
      if (!e.active || e.hp >= e.maxHp || e.kind === 'boss') continue
      const p = this.project(e.x, e.z, height[e.kind] + 0.35)
      const w = p.z * 1.2, h = e.kind === 'stone' ? 4 : 2.5
      c.fillStyle = '#140f1ee6'
      c.fillRect(p.x - w / 2 - 1, p.y - 1, w + 2, h + 2)
      c.fillStyle = e.freeze > 0 ? '#8dffff' : '#ff705e'
      c.fillRect(p.x - w / 2, p.y, w * e.hp / e.maxHp, h)
    }
    for (const n of this.numbers) {
      if (n.life <= 0) continue
      const p = this.project(n.x, n.z, n.h)
      const f = n.life / 0.7
      c.save()
      c.translate(p.x + n.offset + (n.crit ? Math.sin(f * 100) * f ** 4 * 3 : 0), p.y - 44 * (1 - f))
      c.rotate(n.rotation)
      c.globalAlpha = Math.min(1, f * 2.2)
      c.fillStyle = n.crit ? '#ffdb78' : '#fffef3'
      c.font = 'bold ' + (n.crit ? 34 : 22) + 'px Georgia, "Noto Serif CJK SC", serif'
      c.strokeText(n.value, 0, 0)
      c.fillText(n.value, 0, 0)
      if (n.crit) {
        c.font = 'bold 15px KaiTi, "AR PL UKai CN", serif'
        c.strokeText('暴击', 0, -31)
        c.fillText('暴击', 0, -31)
      }
      c.restore()
    }
  }
}
