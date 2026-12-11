// The app's voice: a small 8-bit adventure kit. Square waves for the bright
// notes, a triangle for the low ones, and a breath of noise for the chest and
// the fanfare. Every sound is a short arpeggio, like a chest or a door in a
// pixel game — nothing loops, and nothing plays on load.
//
// Audio can be refused by the browser, or the tab can be hidden. Both are fine:
// a sound is a bonus, never the message.

export type SoundKind =
  | 'block'
  | 'card'
  | 'chest'
  | 'level'
  /** A choice or a card picked: the smallest tick. */
  | 'click'
  /** Moving from one scene to the next. */
  | 'step'
  /** A right answer: the three-note rise. */
  | 'right'
  /** A wrong answer: the short fall, never a scold. */
  | 'wrong'
  /** A quest, a first step, a finished week. */
  | 'quest'
  /** Opening the challenge on a case. */
  | 'start'

/** Set once from the settings, so call sites never pass a flag around. */
let enabled = true

export function setSoundsEnabled(on: boolean) {
  enabled = on
}

type Note = {
  hz: number
  /** Seconds after the start of the sound. */
  at: number
  len: number
  wave?: OscillatorType
  gain?: number
  /** Where the note slides to, for the falling and rising sounds. */
  to?: number
}

type Hit = { at: number; len: number; gain?: number }

const SQ: OscillatorType = 'square'
const TRI: OscillatorType = 'triangle'

const NOTES: Record<SoundKind, Note[]> = {
  // The focus block is over: two clear notes, like a door opening.
  block: [
    { hz: 784, at: 0, len: 0.14, wave: SQ, gain: 0.055 },
    { hz: 1046, at: 0.16, len: 0.5, wave: TRI, gain: 0.075 },
  ],
  // A card is done: the little coin, two steps up.
  card: [
    { hz: 988, at: 0, len: 0.06, wave: SQ, gain: 0.045 },
    { hz: 1318, at: 0.07, len: 0.16, wave: SQ, gain: 0.05 },
  ],
  // The chest: four notes climbing out of the box, then a sparkle of noise.
  chest: [
    { hz: 523, at: 0, len: 0.1, wave: SQ, gain: 0.05 },
    { hz: 659, at: 0.1, len: 0.1, wave: SQ, gain: 0.05 },
    { hz: 784, at: 0.2, len: 0.1, wave: SQ, gain: 0.05 },
    { hz: 1046, at: 0.3, len: 0.45, wave: TRI, gain: 0.08 },
  ],
  // A new level: the same climb, higher, with the fifth under it.
  level: [
    { hz: 523, at: 0, len: 0.09, wave: SQ, gain: 0.045 },
    { hz: 659, at: 0.09, len: 0.09, wave: SQ, gain: 0.045 },
    { hz: 784, at: 0.18, len: 0.09, wave: SQ, gain: 0.045 },
    { hz: 1046, at: 0.27, len: 0.5, wave: SQ, gain: 0.05 },
    { hz: 784, at: 0.27, len: 0.5, wave: TRI, gain: 0.05 },
    { hz: 1568, at: 0.4, len: 0.35, wave: SQ, gain: 0.03 },
  ],
  // Picking something: one pixel of sound.
  click: [{ hz: 880, at: 0, len: 0.045, wave: SQ, gain: 0.035 }],
  // The next scene: a small hop, down then up.
  step: [
    { hz: 523, at: 0, len: 0.05, wave: SQ, gain: 0.04 },
    { hz: 659, at: 0.06, len: 0.09, wave: SQ, gain: 0.04 },
  ],
  // Right: the three-note rise, then it settles.
  right: [
    { hz: 784, at: 0, len: 0.07, wave: SQ, gain: 0.045 },
    { hz: 988, at: 0.07, len: 0.07, wave: SQ, gain: 0.045 },
    { hz: 1318, at: 0.14, len: 0.26, wave: TRI, gain: 0.07 },
  ],
  // Wrong: two steps down, short, so it never feels like a punishment.
  wrong: [
    { hz: 330, at: 0, len: 0.11, wave: SQ, gain: 0.04, to: 247 },
    { hz: 247, at: 0.12, len: 0.2, wave: TRI, gain: 0.055, to: 196 },
  ],
  // A quest saved or a first step done: rising, wide, and it ends high.
  quest: [
    { hz: 659, at: 0, len: 0.09, wave: SQ, gain: 0.045 },
    { hz: 784, at: 0.09, len: 0.09, wave: SQ, gain: 0.045 },
    { hz: 1046, at: 0.18, len: 0.09, wave: SQ, gain: 0.045 },
    { hz: 1318, at: 0.27, len: 0.4, wave: TRI, gain: 0.08 },
  ],
  // Opening the week: one low note, then the climb that says "go".
  start: [
    { hz: 392, at: 0, len: 0.12, wave: TRI, gain: 0.07 },
    { hz: 523, at: 0.11, len: 0.08, wave: SQ, gain: 0.045 },
    { hz: 659, at: 0.19, len: 0.08, wave: SQ, gain: 0.045 },
    { hz: 784, at: 0.27, len: 0.3, wave: SQ, gain: 0.05 },
  ],
}

/** A soft hiss: treasure, sparkles, the air of the room. */
const NOISE: Partial<Record<SoundKind, Hit[]>> = {
  chest: [
    { at: 0.3, len: 0.3, gain: 0.03 },
    { at: 0.42, len: 0.2, gain: 0.02 },
  ],
  level: [
    { at: 0.27, len: 0.4, gain: 0.025 },
    { at: 0.5, len: 0.3, gain: 0.02 },
  ],
  quest: [{ at: 0.27, len: 0.25, gain: 0.025 }],
}

// One context for the whole page: opening one per sound leaks audio nodes and
// makes the browser warn. It is created on the first real gesture.
let ctx: AudioContext | null = null
let noise: AudioBuffer | null = null

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return null
  if (ctx && ctx.state !== 'closed') {
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  }
  try {
    ctx = new AudioContext()
    noise = null
  } catch {
    ctx = null
  }
  return ctx
}

function noiseBuffer(ac: AudioContext): AudioBuffer {
  if (noise) return noise
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.5), ac.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  noise = buffer
  return buffer
}

export function playSound(kind: SoundKind) {
  if (!enabled) return
  const ac = audio()
  if (!ac) return
  try {
    const start = ac.currentTime + 0.01

    for (const note of NOTES[kind]) {
      const osc = ac.createOscillator()
      const gain = ac.createGain()
      const at = start + note.at
      osc.type = note.wave ?? SQ
      osc.frequency.setValueAtTime(note.hz, at)
      // The slide gives the fall and the rise their game feel.
      if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, at + note.len)
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(note.gain ?? 0.05, at + 0.006)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + note.len)
      osc.connect(gain).connect(ac.destination)
      osc.start(at)
      osc.stop(at + note.len + 0.02)
    }

    for (const hit of NOISE[kind] ?? []) {
      const source = ac.createBufferSource()
      const gain = ac.createGain()
      const filter = ac.createBiquadFilter()
      const at = start + hit.at
      filter.type = 'highpass'
      filter.frequency.value = 1200
      source.buffer = noiseBuffer(ac)
      gain.gain.setValueAtTime(hit.gain ?? 0.025, at)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + hit.len)
      source.connect(filter).connect(gain).connect(ac.destination)
      source.start(at)
      source.stop(at + hit.len + 0.02)
    }
    // Nothing to close: the context stays for the next sound.
  } catch {
    // No audio, or it was refused: the screen change is enough.
  }
}
