import { pitch, noteName, scale } from './lesson'
export const whites = Array.from({ length: 21 }, (_, i) => 48 + Math.floor(i / 7) * 12 + scale[i % 7])
export const blacks = whites.filter((n) => !['B', 'E'].includes(noteName(n))).map((n) => n + 1)
export const bindings: Record<string, number> = Object.fromEntries(
  Array.from('zxcvbnmasdfghjk').map((key, i) => [key, whites[i]]),
)
const reverse = new Map(Object.entries(bindings).map(([letter, n]) => [n, letter]))
type Props = {
  down: (n: number) => void
  up: (n: number) => void
  targets: number[]
  pressed: number[]
  showKeys: boolean
  wrong?: number
}
export function Keyboard({ down, up, targets, pressed, showKeys, wrong }: Props) {
  function key(n: number, black: boolean) {
    const active = pressed.includes(n)
    const next = targets.includes(n)
    const state = active ? (wrong === n ? ' wrong' : ' held') : next ? ' target' : ''
    const shortcut = reverse.get(n)
    return (
      <button
        key={n}
        title={pitch(n) + (shortcut ? ' · ' + shortcut.toUpperCase() : '')}
        aria-label={pitch(n)}
        aria-pressed={active}
        className={(black ? 'black' : 'white') + state}
        style={black ? { left: ((whites.indexOf(n - 1) + 1) * 100) / 21 + '%' } : {}}
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId)
            down(n)
          }
        }}
        onLostPointerCapture={() => up(n)}
        onClick={(e) => {
          if (e.detail === 0) {
            down(n)
            up(n)
          }
        }}
      >
        {!black && (
          <>
            {showKeys && shortcut && <small>{shortcut.toUpperCase()}</small>}
            {n === 60 && <span className="middle-dot" />}
            <strong>{n % 12 === 0 ? pitch(n) : next || active ? noteName(n) : ''}</strong>
          </>
        )}
      </button>
    )
  }
  return (
    <div className="keyboard" role="group" aria-label="Playable piano keyboard">
      <div>
        {whites.map((n) => key(n, false))}
        {blacks.map((n) => key(n, true))}
      </div>
    </div>
  )
}
