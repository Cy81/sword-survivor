import './style.css'
import { Arena } from './core/arena'
import { hashSeed, localDate } from './core/rng'
import type { Input, Notify } from './core/types'
import { Actors } from './game/actors'
import { loadArt } from './game/assets'
import { AudioFX } from './game/audio'
import { Effects } from './game/effects'
import { Overlay } from './game/overlay'
import { View } from './game/renderer'
import { Sprites } from './game/sprites'
import { Stage } from './game/stage'
import { swords } from './game/swords'
import { el, UI } from './game/ui'

declare global {
  interface Window {
    __SWORD_DEBUG__: {
      arena: Arena
      snapshot: () => ReturnType<Arena['snapshot']>
      step: (seconds: number) => void
      grantXp: (n: number) => void
      revive: () => void
    }
  }
}

async function main() {
  const stage = el('stage')
  const progress = document.querySelector('progress')!
  const art = await loadArt(value => progress.value = value)
  document.body.style.setProperty('--backdrop', 'url("' + art.backdrop.image.src + '")')
  const view = new View(stage)
  const sprites = new Sprites(view.scene, view.camera, art)
  const background = new Stage(sprites)
  const overlay = new Overlay(el('overlay') as HTMLCanvasElement, view.camera)
  const actors = new Actors()
  const effects = new Effects()
  const audio = new AudioFX()
  const ui = new UI(audio, choose)
  const input: Input = { x: 0, z: 0, dash: false }
  const keys = new Set<string>()
  const stick = { id: -1, x: 0, y: 0, dx: 0, dz: 0 }
  const interval = 1 / 60
  let fastForward = false, hitstop = 0, remainder = 0, menuTime = 0
  let last = 0
  const cue: Notify = (type, x, z, toX, toZ, enemy, damage) => {
    if (!fastForward) audio.play(type)
    effects.cue(type, x, z, toX, toZ, enemy)
    if (enemy && damage) overlay.hit(enemy, damage)
    if (enemy && (type === 'kill' || type === 'bossKill')) actors.fall(enemy)
    if (type === 'boss' || type === 'bossKill' || type === 'hurt') {
      view.shake = 0.25
      if (!fastForward) ui.flash(type)
    }
    if (type === 'bossKill' && !fastForward) hitstop = 0.22
    if (type === 'boss') ui.banner('蚀月妖王 · 降临', game.elapsed, true)
    if (type === 'wave') ui.banner('妖潮来袭', game.elapsed)
    if (type === 'dead' || type === 'upgrade') release()
  }
  const game = new Arena(cue)
  function release() {
    keys.clear()
    input.dash = false
    stick.id = -1
    stick.dx = stick.dz = 0
    el('stick').hidden = true
  }

  function render() {
    const menu = game.state === 'menu', t = menu ? menuTime : game.elapsed
    view.position(t, menu)
    sprites.begin()
    background.draw(t, Boolean(game.boss) && !menu)
    actors.draw(sprites, game, t, menu)
    swords(sprites, game, t, menu)
    if (!menu) effects.draw(sprites, game)
    sprites.end()
    view.render()
    overlay.draw(game)
    ui.update(game)
  }

  function reset() {
    release()
    effects.reset()
    actors.reset()
    overlay.reset()
    hitstop = remainder = view.shake = last = 0
    audio.play('click')
  }
  function start(daily: boolean) {
    audio.unlock()
    reset()
    game.start(daily ? hashSeed(localDate()) : Math.floor(Math.random() * 2 ** 32), daily)
    render()
  }
  function choose(index: number) {
    game.choose(index)
    last = 0
    ui.update(game)
  }
  function pause() {
    if (game.state !== 'playing' && game.state !== 'paused') return
    release()
    last = 0
    audio.play('click')
    game.state = game.state === 'playing' ? 'paused' : 'playing'
    ui.update(game)
  }
  el('start').onclick = () => start(false)
  el('daily').onclick = () => start(true)
  el('pause').onclick = el('resume').onclick = pause
  el('restart').onclick = () => start(game.daily)
  el('home').onclick = el('again').onclick = () => {
    reset()
    game.state = 'menu'
    render()
  }
  el('dash').onpointerdown = (event) => {
    event.preventDefault()
    input.dash = true
  }
  el('dash').onclick = event => {
    if (event.detail === 0) input.dash = true
  }

  window.addEventListener('keydown', event => {
    if (event.code === 'Escape' || event.code === 'KeyP') {
      if (!event.repeat) pause()
      return
    }
    if (game.state === 'upgrade' && !event.repeat && ['1', '2', '3'].includes(event.key))
      choose(Number(event.key) - 1)
    if (game.state !== 'playing') return
    keys.add(event.code)
    if (event.code === 'Space' || event.key === 'Shift') {
      event.preventDefault()
      if (!event.repeat) input.dash = true
    }
  })
  window.addEventListener('keyup', event => keys.delete(event.code))
  window.addEventListener('blur', release)
  const surface = view.renderer.domElement
  surface.addEventListener('pointerdown', event => {
    if (game.state !== 'playing' || stick.id !== -1) return
    surface.setPointerCapture(event.pointerId)
    stick.id = event.pointerId
    stick.x = event.clientX
    stick.y = event.clientY
    const base = el('stick')
    const rect = surface.getBoundingClientRect()
    base.style.left = (stick.x - rect.left) * 1280 / rect.width + 'px'
    base.style.top = (stick.y - rect.top) * 720 / rect.height + 'px'
    base.querySelector('i')!.style.transform = ''
    base.hidden = false
  })
  surface.addEventListener('pointermove', event => {
    if (event.pointerId !== stick.id) return
    const dx = event.clientX - stick.x, dy = event.clientY - stick.y
    const r = Math.max(41 * stage.clientWidth / 1280, Math.hypot(dx, dy))
    stick.dx = dx / r
    stick.dz = dy / r
    el('stick').querySelector('i')!.style.transform =
      'translate(' + stick.dx * 41 + 'px,' + stick.dz * 41 + 'px)'
  })
  surface.addEventListener('lostpointercapture', event => {
    if (event.pointerId !== stick.id) return
    stick.id = -1
    stick.dx = stick.dz = 0
    el('stick').hidden = true
  })
  const held = (key: string, arrow: string) => Number(keys.has(key) || keys.has(arrow))

  function tick() {
    input.x = stick.dx + held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
    input.z = stick.dz + held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp')
    view.shake = Math.max(0, view.shake - interval)
    effects.tick(interval)
    overlay.tick(interval)
    game.update(interval, input)
    actors.tick(game, interval)
    input.dash = false
  }

  window.__SWORD_DEBUG__ = {
    arena: game,
    snapshot: () => game.snapshot(),
    step(seconds) {
      if (game.state !== 'playing' || !(seconds > 0) || !Number.isFinite(seconds)) return
      fastForward = true
      try {
        for (let i = 0; i < Math.floor(seconds * 60) && game.state === 'playing'; i++) tick()
      } finally {
        fastForward = false
        last = remainder = hitstop = 0
        render()
      }
    },
    grantXp(n) {
      game.grantXp(n)
      ui.update(game)
    },
    revive() {
      game.hp = game.maxHp
      if (game.state === 'dead') {
        game.invulnerable = 1
        game.state = 'playing'
      }
      ui.update(game)
    },
  }

  function frame(now: number) {
    requestAnimationFrame(frame)
    if (game.state !== 'menu' && game.state !== 'playing') {
      last = 0
      return
    }
    const ms = last ? now - last : 0
    last = now
    view.sample(ms)
    const dt = Math.min(0.1, ms / 1000)
    if (game.state === 'menu') menuTime += dt
    else {
      remainder += dt - Math.min(hitstop, dt) * 0.85
      hitstop = Math.max(0, hitstop - dt)
      while (remainder >= interval && game.state === 'playing') {
        remainder -= interval
        tick()
      }
    }
    render()
  }
  new ResizeObserver(() => {
    stage.style.setProperty('--scale', String(stage.getBoundingClientRect().width / 1280))
    view.resize()
    overlay.resize(stage.clientWidth, stage.clientHeight)
    render()
    el('loading').hidden = true
  }).observe(stage)
  requestAnimationFrame(frame)
}

main().catch(error => {
  el('loading').textContent = '剑阵加载失败，请确认浏览器支持 WebGL 2 后重试'
  console.error(error)
})
