#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod update;

use keymaster_engine::{decode, Event};
use midir::{MidiInput, MidiInputConnection, MidiOutput, MidiOutputConnection};
use std::sync::{mpsc, Mutex};
use tauri::{ipc::Channel, State};

#[derive(Default)]
struct Piano {
    input: Option<MidiInputConnection<()>>,
    output: Option<MidiOutputConnection>,
}

impl Piano {
    fn silence(&mut self) {
        if let Some(out) = &mut self.output {
            let _ = out.send(&[0xb0, 123, 0]);
        }
    }
}
impl Drop for Piano {
    fn drop(&mut self) {
        self.silence();
    }
}

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

type Ports = Vec<(String, String)>;
#[tauri::command]
fn devices() -> Result<(Ports, Ports), String> {
    let input = MidiInput::new("Keymaster").map_err(err)?;
    let output = MidiOutput::new("Keymaster").map_err(err)?;
    Ok((
        input
            .ports()
            .iter()
            .filter_map(|p| Some((p.id(), input.port_name(p).ok()?)))
            .collect(),
        output
            .ports()
            .iter()
            .filter_map(|p| Some((p.id(), output.port_name(p).ok()?)))
            .collect(),
    ))
}

#[tauri::command]
fn connect(
    input: Option<String>,
    output: Option<String>,
    events: Channel<Event>,
    state: State<Mutex<Piano>>,
) -> Result<(), String> {
    let mut piano = state.lock().map_err(err)?;
    *piano = Piano::default();
    let mut next = Piano::default();
    if let Some(id) = input {
        let source = MidiInput::new("Keymaster").map_err(err)?;
        let port = source.find_port_by_id(&id).ok_or("Piano disconnected")?;
        next.input = Some(
            source
                .connect(
                    &port,
                    "Keys",
                    move |_, data, _| {
                        if let Some(event) = decode(data) {
                            let _ = events.send(event);
                        }
                    },
                    (),
                )
                .map_err(err)?,
        );
    }
    if let Some(id) = output {
        let sink = MidiOutput::new("Keymaster").map_err(err)?;
        let port = sink.find_port_by_id(&id).ok_or("Output disconnected")?;
        next.output = Some(sink.connect(&port, "Demonstration").map_err(err)?);
    }
    *piano = next;
    Ok(())
}

#[tauri::command]
fn play(note: u8, down: bool, state: State<Mutex<Piano>>) -> Result<(), String> {
    if !(21..=108).contains(&note) {
        return Err("Outside piano range".into());
    }
    let mut piano = state.lock().map_err(err)?;
    let out = piano.output.as_mut().ok_or("No MIDI output")?;
    out.send(&[0x90, note, if down { 76 } else { 0 }])
        .map_err(err)
}

// Keep one local SAPI voice alive in its own COM apartment. A new coaching
// cue interrupts the old one, and an empty string cancels speech.
fn voice_worker(rx: mpsc::Receiver<String>) {
    use windows::{
        core::HSTRING,
        Win32::{Media::Speech::*, System::Com::*},
    };
    // SAFETY: only this worker uses the COM objects, and the text buffer
    // lives for the Speak call (SAPI copies it for asynchronous playback).
    unsafe {
        if CoInitializeEx(None, COINIT_MULTITHREADED).is_err() {
            return;
        }
        if let Ok(voice) = CoCreateInstance::<_, ISpVoice>(&SpVoice, None, CLSCTX_ALL) {
            let flags = (SPF_ASYNC.0 | SPF_PURGEBEFORESPEAK.0 | SPF_IS_NOT_XML.0) as u32;
            for text in rx {
                let _ = voice.Speak(&HSTRING::from(text), flags, None);
            }
        }
        CoUninitialize();
    }
}

#[tauri::command]
fn speak(text: String, voice: State<mpsc::Sender<String>>) -> Result<(), String> {
    voice
        .send(text)
        .map_err(|_| "No Windows speech voice available".into())
}

fn main() {
    let (tx, rx) = mpsc::channel();
    std::thread::spawn(move || voice_worker(rx));
    tauri::Builder::default()
        .manage(Mutex::new(Piano::default()))
        .manage(tx)
        .invoke_handler(tauri::generate_handler![
            devices,
            connect,
            play,
            speak,
            update::app_version,
            update::update
        ])
        .run(tauri::generate_context!())
        .expect("Unable to start Keymaster");
}
