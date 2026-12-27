import type { SeededRng } from './rng'

export const skills = [
  { id: 'sword', name: '飞剑', glyph: '剑', rank: 0, max: 8, desc: '飞剑数量 +1，飞剑伤害提高 15%' },
  {
    id: 'myriad',
    name: '万剑归宗',
    glyph: '万',
    rank: 2,
    max: 5,
    desc: '每 4.5 秒降下 10 把飞剑，每把造成 60 伤害',
  },
  {
    id: 'thunder',
    name: '天雷诀',
    glyph: '雷',
    rank: 1,
    max: 5,
    desc: '每 3.5 秒引雷连击 3 个目标，每击造成 55 伤害',
  },
  {
    id: 'fire',
    name: '业火符',
    glyph: '炎',
    rank: 1,
    max: 5,
    desc: '燃起业火，每 0.45 秒对周围妖魔造成 22 伤害',
  },
  {
    id: 'qi',
    name: '太虚剑意',
    glyph: '虚',
    rank: 2,
    max: 5,
    desc: '每 5 秒向前斩出穿透剑气，造成 80 伤害',
  },
  {
    id: 'ice',
    name: '玄冰诀',
    glyph: '冰',
    rank: 1,
    max: 5,
    desc: '飞剑命中减速 20%，有 12% 概率冻结 1 秒',
  },
  {
    id: 'shield',
    name: '护体金光',
    glyph: '御',
    rank: 1,
    max: 3,
    desc: '每 12 秒凝聚 1 层金光，抵挡一次伤害',
  },
  { id: 'step', name: '缩地成寸', glyph: '影', rank: 0, max: 3, desc: '移速提高 10%，冲刺冷却缩短 0.7 秒' },
  {
    id: 'spirit',
    name: '聚灵阵',
    glyph: '灵',
    rank: 0,
    max: 5,
    desc: '灵气吸取范围提高 60%，经验提高 15%',
  },
  { id: 'heal', name: '回春诀', glyph: '春', rank: 0, max: 5, desc: '每秒额外回复 0.6 点生命' },
  { id: 'crit', name: '剑心通明', glyph: '心', rank: 0, max: 5, desc: '暴击率提高 8%，暴击伤害提高 20%' },
  {
    id: 'stars',
    name: '紫微剑阵',
    glyph: '星',
    rank: 1,
    max: 5,
    desc: '每 5 秒射出 4 把追踪星剑，各造成 45 伤害',
  },
  {
    id: 'luck',
    name: '天命加身',
    glyph: '命',
    rank: 2,
    max: 3,
    desc: '所有伤害提高 10%，提升灵品和仙品出现概率',
  },
] as const
export type Skill = (typeof skills)[number]
export type Id = Skill['id']
export type Levels = Record<Id, number>
export const ranks = ['凡品', '灵品', '仙品']
export const initialLevels = (): Levels => Object.fromEntries(skills.map((s) => [s.id, 0])) as Levels

export function description(skill: Skill, current: number): string {
  if (!current) return skill.desc
  switch (skill.id) {
    case 'myriad':
      return '剑雨数量 +3，施法间隔缩短 0.4 秒'
    case 'thunder':
      return '天雷额外连击 1 个目标'
    case 'fire':
      return '每次业火灼烧伤害 +6'
    case 'qi':
      return '穿透剑气伤害 +25'
    case 'ice':
      return '飞剑冻结概率提高 4%'
    case 'shield':
      return '每次凝聚金光的层数 +1'
    case 'stars':
      return '追踪星剑数量 +1，每把伤害 +12'
    case 'spirit':
      if (current === 4) return '全场吸取灵气，经验额外提高 15%'
  }
  return skill.desc
}

// Roll rarity first so a larger category doesn't get extra weight.
export function drawCards(levels: Levels, rng: SeededRng): Skill[] {
  const groups = ranks.map((_, i) => skills.filter((s) => s.rank === i && levels[s.id] < s.max))
  const weights = [60, 30 + 8 * levels.luck, 10 + 6 * levels.luck]
  const cards: Skill[] = []
  while (cards.length < 3) {
    const total = groups.reduce((n, g, i) => n + (g.length ? weights[i] : 0), 0)
    if (!total) break
    let roll = rng.next() * total
    for (const [i, group] of groups.entries()) {
      if (group.length && (roll -= weights[i]) < 0) {
        cards.push(group.splice(rng.int(group.length), 1)[0])
        break
      }
    }
  }
  return cards
}
