//! MIDI input normalization, independent of the window and audio system.
use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Event {
    Down { note: u8, velocity: u8 },
    Up { note: u8 },
    Pedal { pressed: bool },
    Reset,
}

pub fn decode(bytes: &[u8]) -> Option<Event> {
    let &[status, key @ 0..=127, value @ 0..=127] = bytes else {
        return None;
    };
    match (status & 0xf0, key, value) {
        (0x80, ..) | (0x90, _, 0) => Some(Event::Up { note: key }),
        (0x90, ..) => Some(Event::Down {
            note: key,
            velocity: value,
        }),
        (0xb0, 64, _) => Some(Event::Pedal {
            pressed: value >= 64,
        }),
        (0xb0, 120 | 123, _) => Some(Event::Reset),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reads_all_channels_and_release_conventions() {
        assert_eq!(
            decode(&[0x94, 60, 85]),
            Some(Event::Down {
                note: 60,
                velocity: 85
            })
        );
        for msg in [[0x9f, 60, 0], [0x80, 60, 90]] {
            assert_eq!(decode(&msg), Some(Event::Up { note: 60 }));
        }
    }
    #[test]
    fn filters_controls_and_malformed_data() {
        assert_eq!(
            decode(&[0xb0, 64, 63]),
            Some(Event::Pedal { pressed: false })
        );
        assert_eq!(
            decode(&[0xb0, 64, 64]),
            Some(Event::Pedal { pressed: true })
        );
        for bytes in [&[0x90, 60][..], &[0xfe], &[0xb0, 7, 90], &[0x90, 255, 10]] {
            assert_eq!(decode(bytes), None);
        }
    }
}
