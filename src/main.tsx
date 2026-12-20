import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  Settings2,
  Settings,
  ChartNoAxesColumn,
  Cable,
  Piano,
  Play,
  Square,
  Minus,
  Plus,
  RotateCcw,
  Volume2,
  Lightbulb,
  ChevronRight,
  Hand,
  Keyboard as KeyboardIcon,
  X,
  CircleCheck,
} from 'lucide-react'
import { songs, hands, handName } from './lesson'
import { Score } from './Score'
import { Keyboard } from './Keyboard'
import { Landscape } from './Landscape'
import { usePractice, type Practice } from './usePractice'
import { Overlay } from './Overlay'
import logo from './logo.svg'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/source-serif-4'
import '@fontsource/bravura'
import './style.css'

function Toolbar({ p }: { p: Practice }) {
  return (
    <div className="toolbar">
      <div className="hands" aria-label="Choose hands" role="group">
        {hands.map((h) => (
          <button
            key={h}
            aria-pressed={h === p.hand}
            onClick={() => {
              if (p.hand !== h) p.begin(p.song, h, p.bar)
            }}
          >
            <span className={'palms ' + h}>
              <Hand size={17} />
              {h === 'both' && <Hand size={17} />}
            </span>
            {handName[h]}
          </button>
        ))}
      </div>
      <div className="row tools">
        <div className="tempo">
          <button
            title="Slower"
            aria-label="Slower"
            disabled={p.prefs.bpm <= 30}
            onClick={() => p.setting({ bpm: p.prefs.bpm - 5 })}
          >
            <Minus />
          </button>
          <span>
            {p.prefs.bpm} <small>BPM</small>
          </span>
          <button
            title="Faster"
            aria-label="Faster"
            disabled={p.prefs.bpm >= 150}
            onClick={() => p.setting({ bpm: p.prefs.bpm + 5 })}
          >
            <Plus />
          </button>
        </div>
        <button
          className="square outlined"
          title="Metronome"
          aria-label="Metronome"
          aria-pressed={p.metro}
          disabled={p.playing}
          onClick={() => p.setMetro(!p.metro)}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.8"
            strokeLinejoin="round"
          >
            <path d="M18 12l2 9H4L9 3h5l1 4M11 17l9-14M15 7l4 2M5 17h14" />
          </svg>
        </button>
        <button
          className="square outlined"
          title="Start over"
          aria-label="Start over"
          onClick={() => p.begin(p.song, p.hand, p.bar)}
        >
          <RotateCcw />
        </button>
        <button className="primary listen" onClick={p.listen}>
          {p.playing ? <Square fill="currentColor" /> : <Play fill="currentColor" />}
          {p.playing ? 'Stop' : 'Listen'}
        </button>
      </div>
    </div>
  )
}
function App() {
  const p = usePractice()
  const song = songs[p.song]
  return (
    <>
      <header>
        <div className="wrap top">
          <div className="brand">
            <img src={logo} alt="" />
            Keymaster
          </div>
          <nav>
            <button className="selected" aria-current="page" onClick={() => p.open(null)}>
              <Piano />
              Practice
            </button>
            <button onClick={() => p.open('Songbook')}>
              <BookOpen />
              Songbook
            </button>
            <button onClick={() => p.open('Progress')}>
              <ChartNoAxesColumn />
              Progress
            </button>
          </nav>
          <div className="row connections">
            <button
              className="outlined connect"
              onClick={() => {
                p.open('Connect piano')
                void p.scan()
              }}
            >
              {p.piano ? <CircleCheck /> : <Cable />}
              <span>{p.piano || 'Connect piano'}</span>
            </button>
            <button
              title="Settings"
              aria-label="Settings"
              className="square"
              onClick={() => p.open('Settings')}
            >
              <Settings size={21} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <Landscape />
          <div className="title">
            <div className="eyebrow">
              Lesson 0{p.song + 1}
              <span /> Beginner
            </div>
            <h1>{song.title}</h1>
            <div className="meta">
              {song.by}
              <i /> C major <i /> 4/4 time
            </div>
          </div>
        </section>
        <section className="paper" aria-label="Sheet music">
          <Toolbar p={p} />
          <div className="music-area">
            <Score
              song={song}
              hand={p.hand}
              beat={p.step.beat}
              names={p.prefs.names}
              fingers={p.prefs.fingers}
              bar={p.bar}
              select={(i) => p.begin(p.song, p.hand, p.bar === i ? undefined : i)}
            />
          </div>
          <div className="coach">
            <button
              className="speak"
              title="Read this tip aloud"
              aria-label="Read this tip aloud"
              onClick={() => p.speak(p.message)}
            >
              <Volume2 size={20} />
            </button>
            <span aria-live="polite">{p.message}</span>
            <button className="guide" onClick={() => p.open('Reading guide')}>
              <Lightbulb />
              Reading guide
              <ChevronRight size={15} />
            </button>
          </div>
        </section>
        <section aria-label="Keyboard">
          <div className="keytools row">
            <div className="row status">
              {p.bar !== undefined ? (
                <button className="chip" onClick={() => p.begin()}>
                  Measure {p.bar + 1} only <X size={14} />
                </button>
              ) : (
                <b>
                  Measure {Math.floor(p.step.beat / 4) + 1} <span>of {song.bars}</span>
                </b>
              )}
              <div className="progress">
                {p.steps.map((s, i) => (
                  <div key={s.beat} className={i < p.active ? 'done' : i === p.active ? 'now' : ''} />
                ))}
              </div>
              {p.piano && (
                <small>
                  {p.velocity ? 'Velocity ' + p.velocity : ''}
                  {p.pedal ? ' · Sustain' : ''}
                </small>
              )}
            </div>
            <div className="row options">
              <button
                aria-pressed={p.prefs.shortcuts}
                onClick={() => p.setting({ shortcuts: !p.prefs.shortcuts })}
                title="Show computer keyboard shortcuts"
              >
                <KeyboardIcon /> Computer keys
              </button>
              <button
                className="hints"
                aria-pressed={p.prefs.hints}
                onClick={() => p.setting({ hints: !p.prefs.hints })}
              >
                <span className="switch" />
                Key hints
              </button>
              <button
                aria-label="Practice settings"
                title="Practice settings"
                onClick={() => p.open('Settings')}
              >
                <Settings2 />
              </button>
            </div>
          </div>
          <Keyboard
            down={p.down}
            up={p.up}
            targets={!p.playing && p.prefs.hints ? p.targets : []}
            pressed={p.pressed}
            wrong={p.attempt.lastWrong}
            showKeys={p.prefs.shortcuts}
          />
        </section>
      </main>
      {p.panel ? <Overlay p={p} /> : p.error && <div role="alert">{p.error}</div>}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
