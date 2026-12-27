import type { Cue } from '../core/types'

export function saved(key: string) {
  try {
    return localStorage.getItem('sword.' + key)
  } catch {
    return null
  }
}
export function save(key: string, value: number) {
  try {
    localStorage.setItem('sword.' + key, String(value))
  } catch {
    /* Storage may be disabled. */
  }
}

export class AudioFX {
  muted = saved('mute') === '1'
  private ctx?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
  private nextHit = 0
  unlock() {
    try {
      if (!this.ctx) {
        const Context =
          window.AudioContext ??
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Context) return
        const c = new Context()
        this.master = c.createGain()
        this.master.gain.value = this.muted ? 0 : 0.42
        this.master.connect(c.destination)
        this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
        const buffer = this.noise.getChannelData(0)
        for (let i = 0; i < buffer.length; i++) buffer[i] = Math.random() * 2 - 1
        this.ctx = c
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    } catch {
      /* Continue silently on unsupported devices. */
    }
  }
  toggle() {
    this.muted = !this.muted
    save('mute', +this.muted)
    this.unlock()
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.42
    this.play('click')
  }
  play(type: Cue) {
    const c = this.ctx
    if (!c || this.muted || c.state !== 'running' || !this.master) return
    const now = c.currentTime
    const sound = (
      start: number,
      end: number,
      duration: number,
      volume: number,
      wave: OscillatorType | 'noise' = 'sine',
      delay = 0,
    ) => {
      const t = now + delay
      const gain = c.createGain()
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(volume, t + 0.008)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      gain.connect(this.master!)
      if (wave === 'noise') {
        const n = c.createBufferSource(),
          filter = c.createBiquadFilter()
        n.buffer = this.noise!
        filter.type = 'lowpass'
        filter.frequency.setValueAtTime(start, t)
        filter.frequency.exponentialRampToValueAtTime(end, t + duration)
        n.connect(filter).connect(gain)
        n.start(t)
        n.stop(t + duration)
      } else {
        const osc = c.createOscillator()
        osc.type = wave
        osc.frequency.setValueAtTime(start, t)
        osc.frequency.exponentialRampToValueAtTime(end, t + duration)
        osc.connect(gain)
        osc.start(t)
        osc.stop(t + duration)
      }
    }
    switch (type) {
      case 'crit':
      case 'hit':
        if (now < this.nextHit) return
        this.nextHit = now + 0.047
        sound(280, 57, 0.14, 0.36, 'triangle')
        sound(7200, 460, 0.19, 0.24, 'noise')
        sound(type === 'crit' ? 2400 : 1450, 700, type === 'crit' ? 0.51 : 0.23, 0.11)
        break
      case 'hurt':
        sound(210, 38, 0.37, 0.5, 'triangle')
        sound(1300, 100, 0.33, 0.45, 'noise')
        break
      case 'upgrade':
      case 'choose':
      case 'heal':
      case 'shield':
        sound(720, 940, 0.55, 0.19)
        sound(1450, 1480, 0.79, 0.09, 'sine', 0.067)
        if (type === 'upgrade') sound(344, 1320, 0.95, 0.15, 'triangle')
        break
      case 'wave':
      case 'boss':
        sound(95, 65, 1.7, 0.36, 'sawtooth')
        sound(142, 97, 1.6, 0.24, 'triangle')
        if (type === 'boss') sound(610, 50, 0.98, 0.9, 'noise')
        break
      case 'thunder':
      case 'bossKill':
        sound(12000, 90, 1, 0.94, 'noise')
        sound(120, 25, 0.88, 0.67)
        sound(700, 72, 0.71, 0.65, 'noise', 0.22)
        break
      case 'myriad':
      case 'qi':
      case 'dash':
      case 'stars':
        sound(1100, 123, 0.38, 0.15, 'triangle')
        sound(6600, 100, 0.48, 0.34, 'noise')
        if (type === 'myriad') for (let i = 0; i < 7; i++) sound(2700, 480, 0.22, 0.108, 'sine', 0.055 * i)
        break
      case 'dead':
        sound(258, 32, 2, 0.48, 'triangle')
        sound(140, 33, 1.64, 0.5)
        break
      case 'click':
        sound(915, 660, 0.16, 0.12)
        break
    }
  }
}
