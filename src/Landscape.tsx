import { memo } from 'react'

// Seeded layers keep the printed landscape still while the score moves.
export const Landscape = memo(function Landscape() {
  let seed = 3487
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function ridge(top: number[], color: string, roughness: number, trees = 0) {
    const height = (x: number) => {
      const t = (x / 1000) * (top.length - 1),
        i = Math.floor(t)
      return (
        top[i] +
        ((top[i + 1] ?? top[i]) - top[i]) * (t - i) +
        roughness * (Math.sin(x / 21) + 0.5 * Math.sin(x / 6) + 0.5 * random())
      )
    }
    return (
      <g fill={color}>
        <path
          d={
            'M0,260 ' +
            Array.from({ length: 501 }, (_, i) => 'L' + i * 2 + ',' + height(i * 2).toFixed(1)).join(
              ' ',
            ) +
            ' V260Z'
          }
        />
        {trees > 0 &&
          Array.from({ length: 360 }, (_, i) => {
            const x = random() * 1000,
              y = height(x),
              h = trees * (0.12 + random())
            return (
              <use
                key={i}
                href="#pine"
                transform={'translate(' + x + ',' + (y + 3) + ') scale(' + h / 100 + ')'}
              />
            )
          })}
      </g>
    )
  }
  return (
    <div className="landscape" aria-hidden="true">
      <svg viewBox="0 0 1000 245" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sky" x2="0" y2="1">
            <stop stopColor="#d9e6df" />
            <stop offset=".7" stopColor="#f9edd4" />
          </linearGradient>
          <linearGradient id="water" x2="0" y2="1">
            <stop stopColor="#c7d7c8" />
            <stop offset="1" stopColor="#7eaaa1" />
          </linearGradient>
          <filter id="grain">
            <feTurbulence baseFrequency=".62" numOctaves="3" stitchTiles="stitch" />
          </filter>
          <path
            id="pine"
            d="M0-100L-6-74L-3-76L-10-60L-5-62L-12-44L-6-46L-15-27L-9-29L-19-6L-2-10L-2 0H2V-10L17-6L10-25L15-23L6-46L11-43L4-62L9-60L3-77L6-74Z"
          />
          <path id="bird" d="M0 0Q9 -1 14 5Q17-4 29-6Q18-1 15 9Q8 2 0 0" fill="#285c51" />
        </defs>
        <path fill="url(#sky)" d="M0 0H1000V245H0Z" />
        <circle cx="624" cy="89" r="52" fill="#efb85f" />
        <path
          fill="#fff9e6"
          opacity=".75"
          d="M142 91q100-6 149-6q28-26 57-18q35-32 83-16q22 4 42 24l117 10ZM560 103q64-5 98-6 20-20 62-13 26-21 56-8L960 93Z"
        />
        {ridge([130, 115, 137, 110, 125, 82, 124, 133, 92, 77, 114, 64, 109, 86, 71, 46], '#b6cbbd', 3)}
        {ridge(
          [130, 144, 116, 145, 105, 115, 136, 145, 157, 140, 117, 122, 98, 88, 58, 79],
          '#83ada2',
          2,
        )}
        {ridge(
          [170, 168, 145, 143, 133, 148, 159, 169, 163, 154, 144, 149, 125, 110, 105, 82],
          '#578e84',
          2,
          9,
        )}
        {ridge([176, 154, 165, 172, 160, 174, 184, 188, 185, 172, 160, 158, 121], '#34756e', 1.4, 16)}
        <path fill="url(#water)" d="M0 181H1000V245H0Z" />
        {Array.from({ length: 110 }, (_, i) => (
          <rect
            key={i}
            x={340 + random() * 600}
            y={181 + random() * 63}
            width={random() * 82}
            height={random() * 1.8}
            rx="1"
            fill={i % 3 ? '#fff4ce' : '#337465'}
            opacity={random() * 0.65}
          />
        ))}
        <path
          fill="#245e57"
          d="M0 207L337 173L450 190L588 199H410L478 209L206 219L0 247ZM660 197L800 179L911 144L1000 134V260H698L800 214L870 205Z"
        />
        {ridge([222, 194, 189, 214, 258, 290, 310, 308, 280, 244, 189, 166], '#1e554e', 2, 43)}
        {[
          [926, 184, 80],
          [940, 179, 49],
          [967, 183, 119],
          [981, 165, 75],
          [892, 194, 52],
          [368, 229, 69],
          [333, 214, 95],
          [392, 235, 55],
          [866, 213, 48],
          [859, 219, 31],
          [300, 211, 127],
          [280, 207, 84],
          [261, 200, 105],
        ].map(([x, y, h]) => (
          <use
            key={x}
            fill="#164a43"
            href="#pine"
            transform={'translate(' + x + ',' + y + ') scale(' + h / 100 + ')'}
          />
        ))}
        <use href="#bird" transform="translate(472 51) scale(.85)" />
        <use href="#bird" transform="translate(511 34) scale(.56)" />
        <use href="#bird" transform="translate(535 65) scale(.45)" />
        <rect
          width="1000"
          height="245"
          filter="url(#grain)"
          opacity=".14"
          style={{ mixBlendMode: 'multiply' }}
        />
      </svg>
    </div>
  )
})
