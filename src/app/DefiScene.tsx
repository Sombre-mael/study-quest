import type { ReactElement } from 'react'

// The seven pictures of the challenge, drawn in code so they follow whichever
// example the player brings: one room, one numbered object, and what each day
// does to it. The page keeps the missions; the drawing lives here.

/** One person, blocky and facing the middle of the room. */
function Figure({ x, color }: { x: number; color: string }) {
  return (
    <>
      {/* hair, face, two eyes: a person, not a box */}
      <rect x={x + 2} y="7" width="5" height="1" fill="#2b2a26" />
      <rect x={x + 2} y="8" width="5" height="3" fill="#e9c9a3" />
      <rect x={x + 3} y="9" width="1" height="1" fill="#10201f" />
      <rect x={x + 5} y="9" width="1" height="1" fill="#10201f" />
      <rect x={x} y="11" width="1" height="4" fill={color} />
      <rect x={x + 7} y="11" width="1" height="4" fill={color} />
      <rect x={x + 1} y="11" width="6" height="5" fill={color} />
      <rect x={x + 1} y="15" width="6" height="1" fill="#10201f" />
      <rect x={x + 2} y="16" width="2" height="3" fill="#1d3b38" />
      <rect x={x + 5} y="16" width="2" height="3" fill="#1d3b38" />
    </>
  )
}

/**
 * The thing that cannot exist twice: a numbered ticket on a pedestal. The 1 is
 * drawn pixel by pixel, so it reads at any size the picture is rendered.
 */
function Thing({ x, y = 9, color = '#ffd166' }: { x: number; y?: number; color?: string }) {
  return (
    <>
      {/* the pedestal is lighter than the floor, or it disappears into it */}
      <rect x={x - 1} y="17" width="11" height="2" fill="#1b5a51" />
      <rect x={x} y="16" width="9" height="1" fill="#2a6f64" />
      {/* the ticket: outline, paper, then the number */}
      <rect x={x} y={y} width="9" height="7" fill="#10201f" />
      <rect x={x + 1} y={y + 1} width="7" height="5" fill={color} />
      <rect x={x + 4} y={y + 2} width="1" height="1" fill="#10201f" />
      <rect x={x + 3} y={y + 3} width="2" height="1" fill="#10201f" />
      <rect x={x + 4} y={y + 4} width="1" height="1" fill="#10201f" />
      <rect x={x + 4} y={y + 5} width="1" height="1" fill="#10201f" />
      <rect x={x + 3} y={y + 6} width="3" height="1" fill="#10201f" />
      {/* it catches the light */}
      <rect x={x - 2} y={y + 3} width="1" height="1" fill="#ffd166" />
      <rect x={x + 10} y={y + 3} width="1" height="1" fill="#ffd166" />
    </>
  )
}

/** A pendant lamp: the room is not just a backdrop, it has a ceiling. */
function Lamp({ x }: { x: number }) {
  return (
    <>
      <rect x={x} y="0" width="1" height="2" fill="#0d4038" />
      <rect x={x - 2} y="2" width="5" height="1" fill="#10201f" />
      <rect x={x - 2} y="3" width="5" height="1" fill="#d97706" />
      <rect x={x - 1} y="4" width="3" height="1" fill="#ffd166" />
      <rect x={x} y="5" width="1" height="1" fill="#ffe9a8" />
    </>
  )
}

/** What each day's picture argues, in three words, for the caption. */
const SCENE_LABELS: Record<number, string> = {
  1: 'La course',
  2: 'La règle',
  3: 'Le nom',
  4: 'La preuve',
  5: 'Le refus',
  6: 'L’autre porte',
  7: 'Sans indice',
}

/**
 * Seven pictures, one per day: the same room, and what the day does to it —
 * the race, the rule that stops it, the name, the proof, the clean refusal,
 * the second door, then the page you write yourself.
 */
const SCENES: Record<number, () => ReactElement> = {
  // Two people, one thing, and the two reads that raced for it.
  1: () => (
    <>
      <Thing x={30} />
      <Figure x={10} color="#5aa79c" />
      <Figure x={48} color="#c9772f" />
      {/* two hands reaching for the same thing: the race */}
      <rect x="20" y="13" width="5" height="1" fill="#ffd166" />
      <rect x="25" y="12" width="1" height="3" fill="#ffd166" />
      <rect x="41" y="13" width="5" height="1" fill="#ffd166" />
      <rect x="41" y="12" width="1" height="3" fill="#ffd166" />
    </>
  ),
  // A wall between the two, with the thing on its side: the rule both cross.
  2: () => (
    <>
      {/* a wall with a cap and a base, not a floating slab */}
      <rect x="28" y="4" width="6" height="15" fill="#10201f" />
      <rect x="29" y="5" width="4" height="13" fill="#14524a" />
      <rect x="28" y="17" width="6" height="2" fill="#1b5a51" />
      <Thing x={39} />
      <Figure x={9} color="#5aa79c" />
      <Figure x={50} color="#c9772f" />
    </>
  ),
  // The ticket's label, hung over the thing it names.
  3: () => (
    <>
      <rect x="27" y="0" width="11" height="6" fill="#10201f" />
      <rect x="28" y="1" width="9" height="4" fill="#fff8e6" />
      <rect x="29" y="2" width="7" height="1" fill="#10201f" />
      <rect x="29" y="4" width="4" height="1" fill="#10201f" />
      <rect x="32" y="6" width="1" height="3" fill="#10201f" />
      <Thing x={30} />
      <Figure x={10} color="#5aa79c" />
      <Figure x={48} color="#c9772f" />
    </>
  ),
  // Two copies on the data, the second one refused.
  4: () => (
    <>
      <Thing x={22} />
      {/* the same slot, hollowed and barred: the second write was refused */}
      <rect x="35" y="17" width="11" height="2" fill="#1b5a51" />
      <rect x="36" y="16" width="9" height="1" fill="#2a6f64" />
      <rect x="36" y="9" width="9" height="7" fill="#10201f" />
      <rect x="37" y="10" width="7" height="5" fill="#062b27" />
      <rect x="36" y="12" width="9" height="1" fill="#d9534f" />
      <Figure x={6} color="#5aa79c" />
    </>
  ),
  // One granted, the other handed a clean refusal instead of a 500.
  5: () => (
    <>
      <Thing x={18} />
      <Figure x={4} color="#5aa79c" />
      {/* a real tick, above the thing that was granted */}
      <rect x="19" y="6" width="1" height="1" fill="#2f9e5f" />
      <rect x="20" y="7" width="1" height="1" fill="#2f9e5f" />
      <rect x="21" y="8" width="1" height="1" fill="#2f9e5f" />
      <rect x="22" y="7" width="1" height="1" fill="#2f9e5f" />
      <rect x="23" y="6" width="1" height="1" fill="#2f9e5f" />
      <rect x="24" y="5" width="1" height="1" fill="#2f9e5f" />
      <rect x="25" y="4" width="1" height="1" fill="#2f9e5f" />
      <rect x="40" y="8" width="8" height="6" fill="#10201f" />
      <rect x="41" y="9" width="6" height="4" fill="#fdecec" />
      <rect x="42" y="10" width="4" height="1" fill="#b91c1c" />
      <Figure x={52} color="#c9772f" />
    </>
  ),
  // The thing comes back through a door of its own.
  6: () => (
    <>
      <rect x="50" y="7" width="9" height="12" fill="#10201f" />
      <rect x="51" y="8" width="7" height="11" fill="#12463f" />
      {/* the threshold is lit: the thing has come back through this door */}
      <rect x="51" y="17" width="7" height="2" fill="#ffd166" />
      <rect x="56" y="13" width="1" height="2" fill="#ffd166" />
      <Thing x={26} />
      <Figure x={8} color="#5aa79c" />
      <Figure x={38} color="#c9772f" />
    </>
  ),
  // The page you write yourself, above the same room.
  7: () => (
    <>
      <rect x="24" y="0" width="16" height="8" fill="#10201f" />
      <rect x="25" y="1" width="14" height="6" fill="#fff8e6" />
      <rect x="27" y="2" width="10" height="1" fill="#5aa79c" />
      <rect x="27" y="4" width="10" height="1" fill="#10201f" />
      <Thing x={30} />
      <Figure x={10} color="#5aa79c" />
      <Figure x={48} color="#c9772f" />
    </>
  ),
}

/**
 * The day's picture. Shared with the home screen, so the challenge shows there
 * the same scene it shows here, never a sentence about it.
 */
export function SceneCard({ where, thing, day }: { where: string; thing: string; day: number }) {
  const Scene = SCENES[day] ?? SCENES[1]
  const label = SCENE_LABELS[day] ?? SCENE_LABELS[1]
  return (
    <figure className="mt-2 border-2 border-[#10201f] bg-[#0a3833] p-1.5 shadow-[3px_3px_0_rgb(16_32_31/0.2)]">
      <svg
        viewBox="0 0 64 26"
        className="block h-auto w-full"
        shapeRendering="crispEdges"
        role="img"
        aria-label={`Jour ${day}, ${label.toLowerCase()} : deux personnes et ${thing}`}
      >
        <rect width="64" height="26" fill="#0a3833" />
        <rect y="7" width="64" height="1" fill="#0d4038" />
        <rect y="12" width="64" height="1" fill="#0d4038" />
        <rect y="19" width="64" height="7" fill="#062b27" />
        <rect y="19" width="64" height="1" fill="#10201f" />
        <rect y="23" width="64" height="1" fill="#08332e" />
        <Lamp x={8} />
        <Lamp x={56} />
        <Scene />
      </svg>
      <figcaption className="mt-1.5 px-0.5">
        {/* The place name wraps instead of being cut: a long scene the player
            wrote must stay readable, so the day badge drops to the next line
            when the two no longer fit side by side. */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <span className="min-w-0 font-display text-[9px] leading-[1.4] tracking-[0.08em] break-words text-white/70 uppercase">
            {where}
          </span>
          <span className="shrink-0 border-2 border-white/30 px-1 font-display text-[9px] text-[#ffd166] uppercase">
            {label} · J{day}
          </span>
        </div>
        <p className="mt-0.5 text-[11.5px] leading-[1.3] text-white/85">« {thing} »</p>
      </figcaption>
    </figure>
  )
}
