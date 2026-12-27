import { wordmark } from './title'
import { icon } from './icons'
import { AudioFX, save, saved } from './audio'
import type { Arena } from '../core/arena'
import { description, ranks, skills } from '../core/upgrades'
import type { State } from '../core/types'
import { expForLevel } from '../core/progression'

export const el = (id: string) => document.getElementById(id)!
const pad = (n: number) => String(Math.floor(n)).padStart(2, '0')
const clock = (seconds: number) => pad((seconds + 1e-8) / 60) + ':' + pad((seconds + 1e-8) % 60)
function label(element: Element, value: string) {
  if (element.textContent !== value) element.textContent = value
}
function meter(id: string, progress: number) {
  const bar = el(id).querySelector('i')!
  bar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, progress)) + ')'
}

export class UI {
  private state?: State
  private best = Number(saved('best')) || 0
  private bannerUntil = 0
  private lastCombo = 0
  private lastLevel = 0
  private lastDash = ''
  constructor(
    private audio: AudioFX,
    private choose: (i: number) => void,
  ) {
    document.querySelector('h1')!.innerHTML = wordmark
    document
      .querySelectorAll<HTMLElement>('[data-icon]')
      .forEach((e) => (e.innerHTML = icon(e.dataset.icon!)))
    el('mute').onclick = () => {
      audio.toggle()
      this.soundIcon()
    }
    this.soundIcon()
  }
  private soundIcon() {
    el('mute').innerHTML = icon(this.audio.muted ? 'silent' : 'sound')
    el('mute').setAttribute('aria-label', this.audio.muted ? '开启声音' : '静音')
  }
  flash(kind: 'boss' | 'hurt' | 'bossKill') {
    const flash = el('flash')
    flash.className = kind
    flash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: kind === 'boss' ? 550 : 330, easing: 'ease-out' })
  }
  banner(title: string, elapsed: number, boss = false) {
    const banner = el('banner')
    banner.textContent = title
    banner.hidden = false
    banner.classList.toggle('arrival', boss)
    if (boss) banner.animate([{ scale: '1.6' }, { scale: '1' }], { duration: 360, easing: 'ease-out' })
    this.bannerUntil = elapsed + (boss ? 1.6 : 1.17)
  }
  private change(game: Arena) {
    const s = (this.state = game.state)
    for (const id of ['menu', 'upgrade', 'dead', 'paused']) el(id).hidden = s !== id
    el('hud').hidden = s !== 'playing'
    el('pause').hidden = s !== 'playing'
    el('mute').parentElement!.classList.toggle('ingame', s !== 'menu')
    el('stick').hidden = true
    if (s === 'menu') el('record').textContent = this.best.toLocaleString()
    if (s === 'upgrade') {
      label(el('next-level'), '灵气贯体  ·  修为 Lv.' + game.level)
      el('cards').innerHTML = game.cards
        .map((card, i) => {
          const lv = game.levels[card.id]
          return `<button data-testid="upgrade-card-${i}" class="card rank${card.rank}" style="--i:${i}">
          <span class="crest" aria-hidden="true"></span>
          <span class="glyph">${card.glyph}</span>
          <strong>${card.name}</strong>
          <small>${ranks[card.rank]}</small>
          <span class="desc">${description(card, lv).replace(/，(?=.{4,}$)/, "<br>")}</span>
          <span class="dots" aria-label="等级 ${lv + 1}">${'<i class="filled"></i>'.repeat(lv)}<i class="next"></i>${'<i></i>'.repeat(card.max - lv - 1)}</span>
          <kbd>${i + 1}</kbd></button>`
        })
        .join('')
      Array.from(el('cards').children).forEach((c, i) => c.addEventListener('click', () => this.choose(i)))
    }
    if (s === 'dead') {
      const previous = this.best
      this.best = Math.max(this.best, game.score)
      save('best', this.best)
      el('result').innerHTML = [
        ['存活时间', clock(game.elapsed)],
        ['斩妖', game.kills],
        ['修为', 'Lv.' + game.level],
        ['最高连斩', '× ' + game.bestCombo],
        ['历史最高', previous.toLocaleString()],
        [game.score > previous ? '新纪录' : '本局得分', game.score.toLocaleString()],
      ]
        .map(([name, value]) => `<dt>${name}</dt><dd>${value}</dd>`)
        .join('')
    }
    if (s === 'playing') {
      this.lastLevel = 0
      if (game.elapsed < 0.1) this.bannerUntil = 0
    }
  }
  update(g: Arena) {
    if (g.state !== this.state) this.change(g)
    if (g.state !== 'playing') return
    label(el('timer'), clock(g.elapsed))
    label(el('count'), (g.daily ? '每日 · ' : '') + '斩妖 ' + g.kills + '  ·  修为 Lv.' + g.level)
    if (this.lastCombo !== g.combo || !this.lastLevel) {
      const counter = el('combo').querySelector('b')!
      label(counter, '×' + g.combo)
      if (g.combo > this.lastCombo)
        counter.animate([{ transform: 'scale(1.34)' }, { transform: 'scale(1)' }], { duration: 190 })
      el('combo').classList.toggle('gold', g.combo >= 50)
      this.lastCombo = g.combo
    }
    const boss = g.boss
    el('boss').hidden = !boss
    if (boss) meter('boss', boss.hp / boss.maxHp)
    const remaining = this.bannerUntil - g.elapsed
    el('banner').hidden = remaining <= 0
    if (remaining > 0) el('banner').style.opacity = String(Math.min(1, remaining * 3))
    if (this.lastLevel !== g.level) {
      this.lastLevel = g.level
      const best = skills.reduce((a, b) => g.levels[b.id] > g.levels[a.id] ||
        (g.levels[b.id] === g.levels[a.id] && g.levels[b.id] && b.rank > a.rank) ? b : a)
      label(el('leading'), best.name)
      el('skills').innerHTML = skills
        .filter((k) => k.id === 'sword' || g.levels[k.id])
        .map(
          (k) =>
            `<span class="rank${k.rank}" title="${k.name}">${k.glyph}<small>${g.levels[k.id] + Number(k.id === 'sword')}</small></span>`,
        )
        .join('')
    }
    meter('vital', g.hp / g.maxHp)
    label(
      el('vital').querySelector('small')!,
      Math.ceil(g.hp) + ' / ' + g.maxHp + (g.shield ? '  ◇' + g.shield : ''),
    )
    meter('xp', g.xp / expForLevel(g.level))
    el('xp').classList.toggle('full', g.xp >= expForLevel(g.level) * 0.9)
    const dash = g.dashCooldown <= 0 ? 'ready' : g.dashCooldown.toFixed(1)
    if (this.lastDash !== dash) {
      this.lastDash = dash
      el('dash').innerHTML = dash === 'ready' ? icon('dash') : dash
      el('dash').classList.toggle('cooling', dash !== 'ready')
    }
  }
}
