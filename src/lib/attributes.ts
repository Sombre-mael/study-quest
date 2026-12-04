import type { Attributes } from './world'

// The five attributes, with the wording used everywhere they are shown.
export const ATTRIBUTES: Array<{ key: keyof Attributes; name: string; note: string }> = [
  { key: 'savoir', name: 'Savoir', note: 'notions réellement tenues' },
  { key: 'memoire', name: 'Mémoire', note: 'ce qui résiste à l’oubli' },
  { key: 'concentration', name: 'Concentration', note: 'minutes des 14 derniers jours' },
  { key: 'discipline', name: 'Discipline', note: 'jours travaillés, jamais perdus' },
  { key: 'audace', name: 'Audace', note: 'attaques du brouillard' },
]
