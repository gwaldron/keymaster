//! Manual, anonymous updates from the public Windows releases.
use ring::signature::{UnparsedPublicKey, ED25519};
use semver::Version;
use serde::Deserialize;
use std::fs;
use std::sync::Mutex;
use std::time::Duration;
use ureq::{
    tls::{RootCerts, TlsConfig, TlsProvider},
    Agent,
};

const LATEST: &str = "https://api.github.com/repos/gwaldron/keymaster/releases/latest";
const DOWNLOAD: &str = "https://github.com/gwaldron/keymaster/releases/download";
const PUBLIC_KEY: &str = include_str!("../update.pub");
static BUSY: Mutex<()> = Mutex::new(());

fn client() -> Agent {
    Agent::config_builder()
        .https_only(true)
        .user_agent("Keymaster-Windows-Updater")
        .timeout_global(Some(Duration::from_secs(90)))
        .timeout_connect(Some(Duration::from_secs(12)))
        .tls_config(
            TlsConfig::builder()
                .provider(TlsProvider::NativeTls)
                .root_certs(RootCerts::PlatformVerifier)
                .build(),
        )
        .build()
        .into()
}

fn fetch(agent: &Agent, url: &str, limit: u64) -> Result<Vec<u8>, String> {
    let mut response = agent.get(url).call().map_err(|error| match error {
        ureq::Error::StatusCode(404) => "The public Keymaster release is unavailable.",
        ureq::Error::StatusCode(403 | 429) => "GitHub is limiting update checks. Try again later.",
        _ => "Could not reach GitHub. Check your internet connection and try again.",
    })?;
    if !response.status().is_success() {
        return Err("GitHub did not return the requested file.".into());
    }
    response
        .body_mut()
        .with_config()
        .limit(limit)
        .read_to_vec()
        .map_err(|_| "Could not finish the update download. Please try again.".into())
}

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    assets: Vec<Asset>,
}

#[derive(Deserialize)]
struct Asset {
    name: String,
}

fn release_tag(metadata: &[u8]) -> Result<String, String> {
    let release: Release =
        serde_json::from_slice(metadata).map_err(|_| "Invalid GitHub release information.")?;
    for file in ["keymaster.exe", "keymaster.exe.sig"] {
        if !release.assets.iter().any(|a| a.name == file) {
            return Err("The Windows release is incomplete. Try again later.".into());
        }
    }
    Ok(release.tag_name)
}

fn version(tag: &str) -> Result<Version, String> {
    let invalid = "Expected a stable Keymaster release tag.";
    let parsed = Version::parse(tag.strip_prefix('v').ok_or(invalid)?).map_err(|_| invalid)?;
    if !parsed.pre.is_empty() || !parsed.build.is_empty() {
        return Err(invalid.into());
    }
    Ok(parsed)
}

fn verify(public_key: &[u8], tag: &str, binary: &[u8], signature: &[u8]) -> Result<(), String> {
    let mut message = format!("Keymaster Windows x64 {tag}\n").into_bytes();
    message.extend_from_slice(binary);
    UnparsedPublicKey::new(&ED25519, public_key)
        .verify(&message, signature)
        .map_err(|_| "Update signature failed verification. Nothing was installed.".into())
}

fn run(current: Version, requested: Option<String>) -> Result<Option<String>, String> {
    let _guard = BUSY
        .try_lock()
        .map_err(|_| "An update is already running.")?;
    let agent = client();
    let tag = release_tag(&fetch(&agent, LATEST, 1024 * 1024)?)?;
    if version(&tag)? <= current {
        return Ok(None);
    }
    let Some(requested) = requested else {
        return Ok(Some(tag));
    };
    if requested != tag {
        return Err("The latest version changed. Check again before installing.".into());
    }
    // Use only the validated tag and known asset names, never URLs from metadata.
    let url = format!("{DOWNLOAD}/{tag}/keymaster.exe");
    let signature = fetch(&agent, &format!("{url}.sig"), 64)?;
    let binary = fetch(&agent, &url, 128 * 1024 * 1024)?;
    let key = hex::decode(PUBLIC_KEY.trim()).map_err(|_| "Missing update verification key.")?;
    verify(&key, &tag, &binary, &signature)?;

    let dir = tempfile::tempdir().map_err(|_| "Could not create an update folder.")?;
    let exe = dir.path().join("keymaster.exe");
    fs::write(&exe, binary).map_err(|_| "Could not save the update. Check free disk space.")?;

    // Keep a recovery copy until the replacement is in place.
    let original = std::env::current_exe().map_err(|_| "Could not locate Keymaster.")?;
    let backup = dir.path().join("previous.exe");
    fs::copy(&original, &backup)
        .map_err(|_| "Could not back up Keymaster. Check free disk space.")?;
    if self_replace::self_replace(&exe).is_err() {
        if !original.exists() && fs::copy(&backup, &original).is_err() {
            let folder = dir.keep();
            return Err(format!(
                "Update failed. Your previous copy is in {}.",
                folder.display()
            ));
        }
        return Err(
            "Unable to replace Keymaster. Close other copies and use a writable folder.".into(),
        );
    }
    Ok(Some(tag))
}

#[tauri::command]
pub fn app_version(app: tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
pub async fn update(
    app: tauri::AppHandle,
    install: Option<String>,
) -> Result<Option<String>, String> {
    let current = app.package_info().version.clone();
    let installing = install.is_some();
    let latest = tauri::async_runtime::spawn_blocking(move || run(current, install))
        .await
        .map_err(|_| "Update task failed.")??;
    if installing && latest.is_some() {
        app.restart()
    }
    Ok(latest)
}

#[cfg(test)]
mod tests {
    use super::*;
    use ring::signature::{Ed25519KeyPair, KeyPair};

    #[test]
    fn requires_both_release_assets() {
        let complete = br#"{"tag_name":"v0.1.2","assets":[{"name":"keymaster.exe"},{"name":"keymaster.exe.sig"}]}"#;
        assert_eq!(release_tag(complete).unwrap(), "v0.1.2");
        assert!(
            release_tag(br#"{"tag_name":"v0.1.2","assets":[{"name":"keymaster.exe"}]}"#).is_err()
        );
        assert!(release_tag(b"invalid").is_err());
    }

    #[test]
    fn stable_release_version_order() {
        assert!(version("v0.1.10").unwrap() > version("v0.1.9").unwrap());
        for invalid in ["v1.0.0-beta", "1.2.3", "v1.2.3+build", "--help", "v1"] {
            assert!(version(invalid).is_err())
        }
    }

    #[test]
    fn signature_authenticates_the_download_and_release_tag() {
        let pair = Ed25519KeyPair::from_seed_unchecked(&[42; 32]).unwrap();
        let sig = pair.sign(b"Keymaster Windows x64 v0.1.1\napp");
        let key = pair.public_key().as_ref();
        assert!(verify(key, "v0.1.1", b"app", sig.as_ref()).is_ok());
        assert!(verify(key, "v0.1.2", b"app", sig.as_ref()).is_err());
        assert!(verify(key, "v0.1.1", b"bad", sig.as_ref()).is_err());
        assert!(verify(
            &hex::decode(PUBLIC_KEY.trim()).unwrap(),
            "v0.1.1",
            b"app",
            sig.as_ref()
        )
        .is_err());
    }
}
