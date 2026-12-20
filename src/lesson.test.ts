import { describe, it, expect } from 'vitest'
import { whites, blacks, bindings } from './Keyboard'
import { assess, cue, digit, fresh, hands, sequence, songs, strike } from './lesson'

describe('lesson arrangements', () => {
  for (const song of songs)
    it(song.title, () => {
      for (const voice of [song.melody, song.bass]) {
        let beat = 0
        for (const n of voice) {
          expect(n.beat).toBe(beat)
          expect([1, 2, 4]).toContain(n.length)
          expect(digit(n.midi)).toBeGreaterThanOrEqual(1)
          expect(digit(n.midi)).toBeLessThanOrEqual(5)
          beat += n.length
        }
        expect(beat).toBe(song.bars * 4)
      }
      for (const h of hands) {
        const steps = sequence(song, h)
        let a = fresh()
        for (const s of steps)
          for (const note of [...s.notes].reverse()) {
            a = strike(steps, a, note.midi, s.beat * 750)
          }
        expect(a.index).toBe(steps.length)
        expect(assess(steps, a, 80)).toEqual({ accuracy: 100, rhythm: 100, trouble: undefined })
      }
    })
})
it('waits on mistakes and picks the most troublesome bar', () => {
  const steps = sequence(songs[0], 'left')
  let a = fresh()
  for (const [i, n] of [58, 48, 54, 52, 55, 48, 55].entries()) a = strike(steps, a, n, 1000 * i)
  expect(a.index).toBe(4)
  expect(assess(steps, a, 60)).toMatchObject({ trouble: 1, accuracy: 57, rhythm: 0 })
})
it('waits for both parts, ignoring repeated chord tones', () => {
  const steps = sequence(songs[0], 'both')
  const first = strike(steps, fresh(), 48, 0)
  expect(first.index).toBe(0)
  expect(strike(steps, first, 48, 20)).toBe(first)
  expect(strike(steps, first, 64, 250).index).toBe(1)
})
it('keeps absolute beats on single-measure reviews', () => {
  const steps = sequence(songs[0], 'right', 3)
  expect(steps.map((s) => s.beat)).toEqual([12, 13, 14])
  expect(cue([62], strike(steps, fresh(), 60, 1))).toContain('D4')
  expect(cue([55], fresh())).toContain('G3')
})
it('lays out three chromatic octaves with the black keys between adjacent whites', () => {
  expect([...whites, ...blacks].sort((a, b) => a - b)).toEqual(
    Array.from({ length: 36 }, (_, i) => 48 + i),
  )
  for (const key of blacks) {
    expect(whites).toContain(key - 1)
    expect(whites).toContain(key + 1)
  }
  expect(bindings.d).toBe(64)
  expect(bindings.z).toBe(48)
})
