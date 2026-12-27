import {
  AdditiveBlending, Color, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  NormalBlending, Object3D, PerspectiveCamera, PlaneGeometry, Scene, Texture, Vector3,
} from 'three'
import type { Art } from './assets'
import { makeTextures } from './factory'
import type { Kind } from '../core/types'

// Calibrate the contact points to the painted rim, keeping upright art undistorted.
// At 720p the camera resolves ~16.6 px per unit. The reference art uses ~29 px.
const scaleX = 1.115, scaleZ = 0.845
export const floorX = (x: number) => x * scaleX
export const floorZ = (z: number) => z * scaleZ - 1.06
export const artScale = 1.61
export const height = {
  hero: 3.6 * artScale, wolf: 2.3 * artScale, archer: 3 * artScale, shadow: 1.7 * artScale,
  stone: 3.6 * artScale, wraith: 3.2 * artScale, boss: 6.8 * artScale,
}
export const tau = 2 * Math.PI
export const orderAt = (z: number) => 30 + z * 1.8
type Plane = Mesh<PlaneGeometry, MeshBasicMaterial>
const geometry = new PlaneGeometry()
const turn = new Matrix4()
const flat = new Object3D()
flat.rotation.x = -Math.PI / 2

function material(map: Texture, luminous: boolean) {
  return new MeshBasicMaterial({
    map, transparent: true, depthTest: false, depthWrite: false,
    blending: luminous ? AdditiveBlending : NormalBlending,
  })
}

// Retain meshes between frames. Only active planes enter the transparent draw list.
export class Sprites {
  readonly fx = makeTextures()
  private planes: Plane[] = []
  private used = 0
  private point = new Object3D()
  private tint = new Color()
  private sparks = new InstancedMesh(geometry, material(this.fx.spark, true), 900)
  private orbs = new InstancedMesh(geometry, material(this.fx.glow, true), 800)
  private up = new Vector3()

  constructor(readonly scene: Scene, readonly camera: PerspectiveCamera, readonly art: Art) {
    for (const batch of [this.sparks, this.orbs]) {
      batch.frustumCulled = false
      batch.instanceMatrix.setUsage(DynamicDrawUsage)
      this.scene.add(batch)
    }
    this.sparks.renderOrder = 78
    this.orbs.renderOrder = 6
  }

  begin() {
    this.used = 0
    this.sparks.count = this.orbs.count = 0
    this.up.set(0, 1, 0).applyQuaternion(this.camera.quaternion)
  }

  end() {
    for (let i = this.used; i < this.planes.length; i++) this.planes[i].visible = false
    for (const batch of [this.sparks, this.orbs]) {
      batch.instanceMatrix.needsUpdate = true
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true
    }
  }

  spark(x: number, y: number, z: number, w: number, h: number, angle: number, color: number, intensity: number, batch = this.sparks) {
    if (batch.count >= batch.instanceMatrix.count) return
    const p = this.point
    p.position.set(floorX(x), y, floorZ(z))
    p.quaternion.copy(this.camera.quaternion)
    p.rotateZ(angle)
    p.scale.set(w, h, 1)
    p.updateMatrix()
    batch.setMatrixAt(batch.count, p.matrix)
    batch.setColorAt(batch.count++, this.tint.setHex(color).multiplyScalar(intensity))
  }

  orb(x: number, y: number, z: number, color: number, active: boolean) {
    this.spark(x, y, z, 0.78, 0.78, 0, color, active ? 0.96 : 0.53, this.orbs)
    this.spark(x, y, z, 0.32, 0.32, 0, 0xd8ffff, active ? 1.64 : 0.85, this.orbs)
  }

  plane(map: Texture, x: number, y: number, z: number, w: number, h: number, order: number,
        color = 0xffffff, opacity = 1, luminous = true) {
    let p = this.planes[this.used++]
    if (!p) {
      p = new Mesh(geometry, material(map, luminous))
      this.scene.add(p)
      this.planes.push(p)
    }
    p.visible = true
    p.matrixAutoUpdate = true
    p.position.set(floorX(x), y, floorZ(z))
    p.quaternion.copy(this.camera.quaternion)
    p.scale.set(w, h, 1)
    p.renderOrder = order
    p.material.map = map
    p.material.blending = luminous ? AdditiveBlending : NormalBlending
    p.material.color.setHex(color)
    p.material.opacity = opacity
    return p
  }

  ground(map: Texture, x: number, z: number, size: number, color: number, opacity: number, angle = 0) {
    const p = this.plane(map, x, 0.02, z, size * scaleX, size * scaleZ, 3, color, opacity)
    p.quaternion.copy(flat.quaternion)
    // Rotate in local coordinates before mapping the circle onto the painted ellipse.
    p.matrixAutoUpdate = false
    p.updateMatrix()
    p.matrix.multiply(turn.makeRotationZ(angle))
    return p
  }

  actor(name: Kind | 'hero', x: number, y: number, z: number, h: number, direction: number,
        opacity = 1, shadow = true) {
    const map = this.art[name]
    const w = h * map.image.width / map.image.height
    if (shadow) {
      const s = this.plane(this.fx.shadow, x, 0.02, z, w * 0.88, w * 0.37, 1, 0, 0.54, false)
      s.quaternion.copy(flat.quaternion)
    }
    const p = this.plane(map, x, y, z, w * direction, h, orderAt(z), 0xffffff, opacity, false)
    // Offset along camera up so the foot stays pinned to the projected contact point.
    p.position.addScaledVector(this.up, h * 0.5)
    return p
  }

  glow(x: number, y: number, z: number, size: number, color: number, intensity: number, order = 65) {
    return this.plane(this.fx.glow, x, y, z, size, size, order, color, intensity)
  }

  span(dx: number, dz: number) {
    return Math.hypot(dx * scaleX, dz * scaleZ * this.up.z)
  }

  // Direction in the camera plane, measured counterclockwise from the right.
  angle(dx: number, dy: number, dz: number) {
    return Math.atan2(this.up.x * dx + this.up.y * dy + this.up.z * dz * scaleZ, dx * scaleX)
  }

  trail(x: number, y: number, z: number, angle: number, length: number, width: number,
        color: number, alpha: number, order = 62) {
    const p = this.plane(this.fx.ribbon, x, y, z, length, width, order, color, alpha)
    p.rotateZ(angle)
    p.translateX(-length * 0.5)
    return p
  }
}
