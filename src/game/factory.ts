import { CanvasTexture } from 'three'
import { prepare } from './assets'

type Brush = CanvasRenderingContext2D
const tau = 2 * Math.PI
function paint(draw: (c: Brush) => void, size = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')!
  c.scale(size / 256, size / 256)
  c.translate(128, 128)
  c.fillStyle = c.strokeStyle = '#fff'
  draw(c)
  return prepare(new CanvasTexture(canvas))
}

function circle(c: Brush, r: number, thickness: number, alpha = 1) {
  c.globalAlpha = alpha
  c.lineWidth = thickness
  c.beginPath()
  c.arc(0, 0, r, 0, tau)
  c.stroke()
  c.globalAlpha = 1
}

function radial(c: Brush, stops: number[][]) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 128)
  for (const [p, alpha] of stops) g.addColorStop(p, 'rgba(255,255,255,' + alpha + ')')
  c.fillStyle = g
  c.fillRect(-128, -128, 256, 256)
}

function sigil(c: Brush, myriad = false) {
  c.shadowColor = 'white'
  c.shadowBlur = 8
  circle(c, 116, 1.2, 0.72)
  circle(c, 107, 2.1)
  circle(c, 83, 0.95)
  circle(c, 51, 0.9, 0.6)
  for (let i = 0; i < 28; i++) {
    c.rotate(tau / 28)
    c.fillRect(-1.2, -121, 2.4, i % 7 ? 10 : 18)
  }
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8)
    for (let j = 0; j < 3; j++) {
      const y = -76 + 8 * j
      if (i & (1 << j)) c.fillRect(-13, y, 26, 3)
      else {
        c.fillRect(-13, y, 10, 3)
        c.fillRect(3, y, 10, 3)
      }
    }
    c.beginPath()
    c.moveTo(0, -124)
    c.lineTo(4, -102)
    c.lineTo(0, -86)
    c.lineTo(-4, -102)
    c.fill()
    for (let j = -1; j < 2; j += 2) {
      c.beginPath()
      c.arc(j * 18, -92, 2.2, 0, tau)
      c.fill()
    }
    if (!myriad) continue
    c.font = 'bold 15px "KaiTi", "AR PL UKai CN", serif'
    c.textAlign = 'center'
    c.fillText('乾兑离震巽坎艮坤'[i], 0, -32)
    c.beginPath()
    c.moveTo(0, -107)
    c.lineTo(83, 0)
    c.lineTo(0, 107)
    c.stroke()
  }
}

function ribbon(c: Brush) {
  // The broad end meets the sword, while the finer strands fade behind it.
  const g = c.createLinearGradient(-128, 0, 128, 0)
  g.addColorStop(0, 'transparent')
  g.addColorStop(0.76, '#ffffff70')
  g.addColorStop(1, '#fff')
  c.fillStyle = g
  c.shadowColor = '#fff'
  for (const [width, offset, alpha] of [[68, 0, 0.22], [20, 0, 0.65], [5, 32, 0.5], [4, -23, 0.6]]) {
    c.shadowBlur = width
    c.globalAlpha = alpha
    c.beginPath()
    c.moveTo(-128, offset * 2)
    c.lineTo(128, offset - width)
    c.lineTo(128, offset + width)
    c.fill()
  }
}

function arc(c: Brush) {
  c.shadowColor = 'white'
  for (const [thickness, alpha, y] of [[68, 0.2, 0], [34, 0.55, 0], [12, 1, 0], [3, 0.78, -14], [4, 0.48, 40]]) {
    c.globalAlpha = alpha
    c.shadowBlur = thickness / 2
    c.beginPath()
    c.moveTo(-125, 95 + y)
    c.bezierCurveTo(-66, -145 + y, 66, -145 + y, 125, 95 + y)
    c.bezierCurveTo(61, -145 + y + thickness, -61, -145 + y + thickness, -125, 95 + y)
    c.fill()
  }
}

function lightning(c: Brush) {
  let x = 0
  c.beginPath()
  c.moveTo(0, 128)
  for (let i = 1; i <= 32; i++) {
    x = i === 32 ? 0 : x * 0.72 + (Math.random() - 0.5) * 38
    const y = 128 - i * 8
    c.lineTo(x, y)
    if (i % 6 === 3) {
      const sign = Math.random() > 0.5 ? 1 : -1
      c.lineTo(x + sign * 25, y + 7)
      c.lineTo(x + sign * 16, y + 12)
      c.lineTo(x + sign * 56, y + 24)
      c.moveTo(x, y)
    }
  }
  c.shadowBlur = 6
  c.shadowColor = 'white'
  c.lineWidth = 6
  c.globalAlpha = 0.21
  c.stroke()
  c.lineWidth = 1.85
  c.globalAlpha = 1
  c.stroke()
}

export function makeTextures() {
  return {
    glow: paint(c => radial(c, [[0, 1], [0.14, 0.72], [0.38, 0.32], [0.75, 0.06], [1, 0]])),
    shadow: paint(c => radial(c, [[0, 1], [0.35, 0.96], [0.7, 0.52], [1, 0]])),
    spark: paint(c => {
      radial(c, [[0, 1], [0.18, 1], [0.38, 0.23], [1, 0]])
      c.fillStyle = '#fff'
      c.beginPath()
      c.moveTo(0, -112)
      c.lineTo(24, 0)
      c.lineTo(0, 112)
      c.lineTo(-24, 0)
      c.fill()
    }, 64),
    star: paint(c => {
      radial(c, [[0, 1], [0.1, 0.95], [0.24, 0.45], [0.6, 0.05], [1, 0]])
      c.fillStyle = '#fff'
      c.beginPath()
      c.moveTo(0, -128)
      for (let i = 0; i < 4; i++) {
        c.quadraticCurveTo(5, -5, 128, 0)
        c.rotate(Math.PI / 2)
      }
      c.fill()
    }),
    ring: paint(c => radial(c, [[0, 0], [0.6, 0.04], [0.81, 0.28], [0.86, 0.95], [0.875, 0.8], [1, 0]])),
    barrier: paint(c => radial(c, [[0, 0], [0.48, 0.035], [0.74, 0.16], [0.87, 0.55], [0.89, 1], [0.9, 0.28], [1, 0]])),
    sigil: paint(c => sigil(c), 512),
    formation: paint(c => sigil(c, true), 512),
    flame: paint(c => {
      c.shadowBlur = 9
      c.shadowColor = 'white'
      circle(c, 105, 2.5)
      circle(c, 102, 1)
      for (let i = 0; i < 104; i++) {
        c.rotate(tau / 104)
        c.globalAlpha = Math.random() * 0.8
        c.beginPath()
        c.moveTo(0, -109)
        c.quadraticCurveTo(14, -110, 30, -103 + Math.random() * 22)
        c.lineTo(0, -102)
        c.fill()
      }
    }, 512),
    arc: paint(arc),
    ribbon: paint(ribbon),
    bolts: Array.from({ length: 6 }, () => paint(lightning, 512)),
  }
}

export type Textures = ReturnType<typeof makeTextures>
