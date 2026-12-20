export type Hand = 'right' | 'left' | 'both'
export const hands: Hand[] = ['right', 'left', 'both']
export const handName = { right: 'Right hand', left: 'Left hand', both: 'Both hands' }
export const finger = ['thumb', 'index finger', 'middle finger', 'ring finger', 'little finger']
export const scale = [0, 2, 4, 5, 7, 9, 11]
export const noteName = (n: number) =>
  ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][n % 12]
export const pitch = (n: number) => noteName(n) + (Math.floor(n / 12) - 1)
export const position = (n: number) => scale.indexOf(n % 12)
export const digit = (n: number) => (n < 60 ? 5 - position(n) : position(n) + 1)
export type Note = { midi: number; beat: number; length: number }
export type Step = { beat: number; notes: Note[] }
export type Song = {
  title: string
  by: string
  goal: string
  melody: Note[]
  bass: Note[]
  bars: number
}
function parse(pattern: string, root: number) {
  const notes: Note[] = []
  Array.from(pattern.replaceAll(' ', '')).forEach((c, beat) => {
    if (c === '-') notes.at(-1)!.length++
    else notes.push({ beat, midi: root + scale['CDEFGAB'.indexOf(c)], length: 1 })
  })
  return notes
}
function song(title: string, by: string, goal: string, melody: string, bass: string): Song {
  return {
    title,
    by,
    goal,
    melody: parse(melody, 60),
    bass: parse(bass, 48),
    bars: bass.split(' ').length,
  }
}
export const songs = [
  song(
    'Ode to Joy',
    'Ludwig van Beethoven',
    'Find middle C and follow the melody up and down by step.',
    'EEFG GFED CCDE EDD-',
    'C--- G--- C--- G---',
  ),
  song(
    'Mary Had a Little Lamb',
    'Traditional',
    'Repeat a note evenly, then hold it for two beats.',
    'EDCD EEE- DDD- EGG- EDCD EEEE DDED C---',
    'C--- C--- G--- C--- C--- C--- G--- C---',
  ),
  song(
    'Frère Jacques',
    'Traditional French round',
    'Read two bass notes per bar as your right hand changes rhythm.',
    'CDEC CDEC EFG- EFG-',
    'C-G- C-G- C-G- C-G-',
  ),
  song(
    'Jingle Bells',
    'James Lord Pierpont',
    'Listen for the bass changing underneath a repeated phrase.',
    'EEE- EEE- EGCD E--- FFFF FEEE EDDE D-G-',
    'C--- C--- C-G- C--- F--- C--- G-C- G---',
  ),
]
export function sequence(song: Song, hand: Hand, bar?: number): Step[] {
  const byBeat = new Map<number, Note[]>()
  for (const note of [...(hand === 'left' ? [] : song.melody), ...(hand === 'right' ? [] : song.bass)]) {
    if (bar !== undefined && Math.floor(note.beat / 4) !== bar) continue
    const current = byBeat.get(note.beat) ?? []
    current.push(note)
    byBeat.set(note.beat, current)
  }
  return [...byBeat].sort(([a], [b]) => a - b).map(([beat, notes]) => ({ beat, notes }))
}
export type Attempt = {
  index: number
  matched: number[]
  missed: number[]
  lastWrong?: number
  hits: number
  times: number[]
}
export const fresh = (): Attempt => ({ index: 0, matched: [], missed: [], hits: 0, times: [] })
// Wait for all required pitches. A learner can build a two-hand chord slowly.
export function strike(steps: Step[], state: Attempt, key: number, now: number): Attempt {
  const step = steps[state.index]
  if (!step || state.matched.includes(key)) return state
  if (!step.notes.some((n) => n.midi === key))
    return { ...state, lastWrong: key, missed: [...state.missed, Math.floor(step.beat / 4)] }
  const matched = [...state.matched, key]
  const advance = matched.length === step.notes.length
  return {
    ...state,
    hits: state.hits + 1,
    lastWrong: undefined,
    matched: advance ? [] : matched,
    index: state.index + Number(advance),
    times: state.matched.length === 0 ? [...state.times, now] : state.times,
  }
}
export function assess(steps: Step[], state: Attempt, bpm: number) {
  const { hits, missed, times } = state
  const counts = new Map<number, number>()
  for (const bar of missed) counts.set(bar, 1 + (counts.get(bar) ?? 0))
  const trouble = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0]
  let intervals = 0
  const onTime = times.slice(1).filter((time, i) => {
    if (times[i] < 0 || time < times[i]) return false
    intervals++
    const beats = steps[i + 1].beat - steps[i].beat
    return Math.abs(((time - times[i]) * bpm) / 60000 - beats) <= 0.25
  })
  return {
    accuracy: Math.round((100 * hits) / Math.max(1, hits + missed.length)),
    trouble,
    rhythm: intervals ? Math.round((100 * onTime.length) / intervals) : undefined,
  }
}
export function cue(needed: number[], a: Attempt) {
  if (!needed.length) return 'Nicely played! Take a moment to relax your hands.'
  const n = needed[0]
  if (a.lastWrong !== undefined) {
    const wrong = a.lastWrong
    const distance = Math.abs(n - wrong)
    return (
      'You played ' +
      pitch(wrong) +
      '. Try ' +
      pitch(n) +
      ', ' +
      (distance === 1 ? 'one key ' : '') +
      'to the ' +
      (n < wrong ? 'left.' : 'right.')
    )
  }
  if (needed.length === 2)
    return (
      'Play ' +
      pitch(needed[1]) +
      ' with your left hand and ' +
      pitch(n) +
      ' with your right hand together.'
    )
  if (!a.index && !a.matched.length) {
    if (n === 64) return 'Place your right thumb on middle C. Play E with your middle finger.'
    if (n === 48) return 'Find the C below middle C. Play it with your left little finger.'
    if (n < 60) return 'Start on ' + pitch(n) + ' with your left ' + finger[digit(n) - 1] + '.'
    return 'Start on ' + pitch(n) + ' with your right ' + (finger[digit(n) - 1] ?? 'hand') + '.'
  }
  const name = n === 60 ? 'middle C' : pitch(n)
  const f = finger[digit(n) - 1]
  return (
    (a.matched.length ? 'Now add ' : 'Play ') +
    name +
    ' with your ' +
    (n < 60 ? 'left ' : 'right ') +
    (f ?? 'hand') +
    '.'
  )
}
