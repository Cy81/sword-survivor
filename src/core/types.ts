export type State = 'menu' | 'playing' | 'paused' | 'upgrade' | 'dead'
export type Kind = 'wolf' | 'shadow' | 'stone' | 'archer' | 'wraith' | 'boss'
export interface Point {
  x: number
  z: number
}
export interface Input extends Point {
  dash: boolean
}
export interface Enemy extends Point {
  active: boolean
  serial: number
  kind: Kind
  hp: number
  radius: number
  speed: number
  kx: number
  kz: number
  flash: number
  critical: boolean
  frost: number
  freeze: number
  cooldown: number
  mark: number
  dashHit: number
  qiHit: number
  maxHp: number
  damage: number
}
export interface Sword extends Point {
  y: number
  dx: number
  dy: number
  dz: number
  phase: 'orbit' | 'strike' | 'return' | 'off'
  target?: Enemy
  serial: number
}
export interface Shot extends Point {
  active: boolean
  vx: number
  vz: number
  damage: number
  life: number
  serial: number
  target?: Enemy
}
export interface Orb extends Point {
  active: boolean
  age: number
  xp: number
  following: boolean
}
export interface Rain extends Point {
  life: number
  duration: number
}
export type Cue =
  | 'hit'
  | 'crit'
  | 'hurt'
  | 'kill'
  | 'wave'
  | 'thunder'
  | 'arc'
  | 'myriad'
  | 'impact'
  | 'stars'
  | 'qi'
  | 'ice'
  | 'shield'
  | 'dash'
  | 'burn'
  | 'boss'
  | 'bossKill'
  | 'upgrade'
  | 'choose'
  | 'dead'
  | 'click'
  | 'heal'
  | 'collect'
  | 'starHit'
  | 'break'
export type Notify = (type: Cue, x: number, z: number, toX?: number, toZ?: number,
  enemy?: Enemy, damage?: number) => void
