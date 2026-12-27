import { ACESFilmicToneMapping, PerspectiveCamera, Scene, SRGBColorSpace, Vector2, WebGLRenderer } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

export class View {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(42, 16 / 9, 0.1, 400)
  readonly renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  private composer: EffectComposer
  private samples = 0
  private duration = 0
  private direct = false
  shake = 0

  constructor(private stage: HTMLElement) {
    const r = this.renderer
    r.toneMapping = ACESFilmicToneMapping
    r.toneMappingExposure = 1
    r.outputColorSpace = SRGBColorSpace
    r.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.stage.prepend(r.domElement)
    this.scene.add(this.camera)
    this.position(0, false)
    this.composer = new EffectComposer(r)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.composer.addPass(new UnrealBloomPass(new Vector2(stage.clientWidth, stage.clientHeight), 0.35, 0.32, 1.32))
    this.composer.addPass(new OutputPass())
    this.resize()
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.stage
    const dpr = this.direct ? 1 : Math.min(devicePixelRatio, 2)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)
    if (!this.direct) {
      this.composer.setPixelRatio(dpr)
      this.composer.setSize(w, h)
    }
  }

  sample(ms: number) {
    if (this.direct || ms <= 0) return
    this.duration += ms
    if (++this.samples < 60) return
    if (this.duration / this.samples > 22) {
      this.direct = true
      // Avoid retaining full-resolution HDR targets on constrained devices.
      for (const pass of this.composer.passes) pass.dispose()
      this.composer.dispose()
      this.resize()
    }
    this.duration = this.samples = 0
  }

  position(t: number, menu: boolean) {
    const c = this.camera
    const sway = menu ? 0.021 * Math.sin(t * 0.38) : 0
    c.position.set(Math.sin(sway) * 34.3, 45.6, Math.cos(sway) * 34.3)
    c.lookAt(0, 11.25, 0)
    c.position.x += this.shake * (Math.random() - 0.5) * 1.2
    c.position.y += this.shake * (Math.random() - 0.5) * 1.2
    c.updateMatrixWorld()
  }

  render() {
    if (this.direct) this.renderer.render(this.scene, this.camera)
    else this.composer.render()
  }
}
