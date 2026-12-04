import { longDayLabel } from './dates'
import { domainOf, goalNotionId, stepProgress, type Goal, type Quest } from './quest'
import { inkFor } from './subjects'

// A pixel-art card for an achieved quest, drawn on a canvas on this device.
// Nothing is uploaded and nothing is automatic: the player has to ask for it.

const W = 1080
const H = 1350
const INK = '#10201f'
const CREAM = '#fdf8ec'
const SOFT = '#566463'
const LINE = '#ded7c3'
const COIN = '#ffd166'

export type GoalCardStats = {
  steps: { done: number; total: number }
  cards: number
  plays: number
  days: number
  minutes: number
}

export function goalCardStats(goal: Goal, quest: Quest): GoalCardStats {
  const notionId = goalNotionId(goal.id)
  const plays = quest.plays.filter((play) => play.notionId === notionId)
  const cards = quest.cards.filter((card) => card.notionId === notionId)
  const days = new Set<string>()
  for (const play of plays) days.add(play.date)
  for (const step of goal.steps) if (step.doneAt) days.add(step.doneAt)
  return {
    steps: (() => {
      const p = stepProgress(goal)
      return { done: p.done, total: p.total }
    })(),
    cards: cards.length,
    plays: plays.length,
    days: days.size,
    minutes: plays.reduce((total, play) => total + play.minutes, 0),
  }
}

/** A 9×9 star, so the card keeps the game's pixel grid. */
const STAR = [
  '000010000',
  '000111000',
  '000111000',
  '011111110',
  '111111111',
  '011111110',
  '001111100',
  '011010110',
  '010000010',
]

function pixelStar(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number) {
  ctx.fillStyle = COIN
  STAR.forEach((row, rowIndex) => {
    for (let col = 0; col < row.length; col += 1) {
      if (row[col] === '1') ctx.fillRect(x + col * unit, y + rowIndex * unit, unit, unit)
    }
  })
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width <= maxWidth || !line) {
      line = next
      continue
    }
    lines.push(line)
    line = word
    if (lines.length === maxLines) break
  }
  if (line && lines.length < maxLines) lines.push(line)
  return lines
}

function frame(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, color: string, size: number) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, width, size)
  ctx.fillRect(x, y + height - size, width, size)
  ctx.fillRect(x, y, size, height)
  ctx.fillRect(x + width - size, y, size, height)
}

async function fontsReady() {
  try {
    await document.fonts.load('700 54px "Pixelify Sans"')
    await document.fonts.load('56px "Press Start 2P"')
    await document.fonts.ready
  } catch {
    // Fallback faces still draw a readable card.
  }
}

/** Draws the card and returns it. The caller decides what to do with it. */
export async function renderGoalCard(goal: Goal, quest: Quest): Promise<HTMLCanvasElement> {
  await fontsReady()
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas indisponible')

  const domain = domainOf(goal.domainId)
  const stats = goalCardStats(goal, quest)
  const closed = goal.closedAt ?? null

  // The screen behind the card, with a faint pixel grid.
  ctx.fillStyle = '#04332f'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = 'rgb(255 255 255 / 0.05)'
  for (let x = 0; x < W; x += 24) ctx.fillRect(x, 0, 2, H)
  for (let y = 0; y < H; y += 24) ctx.fillRect(0, y, W, 2)

  // Hard offset shadow, then the cream card and its ink frame.
  ctx.fillStyle = '#021a18'
  ctx.fillRect(70, 70, W - 116, H - 116)
  ctx.fillStyle = CREAM
  ctx.fillRect(48, 48, W - 96, H - 96)
  frame(ctx, 48, 48, W - 96, H - 96, INK, 8)

  // The domain band, in its own colour.
  ctx.fillStyle = domain.color
  ctx.fillRect(84, 84, W - 168, 120)
  frame(ctx, 84, 84, W - 168, 120, INK, 4)
  ctx.fillStyle = inkFor(domain.color)
  ctx.font = '22px "Press Start 2P", monospace'
  ctx.textBaseline = 'middle'
  ctx.fillText(domain.name.toUpperCase(), 116, 146)

  // The emblem sits on the band's right edge.
  pixelStar(ctx, W - 240, 108, 8)

  ctx.fillStyle = INK
  ctx.font = '22px "Press Start 2P", monospace'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('OBJECTIF ATTEINT', 92, 288)

  // The quest's name, in the pixel body face, never smaller than 46.
  ctx.font = '700 54px "Pixelify Sans", sans-serif'
  const titleLines = wrap(ctx, goal.title, W - 200, 3)
  let y = 356
  for (const line of titleLines) {
    ctx.fillText(line, 92, y)
    y += 68
  }

  if (goal.identity) {
    ctx.font = 'italic 400 36px "Pixelify Sans", sans-serif'
    ctx.fillStyle = SOFT
    const identityLines = wrap(ctx, `« ${goal.identity} »`, W - 210, 2)
    y += 6
    for (const line of identityLines) {
      ctx.fillText(line, 96, y)
      y += 46
    }
  }

  y += 26
  ctx.fillStyle = LINE
  ctx.fillRect(92, y, W - 184, 4)
  y += 62

  // Four stat blocks, the numbers first so the card reads at a glance.
  const box = { w: (W - 184 - 24) / 2, h: 150 }
  const boxes = [
    { value: stats.steps.total > 0 ? `${stats.steps.done}/${stats.steps.total}` : '—', label: 'PALIERS' },
    { value: String(stats.cards), label: stats.cards === 1 ? 'CARTE' : 'CARTES' },
    { value: String(stats.plays), label: stats.plays === 1 ? 'ÉPREUVE' : 'ÉPREUVES' },
    { value: String(stats.days), label: stats.days === 1 ? 'JOUR D’ACTES' : 'JOURS D’ACTES' },
  ]
  boxes.forEach((item, index) => {
    const x = 92 + (index % 2) * (box.w + 24)
    const top = y + Math.floor(index / 2) * (box.h + 20)
    ctx.fillStyle = '#fff8e6'
    ctx.fillRect(x, top, box.w, box.h)
    frame(ctx, x, top, box.w, box.h, 'rgb(16 32 31 / 0.25)', 4)
    ctx.fillStyle = INK
    ctx.font = '700 52px "Pixelify Sans", sans-serif'
    ctx.fillText(item.value, x + 22, top + 70)
    ctx.fillStyle = SOFT
    ctx.font = '16px "Press Start 2P", monospace'
    ctx.fillText(item.label, x + 22, top + 112)
  })
  y = Math.min(y + box.h * 2 + 20 + 66, 1034)

  ctx.fillStyle = SOFT
  ctx.font = 'italic 30px "Pixelify Sans", sans-serif'
  const line = closed ? `Atteinte le ${longDayLabel(closed)}` : 'Atteinte'
  ctx.fillText(line, 92, y)
  if (stats.minutes > 0) {
    ctx.fillText(`${stats.minutes} minutes d’épreuves`, 92, y + 44)
  }

  // The signature: one star, the name, and the promise that nothing left.
  const footerY = H - 178
  ctx.fillStyle = LINE
  ctx.fillRect(92, footerY - 54, W - 184, 4)
  pixelStar(ctx, 92, footerY - 12, 5)
  ctx.fillStyle = INK
  ctx.font = '20px "Press Start 2P", monospace'
  ctx.fillText('STUDY QUEST', 176, footerY + 22)
  ctx.fillStyle = SOFT
  ctx.font = '26px "Pixelify Sans", sans-serif'
  ctx.fillText('Une quête, une vie qui change.', 92, footerY + 74)

  return canvas
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Image impossible à créer'))), 'image/png')
  })
}

function fileName(goal: Goal) {
  const slug = goal.title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return `quete-${slug || 'atteinte'}.png`
}

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled'

/**
 * The explicit gesture: draw the card, then hand it to the share sheet when the
 * device has one, or save the PNG locally otherwise.
 */
export async function shareGoalCard(goal: Goal, quest: Quest): Promise<ShareOutcome> {
  const canvas = await renderGoalCard(goal, quest)
  const blob = await toBlob(canvas)
  const name = fileName(goal)
  const file = new File([blob], name, { type: 'image/png' })

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: goal.title })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      // A refused share sheet falls through to the local download.
    }
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'downloaded'
}
