import { type Hand, type Song, position, noteName, digit } from './lesson'

type Props = {
  song: Song
  hand: Hand
  beat: number
  names: boolean
  fingers: boolean
  bar?: number
  select: (bar: number) => void
}
const ink = '#233730',
  green = '#148065',
  gray = '#aeb8b2'
export function Score({ song, hand, beat, names, fingers, bar, select }: Props) {
  const first = Math.floor(beat / 16) * 4
  const x = (b: number) => 139 + (b - first * 4) * 61
  const bassTop = 140,
    trebleTop = 40
  const mid = x(beat)
  return (
    <svg
      className="score"
      viewBox="0 0 1110 222"
      role="group"
      aria-label="Grand staff. Select a measure to practice it on its own."
    >
      <text className="music" fontSize="142" x="2" y={bassTop + 40} fill={ink}>
        {'\ue000'}
      </text>
      {[trebleTop, bassTop].map((top, i) => (
        <g key={top} fill={ink}>
          {[0, 1, 2, 3, 4].map((s) => (
            <path key={s} stroke="#74817c" strokeWidth=".95" d={'M22 ' + (top + 10 * s) + 'H1095'} />
          ))}
          <g className="music" fontSize="40">
            <text x="33" y={top + (i ? 10 : 30)}>
              {i ? '\ue062' : '\ue050'}
            </text>
            {[10, 30].map((offset) => (
              <text key={offset} x="85" y={top + offset}>
                {'\ue084'}
              </text>
            ))}
          </g>
        </g>
      ))}
      <path d="M22 40V180M1091 40V180" stroke={ink} strokeWidth="1.35" />
      {first + 4 === song.bars && <path d="M1096 40V180" stroke={ink} strokeWidth="4" />}
      {[0, 1, 2, 3].map((i) => {
        const start = first + i,
          left = 116 + 244 * i
        return (
          <g
            key={i}
            className="measure"
            tabIndex={0}
            role="button"
            aria-label={'Practice measure ' + (start + 1)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') select(start)
            }}
            onClick={() => select(start)}
          >
            <title>{bar === start ? 'Back to full piece' : 'Practice measure ' + (start + 1)}</title>
            {i > 0 && <path stroke={ink} strokeWidth="1.15" d={'M' + left + ' 40V180'} />}
            <rect
              x={left}
              y="1"
              width="244"
              height="219"
              rx="6"
              fill={bar === start ? '#65b68f35' : 'transparent'}
            />
            <text fontSize="12" fontWeight="600" x={left + 5} y="16" fill="#8b9792">
              {start + 1}
            </text>
          </g>
        )
      })}
      <g pointerEvents="none">
        <rect x={mid - 17} width="34" y="25" height="173" rx="7" fill="#53bd97" opacity=".18" />
        <path d={'M' + (mid - 17) + ' 25v173'} stroke={green} strokeWidth="2" />
        <circle cx={mid - 17} cy="25" r="3.4" fill={green} />
        {[...song.melody, ...song.bass]
          .filter((n) => n.beat >= first * 4 && n.beat < first * 4 + 16)
          .map((n) => {
            const low = n.midi < 60
            const y = (low ? 165 : 90) - 5 * position(n.midi)
            const cx = x(n.beat),
              off = hand === (low ? 'right' : 'left')
            const color = off ? gray : n.beat <= beat ? green : ink
            const whole = n.length === 4
            const stemDown = low && n.midi >= 50
            return (
              <g
                key={n.beat + '-' + n.midi}
                fill={color}
                fontSize="13"
                textAnchor="middle"
                fontWeight={n.beat === beat ? '800' : '600'}
              >
                {n.midi === 60 && (
                  <path d={'M' + (cx - 10) + ' ' + y + 'h20'} stroke={color} strokeWidth="1.3" />
                )}
                <ellipse
                  cx={cx}
                  cy={y}
                  rx={whole ? 8 : 6.6}
                  ry="4.65"
                  transform={'rotate(' + (whole ? 0 : -21) + ' ' + cx + ' ' + y + ')'}
                />
                {n.length > 1 && (
                  <ellipse
                    cx={cx}
                    cy={y}
                    rx={whole ? 4.5 : 5.4}
                    ry={whole ? 3 : 2.15}
                    fill="white"
                    transform={'rotate(' + (whole ? 42 : -29) + ' ' + cx + ' ' + y + ')'}
                  />
                )}
                {!whole && (
                  <path
                    d={'M' + (cx + (stemDown ? -5.95 : 5.95)) + ' ' + y + 'v' + (stemDown ? 33 : -33)}
                    stroke={color}
                    strokeWidth="1.35"
                  />
                )}
                {names && !off && (
                  <text x={cx} y={low ? 212 : 112}>
                    {noteName(n.midi)}
                  </text>
                )}
                {fingers && !off && (
                  <text x={cx} y={low ? 134 : 27} fontSize="12">
                    {digit(n.midi)}
                  </text>
                )}
              </g>
            )
          })}
      </g>
    </svg>
  )
}
