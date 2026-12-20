import { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react'
import {
  type Hand,
  type Attempt,
  type Step,
  assess,
  cue,
  fresh,
  hands,
  sequence,
  songs,
  strike,
} from './lesson'
import { bindings } from './Keyboard'
import * as audio from './sound'

export type Panel = 'Songbook' | 'Progress' | 'Settings' | 'Connect piano' | 'Reading guide' | 'Results'
type RecordOfPlay = ReturnType<typeof assess> & {
  when: number
  song: number
  hand: Hand
  bar?: number
  bpm: number
}
type Prefs = {
  bpm: number
  names: boolean
  fingers: boolean
  hints: boolean
  shortcuts: boolean
  voice: boolean
}
function local<T>(name: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('km1.' + name) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
function save(name: string, data: unknown) {
  try {
    localStorage.setItem('km1.' + name, JSON.stringify(data))
  } catch {
    return false
  }
  return true
}

export function usePractice() {
  const [error, warn] = useState('')
  const [prefs, change] = useState<Prefs>(() =>
    local('settings', {
      bpm: 60,
      names: true,
      fingers: false,
      hints: true,
      shortcuts: false,
      voice: true,
    }),
  )
  const [log, setLog] = useState<RecordOfPlay[]>(() => local('log', []))
  const [{ song, hand, bar, attempt }, update] = useState<{
    song: number
    hand: Hand
    bar?: number
    attempt: Attempt
  }>(() => local('session', { song: 0, hand: 'right', attempt: fresh() }))
  const [panel, setPanel] = useState<Panel | null>(null)
  const [metro, setMetro] = useState(false)
  const [demo, setDemo] = useState<number>()
  const [pressed, setPressed] = useState<number[]>([])
  const [piano, setPiano] = useState('')
  const [pedal, setPedal] = useState(false)
  const [velocity, setVelocity] = useState<number>()
  const [ports, setPorts] = useState<[audio.Ports, audio.Ports]>([[], []])
  const [input, setInput] = useState(''),
    [output, setOutput] = useState('')
  const [connecting, setConnecting] = useState(false)
  const steps = useMemo(() => sequence(songs[song], hand, bar), [song, hand, bar])
  const playing = demo !== undefined
  const active = demo ?? attempt.index
  const step = steps[active] ?? steps[0]
  const targets = step.notes.map((n) => n.midi).filter((n) => playing || !attempt.matched.includes(n))
  const reading = !prefs.hints && !prefs.names && !prefs.fingers
  const message = playing
    ? 'Listen to the phrase and follow the highlighted notes.'
    : reading && attempt.lastWrong === undefined
      ? 'Read the highlighted beat. Play the notes you see on the staff.'
      : cue(targets, attempt)
  const current = useRef(attempt)
  const notes = useRef(new Map<number, () => void>())
  const timers = useRef<number[]>([])
  const blocked = useRef(false)
  const demonstrating = useRef(false)
  function speak(text = '') {
    void audio.speak(text).catch(() => {
      if (text) warn('No local speech voice available. You can still follow the written cues.')
    })
  }
  function silence() {
    notes.current.forEach((release) => release())
    notes.current.clear()
    setPressed([])
  }
  function stop() {
    timers.current.forEach(clearTimeout)
    timers.current = []
    silence()
    setDemo(undefined)
    blocked.current = false
    demonstrating.current = false
    speak()
  }
  function open(next: Panel | null) {
    stop()
    setMetro(false)
    warn('')
    setPanel(next)
  }
  function begin(s = song, h = hand, b?: number) {
    open(null)
    current.current = fresh()
    update({ song: s, hand: h, bar: b, attempt: current.current })
  }
  function attack(n: number, midi = false) {
    if (notes.current.has(n)) return
    const release = midi
      ? () => {}
      : audio.play(n, () => warn('MIDI output lost. Using computer audio.'))
    notes.current.set(n, release)
    setPressed([...notes.current.keys()])
  }
  function up(n: number) {
    notes.current.get(n)?.()
    notes.current.delete(n)
    setPressed([...notes.current.keys()])
  }
  function userRelease(n: number) {
    if (!demonstrating.current) up(n)
  }
  function down(n: number, midi = false) {
    if (panel || blocked.current || notes.current.has(n)) return
    attack(n, midi)
    const prev = current.current
    const next = strike(steps, prev, n, Date.now())
    current.current = next
    if (next.index === steps.length) {
      blocked.current = true
      timers.current.push(window.setTimeout(silence, 900))
      const result = assess(steps, next, prefs.bpm)
      setLog((old) =>
        [{ ...result, song, hand, bar, bpm: prefs.bpm, when: Date.now() }, ...old].slice(0, 1000),
      )
      setMetro(false)
      setPanel('Results')
      current.current = fresh()
      if (prefs.voice)
        speak(
          result.trouble === undefined
            ? 'Well played! You got every note right.'
            : 'Well done finishing the phrase. Let’s try measure ' + (result.trouble + 1) + ' again.',
        )
    } else if (prefs.voice && next.lastWrong !== undefined && prev.lastWrong === undefined) {
      speak(
        cue(
          steps[next.index].notes.map((note) => note.midi).filter((key) => !next.matched.includes(key)),
          next,
        ),
      )
    } else if (prev.lastWrong !== undefined && next.lastWrong === undefined) speak()
    update({ song, hand, bar, attempt: current.current })
  }
  function listen() {
    stop()
    if (playing) return
    setMetro(false)
    audio.unlock()
    const beat = 60000 / prefs.bpm
    blocked.current = true
    demonstrating.current = true
    setDemo(0)
    const schedule = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))
    steps.forEach((step: Step, i) => {
      const at = (step.beat - steps[0].beat) * beat
      schedule(() => {
        setDemo(i)
        step.notes.forEach((n) => attack(n.midi))
      }, at)
      step.notes.forEach((n) => schedule(() => up(n.midi), at + beat * n.length - 45))
    })
    schedule(stop, beat * (bar === undefined ? songs[song].bars * 4 : 4))
  }
  function setting(patch: Partial<Prefs>) {
    if (playing) stop()
    if (patch.voice === false) speak()
    if (patch.bpm !== undefined && current.current.times.length) {
      // Intervals before a tempo change were played to a different pulse.
      const times = current.current.times.map(() => -1)
      current.current = { ...current.current, times }
      update({ song, hand, bar, attempt: current.current })
    }
    change((old) => ({ ...old, ...patch }))
  }
  const latest = useRef({ down, userRelease, listen, receive })
  useLayoutEffect(() => {
    latest.current = { down, userRelease, listen, receive }
  })
  useEffect(() => {
    if (!save('session', { song, hand, bar, attempt })) warn('Unable to save on this device.')
  }, [song, hand, bar, attempt])
  useEffect(() => {
    if (!save('log', log)) warn('Unable to save practice history.')
  }, [log])
  useEffect(() => {
    if (!save('settings', prefs)) warn('Unable to save settings.')
  }, [prefs])
  useEffect(() => {
    if (!metro) return
    let count = 0
    const beat = () => audio.tick(count++ % 4 === 0)
    beat()
    const timer = setInterval(beat, 60000 / prefs.bpm)
    return () => clearInterval(timer)
  }, [metro, prefs.bpm])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const n = bindings[e.key.toLowerCase()]
      if (e.type === 'keyup' && n) {
        latest.current.userRelease(n)
        return
      }
      if (e.altKey || e.ctrlKey || e.metaKey || panel || e.type === 'keyup') return
      if (n) {
        if (!e.repeat) latest.current.down(n)
      } else if (e.key === ' ' && !e.repeat && e.type === 'keydown' && e.target === document.body) {
        e.preventDefault()
        latest.current.listen()
      }
    }
    function blur() {
      if (!blocked.current) silence()
    }
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', key)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', key)
      window.removeEventListener('blur', blur)
    }
  }, [panel])
  useEffect(() => {
    if (error) {
      const t = setTimeout(() => warn(''), 6500)
      return () => clearTimeout(t)
    }
  }, [error])

  function receive(event: audio.MidiEvent) {
    if (blocked.current) return
    switch (event.kind) {
      case 'up':
        up(event.note)
        break
      case 'down':
        setVelocity(event.velocity)
        down(event.note, true)
        break
      case 'pedal':
        setPedal(event.pressed)
        break
      case 'reset':
        silence()
        setPedal(false)
    }
  }
  async function scan() {
    if (!audio.desktop) return
    try {
      const list = await audio.devices()
      setPorts(list)
      const pick = list[0].find(([id]) => id === input) ?? list[0][0]
      setInput(pick?.[0] ?? '')
      setOutput(list[1].some(([id]) => id === output) ? output : '')
    } catch (e) {
      warn(String(e))
    }
  }
  async function connect(disconnect = false) {
    setConnecting(true)
    setPiano('')
    setPedal(false)
    setVelocity(undefined)
    try {
      await audio.connect(disconnect ? '' : input, disconnect ? '' : output, (e) =>
        latest.current.receive(e),
      )
      if (!disconnect) setPiano(ports[0].find(([id]) => id === input)?.[1] ?? 'MIDI piano')
      open(null)
    } catch (e) {
      warn('Could not connect. ' + String(e))
    } finally {
      setConnecting(false)
    }
  }
  function next() {
    if (bar !== undefined) begin()
    else if (hand === 'both') begin((song + 1) % songs.length, 'right')
    else begin(song, hands[hands.indexOf(hand) + 1])
  }
  return {
    song,
    hand,
    bar,
    attempt,
    steps,
    step,
    active,
    targets,
    message,
    pressed,
    playing,
    listen,
    down,
    up: userRelease,
    begin,
    next,
    prefs,
    setting,
    log,
    metro,
    setMetro,
    panel,
    open,
    speak,
    error,
    piano,
    velocity,
    pedal,
    ports,
    input,
    output,
    setInput,
    setOutput,
    scan,
    connect,
    connecting,
  }
}
export type Practice = ReturnType<typeof usePractice>
