import { Channel, invoke, isTauri } from '@tauri-apps/api/core'
export const desktop = isTauri()
export type Ports = [string, string][]
export type MidiEvent =
  | { kind: 'down'; note: number; velocity: number }
  | { kind: 'up'; note: number }
  | { kind: 'pedal'; pressed: boolean }
  | { kind: 'reset' }
export const devices = () => invoke<[Ports, Ports]>('devices')
let output = false
export async function connect(input: string, out: string, receive: (e: MidiEvent) => void) {
  const events = new Channel<MidiEvent>()
  events.onmessage = receive
  output = false
  await invoke('connect', { input: input || null, output: out || null, events })
  output = !!out
}
let context: AudioContext
export function unlock() {
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  return context
}
function sound(midi: number) {
  const audio = unlock()
  const start = audio.currentTime,
    frequency = 440 * Math.pow(2, (midi - 69) / 12)
  const envelope = audio.createGain()
  envelope.connect(audio.destination)
  // Two strings per key, with the upper partials fading faster than the fundamental.
  const tones: OscillatorNode[] = []
  for (const ratio of [1, 1.0016]) {
    ;[0.097, 0.049, 0.026, 0.012, 0.007, 0.004, 0.0015].forEach((amplitude, i) => {
      const o = audio.createOscillator(),
        g = audio.createGain()
      o.frequency.value = frequency * ratio * (i + 1) * Math.sqrt(1 + 0.00016 * i * i)
      g.gain.setValueAtTime(0, start)
      g.gain.linearRampToValueAtTime(amplitude, start + 0.005)
      g.gain.setTargetAtTime(amplitude * 0.55, start + 0.005, 0.06)
      g.gain.setTargetAtTime(0, start + 0.14, 1.8 / (1 + i * 0.9))
      o.connect(g).connect(envelope)
      o.start(start)
      o.stop(start + 10)
      tones.push(o)
    })
  }
  return () => {
    const end = Math.max(audio.currentTime, start + 0.09)
    envelope.gain.setTargetAtTime(0, end, 0.05)
    tones.forEach((t) => t.stop(end + 0.3))
  }
}
export function play(midi: number, onError: () => void) {
  if (!output) return sound(midi)
  const send = (down: boolean) =>
    invoke('play', { note: midi, down }).catch(() => {
      output = false
      onError()
    })
  void send(true)
  return () => {
    void send(false)
  }
}
export function tick(accent: boolean) {
  const audio = unlock(),
    o = audio.createOscillator(),
    g = audio.createGain()
  o.frequency.value = accent ? 1450 : 960
  g.gain.setValueAtTime(0.085, audio.currentTime)
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.07)
  o.connect(g).connect(audio.destination)
  o.start()
  o.stop(audio.currentTime + 0.08)
}
export async function speak(text = '') {
  const words = text.replace(
    /\b([A-G])(♯?)(\d)\b/g,
    (_, n, sharp, num) => n + (sharp ? ' sharp ' : ' ') + num,
  )
  if (desktop) return invoke<void>('speak', { text: words })
  if (!window.speechSynthesis) {
    if (text) throw Error('Speech unavailable')
    return
  }
  window.speechSynthesis.cancel()
  if (text) {
    const local = window.speechSynthesis
      .getVoices()
      .find((v) => v.localService && v.lang.startsWith('en'))
    if (!local) throw Error('No local English speech voice found.')
    const speech = new SpeechSynthesisUtterance(words)
    speech.voice = local
    window.speechSynthesis.speak(speech)
  }
}
