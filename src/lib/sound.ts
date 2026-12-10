// The app's voice. A web notification cannot carry a sound of its own (Android
// plays the system one, iPhone plays nothing), so every sound here is played by
// the page itself, with two or three short sines. Each one lands with something
// visible: a block ends, a card is done, a chest opens.
//
// Audio can be refused by the browser, or the tab can be hidden. Both are fine:
// a sound is a bonus, never the message.

export type SoundKind = 'block' | 'card' | 'chest' | 'level'

/** Set once from the settings, so call sites never pass a flag around. */
let enabled = true

export function setSoundsEnabled(on: boolean) {
  enabled = on
}

/** Frequency, start offset and length of the notes that make each sound. */
const NOTES: Record<SoundKind, Array<{ hz: number; at: number; len: number; gain?: number }>> = {
  // The focus block is over: the same two notes the timer has always played.
  block: [
    { hz: 660, at: 0, len: 0.9 },
    { hz: 880, at: 0.22, len: 0.9 },
  ],
  // A card is done: a little lower, a little quicker.
  card: [
    { hz: 520, at: 0, len: 0.35, gain: 0.1 },
    { hz: 780, at: 0.1, len: 0.5, gain: 0.1 },
  ],
  // The chest: three notes climbing out of the box.
  chest: [
    { hz: 440, at: 0, len: 0.3, gain: 0.1 },
    { hz: 660, at: 0.12, len: 0.3, gain: 0.11 },
    { hz: 880, at: 0.24, len: 0.7, gain: 0.12 },
  ],
  // A new level: the highest pair, so it is heard across the room.
  level: [
    { hz: 880, at: 0, len: 0.5, gain: 0.1 },
    { hz: 1170, at: 0.16, len: 0.8, gain: 0.11 },
  ],
}

export function playSound(kind: SoundKind) {
  if (!enabled || typeof window === 'undefined') return
  const notes = NOTES[kind]
  try {
    const ctx = new AudioContext()
    for (const note of notes) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = note.hz
      osc.type = 'sine'
      const start = ctx.currentTime + note.at
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(note.gain ?? 0.12, start + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + note.len)
      osc.connect(gain).connect(ctx.destination)
      osc.start(start)
      osc.stop(start + note.len + 0.05)
    }
    const last = notes.reduce((end, note) => Math.max(end, note.at + note.len), 0)
    window.setTimeout(() => void ctx.close(), (last + 1) * 1000)
  } catch {
    // No audio, or it was refused: the screen change is enough.
  }
}
