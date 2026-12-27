export const MAX_ENEMIES = 52
export const WAVE_PERIOD = 27
export const BOSS_PERIOD = 120
export const expForLevel = (level: number) => 10 + (5 * level * (level + 1)) / 2
export const waveSize = (wave: number) => Math.min(36, 8 + wave * 2)
export const scoreFor = (t: number, kills: number, bosses: number) =>
  Math.floor(t * 10) + kills * 100 + bosses * 5000

export function difficulty(t: number) {
  return {
    health: 1 + t / 155,
    speed: 1 + Math.min(0.85, t / 450),
    damage: 1 + t / 320,
    interval: Math.max(0.19, 0.85 - t / 190),
    target: Math.min(MAX_ENEMIES, 12 + Math.floor(t * 0.12)),
  }
}
