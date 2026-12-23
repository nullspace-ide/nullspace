use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Read;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunResult {
    pub command: String,
    pub stdout: String,
    pub stderr: String,
    pub exit_code: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemInfo {
    pub os: String,
    pub arch: String,
    pub home_dir: String,
    pub current_dir: String,
}

fn config_file_path() -> Result<PathBuf, String> {
    let base = dirs::config_dir()
        .or_else(dirs::home_dir)
        .ok_or_else(|| "Could not resolve config directory".to_string())?;
    let dir = base.join("nullspace");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("config.json"))
}

#[tauri::command]
pub fn load_app_config() -> Result<Option<String>, String> {
    let path = config_file_path()?;
    if !path.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
    Ok(Some(content))
}

#[tauri::command]
pub fn save_app_config(content: String) -> Result<(), String> {
    let path = config_file_path()?;
    fs::write(path, content).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_system_info() -> SystemInfo {
    let home = dirs::home_dir()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default();
    let cwd = std::env::current_dir()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default();

    SystemInfo {
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        home_dir: home,
        current_dir: cwd,
    }
}

#[tauri::command]
pub async fn run_command_task(cwd: String, command: String) -> Result<RunResult, String> {
    tokio::task::spawn_blocking(move || run_command_blocking(cwd, command))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

fn run_command_blocking(cwd: String, command: String) -> Result<RunResult, String> {
    #[cfg(target_os = "windows")]
    let mut cmd = {
        let mut c = Command::new("powershell.exe");
        c.args(["-NoProfile", "-Command", &command]);
        c
    };

    #[cfg(not(target_os = "windows"))]
    let mut cmd = {
        let mut c = Command::new("sh");
        c.args(["-c", &command]);
        c
    };

    if std::path::Path::new(&cwd).exists() {
        cmd.current_dir(&cwd);
    }

    let mut child = cmd
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to spawn command: {}", e))?;

    let pid = child.id();
    let mut stdout_pipe = child.stdout.take();
    let mut stderr_pipe = child.stderr.take();

    let stdout_handle = thread::spawn(move || {
        let mut buf = String::new();
        if let Some(ref mut pipe) = stdout_pipe {
            let _ = pipe.read_to_string(&mut buf);
        }
        buf
    });

    let stderr_handle = thread::spawn(move || {
        let mut buf = String::new();
        if let Some(ref mut pipe) = stderr_pipe {
            let _ = pipe.read_to_string(&mut buf);
        }
        buf
    });

    // Wait up to 15 seconds for normal CLI commands to exit; if the command launched
    // a GUI app (e.g. pygame / tkinter / dev server), return cleanly without blocking or killing it.
    let deadline = Instant::now() + Duration::from_secs(15);
    let mut exit_code: Option<i32> = None;

    while Instant::now() < deadline {
        match child.try_wait() {
            Ok(Some(status)) => {
                exit_code = Some(status.code().unwrap_or(-1));
                break;
            }
            Ok(None) => thread::sleep(Duration::from_millis(80)),
            Err(e) => return Err(format!("Failed while waiting for command: {}", e)),
        }
    }

    if let Some(code) = exit_code {
        let stdout = stdout_handle.join().unwrap_or_default();
        let stderr = stderr_handle.join().unwrap_or_default();
        Ok(RunResult {
            command,
            stdout,
            stderr,
            exit_code: code,
        })
    } else {
        Ok(RunResult {
            command,
            stdout: format!(
                "Process is still running in the background (PID {}). If this opened a GUI window or server, it remains active.",
                pid
            ),
            stderr: String::new(),
            exit_code: 0,
        })
    }
}
