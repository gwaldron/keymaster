import { useEffect, useRef, useState } from 'react'
import { Update } from './Update'
import { ChevronRight, CircleCheck, Music2, RefreshCw, Volume2, X } from 'lucide-react'
import { handName, hands, songs } from './lesson'
import { desktop } from './sound'
import type { Practice } from './usePractice'

function Settings({ p }: { p: Practice }) {
  return (
    <>
      {(
        [
          ['voice', 'Spoken coaching', 'Hear corrections and encouragement using a local voice.'],
          ['names', 'Note names', 'Print the letter below each note you play.'],
          ['fingers', 'Finger numbers', 'Show which fingers to use above the staff.'],
          ['hints', 'Key hints', 'Highlight the next piano key.'],
          ['shortcuts', 'Computer keys', 'Show typing shortcuts on the piano.'],
        ] as const
      ).map(([key, name, help]) => (
        <button
          className="option"
          key={key}
          aria-pressed={p.prefs[key]}
          onClick={() => p.setting({ [key]: !p.prefs[key] })}
        >
          <div>
            {name}
            <small>{help}</small>
          </div>
          <span className="switch" />
        </button>
      ))}
      <p className="muted">
        For sight-reading practice, turn off note names, finger numbers and key hints. Your progress
        stays on this device.
      </p>
    </>
  )
}
function Midi({ p }: { p: Practice }) {
  if (!desktop)
    return (
      <p>
        Open the Windows desktop version of Keymaster to connect a USB MIDI piano. Here you can use the
        on-screen piano or computer keyboard.
      </p>
    )
  return (
    <>
      <p>
        Connect your Roland’s USB Computer port to your PC, turn on the piano and refresh the device
        list.
      </p>
      <label>
        MIDI input
        <select disabled={p.connecting} value={p.input} onChange={(e) => p.setInput(e.target.value)}>
          {!p.ports[0].length && <option value="">No piano detected</option>}
          {p.ports[0].map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Play demonstrations through
        <select disabled={p.connecting} value={p.output} onChange={(e) => p.setOutput(e.target.value)}>
          <option value="">Computer speakers</option>
          {p.ports[1].map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <p>Leave local sound on at the piano. Keymaster won’t play incoming notes a second time.</p>
      <div className="row actions">
        <button className="outlined" disabled={p.connecting} onClick={p.scan}>
          <RefreshCw />
          Refresh
        </button>
        {p.piano && (
          <button disabled={p.connecting} onClick={() => p.connect(true)}>
            Disconnect
          </button>
        )}
        <button className="primary" disabled={!p.input || p.connecting} onClick={() => p.connect()}>
          Connect
        </button>
      </div>
    </>
  )
}
function Guide({ p }: { p: Practice }) {
  const tips = [
    [
      'Find middle C',
      'Look for the pair of black keys closest to the center. The white key just to their left is middle C (C4). On the score it sits on a short extra line below the top staff.',
    ],
    [
      'Set your hands',
      'Rest your right thumb on middle C and the next four fingers on D, E, F and G. Place your left little finger on the C one octave lower, with your thumb on G. Thumbs are finger 1, little fingers are 5.',
    ],
    [
      'Read the two staves',
      'Read from left to right. The top five lines (treble clef) are for your right hand here. The bottom line of that staff is E. Each step from a line to a space moves one white key. The lower staff (bass clef) is for your left hand. Play vertically aligned notes together.',
    ],
    [
      'Count four beats',
      'Count “1, 2, 3, 4” in each measure. A solid note with a stem lasts one beat. A hollow one with a stem lasts two. A hollow note without a stem lasts all four. Hold bass notes while the melody moves.',
    ],
    [
      'Try it',
      'Listen first, then play the highlighted keys. The score waits for you. Click a measure for extra practice. Try each hand separately before combining them.',
    ],
    [
      'No piano connected?',
      'Click the piano or press A S D F G for the right hand and Z X C V B for the left. For two notes together you can play one and then the other.',
    ],
  ]
  return (
    <>
      {tips.map(([title, body]) => (
        <section key={title}>
          <div className="row">
            <b>{title}</b>
            <button aria-label={'Hear ' + title} onClick={() => p.speak(body)}>
              <Volume2 />
            </button>
          </div>
          <p>{body}</p>
        </section>
      ))}
    </>
  )
}
function Results({ p }: { p: Practice }) {
  const r = p.log[0]
  const review = r.trouble !== undefined && p.bar === undefined
  return (
    <>
      <div className="stats">
        <div>
          <strong>{r.accuracy}%</strong>Note accuracy
        </div>
        {r.rhythm !== undefined && (
          <div>
            <strong>{r.rhythm}%</strong>On tempo
          </div>
        )}
      </div>
      <p>
        {review
          ? 'Try measure ' + (r.trouble! + 1) + ' on its own. That’s where you needed the most retries.'
          : r.accuracy === 100
            ? 'Every note was right on the first try.'
            : 'You made it through the phrase. Try again at a relaxed pace.'}{' '}
        {r.rhythm !== undefined && r.rhythm < 75
          ? 'Turn on the metronome and aim for a steady beat.'
          : ''}
      </p>
      <p className="muted">
        Tempo compares the spacing between notes with {r.bpm} BPM. Take your time while learning the
        pitches.
      </p>
      <div className="row actions">
        <button className="outlined" onClick={() => p.begin(p.song, p.hand, p.bar)}>
          Again
        </button>
        {review && (
          <button className="outlined" onClick={() => p.begin(p.song, p.hand, r.trouble)}>
            Measure {r.trouble! + 1}
          </button>
        )}
        <button className="primary" onClick={p.next}>
          {p.bar !== undefined
            ? 'Full piece'
            : p.hand === 'both'
              ? p.song === songs.length - 1
                ? 'First lesson'
                : 'Next lesson'
              : p.hand === 'right'
                ? 'Left hand'
                : 'Both hands'}
          <ChevronRight />
        </button>
      </div>
    </>
  )
}
export function Overlay({ p }: { p: Practice }) {
  const [installing, setInstalling] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  const close = () => {
    if (!p.connecting && !installing) p.open(null)
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
      aria-labelledby="panel-title"
    >
      <article>
        <div className="row heading">
          <h2 id="panel-title">{p.panel === 'Results' ? 'Phrase complete' : p.panel}</h2>
          <button aria-label="Close" className="square" disabled={installing} onClick={close}>
            <X size={21} />
          </button>
        </div>
        {p.panel === 'Settings' && <Settings p={p} />}
        {p.panel === 'Settings' && desktop && (
          <Update installing={installing} setInstalling={setInstalling} />
        )}
        {p.panel === 'Connect piano' && <Midi p={p} />}
        {p.panel === 'Reading guide' && <Guide p={p} />}
        {p.panel === 'Results' && <Results p={p} />}
        {p.panel === 'Songbook' && (
          <>
            <p>Beginner arrangements · Start a piece with your right hand, then add the left.</p>
            {songs.map((s, i) => (
              <button className="option song" key={i} onClick={() => p.begin(i, 'right')}>
                <span>
                  {hands.every((h) =>
                    p.log.some((l) => l.song === i && l.hand === h && l.bar === undefined),
                  ) ? (
                    <CircleCheck />
                  ) : (
                    '0' + (i + 1)
                  )}
                </span>
                <div>
                  {s.title}
                  <small>{s.goal}</small>
                </div>
                <ChevronRight />
              </button>
            ))}
          </>
        )}
        {p.panel === 'Progress' && (
          <>
            <p>
              {p.log.length
                ? 'Recent practice on this device'
                : 'Complete your first phrase to see your note accuracy and timing here.'}
            </p>
            {p.log.map((r, i) => (
              <button className="option" key={i} onClick={() => p.begin(r.song, r.hand, r.bar)}>
                <Music2 />
                <div>
                  {songs[r.song].title} · {handName[r.hand]}
                  <small>
                    {new Date(r.when).toLocaleDateString()} ·{' '}
                    {r.bar !== undefined ? 'Measure ' + (r.bar + 1) : 'Full piece'} · {r.bpm} BPM
                  </small>
                </div>
                <div>
                  {r.accuracy}% notes
                  <small>{r.rhythm === undefined ? '' : r.rhythm + '% on tempo'}</small>
                </div>
              </button>
            ))}
          </>
        )}
        {p.error && <p className="warning">{p.error}</p>}
      </article>
    </dialog>
  )
}
