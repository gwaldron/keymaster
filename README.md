# Keymaster

A Windows piano tutor for beginning sight-readers. The four short arrangements, coaching cues, speech and practice history work locally. No account, microphone, API key or AI service is required.

## Get the Windows app

Sign in to GitHub with access to this private repository. Download [keymaster.exe](https://github.com/gwaldron/keymaster/releases/latest/download/keymaster.exe) from the [latest Windows release](https://github.com/gwaldron/keymaster/releases/latest) to a writable folder on your laptop and run it. The portable x64 app uses Windows WebView2. You only need the executable to play.

For in-app updates, install [GitHub CLI](https://cli.github.com/) once on the laptop, run `gh auth login` for GitHub.com and reopen Keymaster. Choose **Settings → Update to latest**. If a newer version is available, choose **Install and restart**. The app checks only when asked and uses GitHub CLI for private access. You can also quit the app and replace the executable manually from Releases. The original build without the update button needs this one-time manual download.

Pushes to `main` trigger [Windows release](https://github.com/gwaldron/keymaster/actions/workflows/windows.yml). The workflow tests and builds the app and publishes a portable executable and its detached signature under `v0.1.<run number>`. The in-app updater verifies the release tag and executable together with the public key in `src-tauri/update.pub`. The private key lives in the repository's `KEYMASTER_SIGNING_KEY` Actions secret. Replacing that key requires distributing a fresh trusted build manually. This signature is independent of Windows Authenticode.

## First lesson

1. Open the downloaded `keymaster.exe` or run a local build.
2. Choose **Reading guide** for a quick introduction to middle C, the two staves, fingering and note lengths. The speaker beside a tip reads it aloud.
3. Press **Listen** to hear the selected hand at the current tempo. Start with the right hand. The first four notes of *Ode to Joy* are E E F G. Play them on the piano, click the keys, or type **D D F G**.
4. The score waits for the right pitches. Select a measure to practice it separately. Select it again or dismiss its measure badge to return to the full excerpt.
5. Try the left hand, then both hands. Play aligned notes together and keep holding the bass note for its written duration. The app accepts staggered notes while you learn.
6. For sight-reading, switch off note names, finger numbers and key hints. Use the metronome to work toward a steady pulse.

**Computer keys** displays the shortcuts. Z X C V B N M play C3 through B3. A S D F G H J K play C4 through C5. The on-screen piano spans C3 through B5.

## Connecting a piano

Connect the Roland HP503 to your PC using its USB Computer port. Turn it on and select **Connect piano → Refresh**. Choose the MIDI input and optionally the MIDI output for demonstrations. Leave local piano sound on. Keymaster does not echo incoming MIDI. To switch devices or reconnect after unplugging, reopen the connection dialog.

## Practice history

The app saves settings, the current attempt and up to 1,000 finished attempts in local WebView storage for this Windows user. Note accuracy is correct strikes divided by total scored strikes. Tempo measures how many intervals between successive beats with new notes fall within a quarter of a beat of the expected spacing at the selected BPM. A single onset has no tempo score. Pausing mid-phrase can lower this score. Restart for a fresh attempt. Finger choice, sustain, velocity and note duration are not graded.

## Development

Use Windows with the MSVC Rust toolchain, Visual Studio C++ build tools, WebView2 and Node.js 24. Run these commands from the repository root.

```powershell
npm ci
npm run tauri -- dev
```

Build and verify the standalone Windows executable with the following commands.

```powershell
npm test
cargo test --workspace
npm run desktop
.\target\release\keymaster.exe
```

The release bundles the frontend, illustrations, fonts and music. Windows SAPI provides speech, and Web Audio synthesizes the computer piano sound. A browser-only UI preview is available with `npm run dev`. Native MIDI and Windows speech use the desktop build.

- `engine/` normalizes incoming MIDI messages.
- `src-tauri/` owns the MIDI connections and local speech worker.
- `src/lesson.ts` contains the arrangements, hand selection, pitch matching, scoring and coaching rules. A letter starts a note and each dash holds it for one more beat.
- `src/usePractice.ts` coordinates input, demonstrations and saving progress.

This first version uses rule-based coaching. Conversational AI and an avatar are not included.
