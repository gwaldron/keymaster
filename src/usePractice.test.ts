// @vitest-environment jsdom
import { renderHook, act, cleanup } from '@testing-library/react'
import { vi, it, expect, beforeEach, afterEach } from 'vitest'
import { usePractice } from './usePractice'
import * as audio from './sound'

vi.mock('./sound', () => ({
  play: vi.fn(() => vi.fn()),
  speak: vi.fn(async () => {}),
  unlock: vi.fn(),
  tick: vi.fn(),
  desktop: true,
  devices: vi.fn(async () => [[['in', 'Roland']], []]),
  connect: vi.fn(async () => {}),
}))
beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.clearAllMocks()
})

function press(k: string) {
  for (const name of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(name, { key: k }))
}
it('coaches a mistake, saves the attempt, and advances to left hand practice', () => {
  const { result, unmount } = renderHook(usePractice)
  act(() => press('s'))
  expect(audio.speak).toHaveBeenCalledWith(expect.stringContaining('D4'))
  expect(result.current.active).toBe(0)
  act(() => press('d'))
  expect(result.current.active).toBe(1)
  unmount()
  const saved = renderHook(usePractice).result
  expect(saved.current.active).toBe(1)
  for (const c of 'dfggfdsaasddss')
    act(() => {
      vi.advanceTimersByTime(1000)
      press(c)
    })
  expect(saved.current.panel).toBe('Results')
  expect(saved.current.log[0]).toMatchObject({ accuracy: 94, trouble: 0, rhythm: 100 })
  expect(saved.current.pressed).toHaveLength(0)
  act(() => saved.current.next())
  expect(saved.current.hand).toBe('left')
  expect(saved.current.targets).toEqual([48])
})
it('demonstrates the chosen measure without counting any of it as practice', () => {
  const { result } = renderHook(usePractice)
  act(() => result.current.begin(0, 'both', 0))
  act(() => result.current.listen())
  act(() => {
    vi.advanceTimersByTime(10)
    press('d')
  })
  expect(result.current.pressed).toEqual([64, 48])
  act(() => {
    vi.advanceTimersByTime(4000)
  })
  expect(result.current.playing).toBe(false)
  expect(result.current.pressed).toEqual([])
  expect(result.current.attempt.hits).toBe(0)
  expect(audio.play).toHaveBeenCalledTimes(5)
})
it('receives MIDI notes without echoing them and uses the latest hand selection', async () => {
  const { result } = renderHook(usePractice)
  await act(async () => result.current.scan())
  await act(async () => result.current.connect())
  const receive = vi.mocked(audio.connect).mock.calls[0][2]
  act(() => result.current.begin(0, 'both'))
  act(() => {
    receive({ kind: 'down', note: 48, velocity: 85 })
    receive({ kind: 'down', note: 64, velocity: 72 })
    receive({ kind: 'pedal', pressed: true })
  })
  expect(result.current.active).toBe(1)
  expect(result.current.velocity).toBe(72)
  expect(result.current.pedal).toBe(true)
  expect(audio.play).not.toHaveBeenCalled()
})
