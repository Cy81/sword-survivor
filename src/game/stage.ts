import { AdditiveBlending, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import type { Sprites } from './sprites'

export class Stage {
  private dust = Array.from({ length: 128 }, () => ({
    x: Math.random() * 76 - 38, z: Math.random() * 26 - 13, y: Math.random() * 40,
    speed: 0.25 + Math.random() * 0.82, size: 0.08 + Math.random() ** 2 * 0.29,
  }))
  private moon: Mesh<PlaneGeometry, MeshBasicMaterial>

  constructor(private sprites: Sprites) {
    const { camera, art, fx } = sprites
    const distance = 160
    const h = 2 * distance * Math.tan(camera.fov * Math.PI / 360)
    const w = h * camera.aspect
    const backdrop = new Mesh(new PlaneGeometry(w, h),
      new MeshBasicMaterial({ map: art.backdrop, depthWrite: false, toneMapped: false }))
    backdrop.position.z = -distance
    backdrop.renderOrder = -100
    this.moon = new Mesh(new PlaneGeometry(h * 0.62, h * 0.62),
      new MeshBasicMaterial({ map: fx.glow, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, color: 0xff3716 }))
    this.moon.position.set(w * 0.193, h * 0.333, -distance)
    this.moon.renderOrder = -90
    camera.add(backdrop, this.moon)
  }

  draw(t: number, boss: boolean) {
    this.moon.material.opacity = 0.12 + 0.065 * Math.sin(t * 1.24)
    this.dust.forEach((p, i) => {
      const x = p.x + 1.5 * Math.sin(p.y + t * p.speed * 0.54)
      const y = (p.y + p.speed * t) % 40 - 5
      const intensity = (1.1 + Math.sin(i + t * 2.1)) * 1.2
      const color = boss && i % 3 === 0 ? 0xff4824 : i % 2 ? 0xaffff8 : 0xffce76
      this.sprites.spark(x, y, p.z, p.size, p.size * 1.3, -0.55, color, intensity)
    })
  }
}
