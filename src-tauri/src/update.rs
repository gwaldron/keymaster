//! Manual updates for the portable Windows release. GitHub CLI handles all
//! authentication for the private repository. We never read its access token.
use ring::signature::{UnparsedPublicKey, ED25519};
use semver::Version;
use std::fs;
use std::os::windows::process::CommandExt;
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::Mutex;

const REPO: &str = "github.com/gwaldron/keymaster";
const PUBLIC_KEY: &str = include_str!("../update.pub");
const CREATE_NO_WINDOW: u32 = 0x08000000;
static BUSY: Mutex<()> = Mutex::new(());

fn github(dir: &Path, args: &[&str]) -> Result<String, String> {
    let result = Command::new("gh.exe")
        .current_dir(dir)
        .creation_flags(CREATE_NO_WINDOW)
        .env("GH_PROMPT_DISABLED", "1")
        .env("GH_NO_UPDATE_NOTIFIER", "1")
        .args(["release"])
        .args(args)
        .args(["--repo", REPO])
        .stdin(Stdio::null())
        .output()
        .map_err(|_| "Install GitHub CLI and run gh auth login to access private releases.")?;
    if !result.status.success() {
        let detail = String::from_utf8_lossy(&result.stderr);
        return Err(if detail.contains("release not found") {
            "No release found. Check your GitHub access or try again after the first build."
        } else {
            "Could not reach the private release. Check your connection and run gh auth login with an account that can read gwaldron/keymaster."
        }.into());
    }
    Ok(String::from_utf8_lossy(&result.stdout).trim().to_owned())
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
    let dir = tempfile::tempdir().map_err(|_| "Could not create an update folder.")?;
    let tag = github(
        dir.path(),
        &["view", "--json", "tagName", "--jq", ".tagName"],
    )?;
    if version(&tag)? <= current {
        return Ok(None);
    }
    let Some(requested) = requested else {
        return Ok(Some(tag));
    };
    if requested != tag {
        return Err("The latest version changed. Check again before installing.".into());
    }
    github(
        dir.path(),
        &[
            "download",
            &tag,
            "--pattern",
            "keymaster.exe",
            "--pattern",
            "keymaster.exe.sig",
        ],
    )?;
    let exe = dir.path().join("keymaster.exe");
    let binary = fs::read(&exe).map_err(|_| "The release is missing keymaster.exe.")?;
    let signature = fs::read(dir.path().join("keymaster.exe.sig"))
        .map_err(|_| "The release is missing its signature.")?;
    let key = hex::decode(PUBLIC_KEY.trim()).map_err(|_| "Missing update verification key.")?;
    verify(&key, &tag, &binary, &signature)?;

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
