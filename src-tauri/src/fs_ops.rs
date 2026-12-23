use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use ignore::WalkBuilder;
use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::UNIX_EPOCH;
use tauri::{AppHandle, Emitter, State};

#[derive(Default)]
pub struct WatcherState {
    pub watcher: Mutex<Option<RecommendedWatcher>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
    pub modified: u64,
    pub children: Option<Vec<FileEntry>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileContent {
    pub path: String,
    pub content: String,
    pub is_binary: bool,
    pub line_ending: String,
    pub size: u64,
    pub modified: u64,
}

fn should_skip_dir_name(name: &str) -> bool {
    matches!(
        name,
        "node_modules" | ".git" | "target" | ".next" | ".nuxt" | "dist" | "__pycache__" | ".venv"
    )
}

fn build_tree(path: &Path, depth: usize, max_depth: usize) -> Result<Vec<FileEntry>, String> {
    let entries = fs::read_dir(path).map_err(|e| format!("Failed to read {}: {}", path.display(), e))?;
    let mut dirs = Vec::new();
    let mut files = Vec::new();

    for entry in entries.flatten() {
        let entry_path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let meta = match entry.metadata() {
            Ok(m) => m,
            Err(_) => continue,
        };
        let is_dir = meta.is_dir();
        let modified = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0);

        let children = if is_dir && depth < max_depth && !should_skip_dir_name(&name) {
            build_tree(&entry_path, depth + 1, max_depth).ok()
        } else {
            None
        };

        let item = FileEntry {
            name,
            path: entry_path.to_string_lossy().to_string(),
            is_dir,
            size: meta.len(),
            modified,
            children,
        };

        if is_dir {
            dirs.push(item);
        } else {
            files.push(item);
        }
    }

    dirs.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    files.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    dirs.extend(files);
    Ok(dirs)
}

#[tauri::command]
pub fn read_dir_tree(path: String, max_depth: Option<usize>) -> Result<Vec<FileEntry>, String> {
    build_tree(Path::new(&path), 0, max_depth.unwrap_or(2))
}

#[tauri::command]
pub fn read_dir_children(path: String) -> Result<Vec<FileEntry>, String> {
    build_tree(Path::new(&path), 0, 0)
}

#[tauri::command]
pub fn list_workspace_files(root: String, max_files: Option<usize>) -> Result<Vec<String>, String> {
    let limit = max_files.unwrap_or(10_000);
    let root_path = PathBuf::from(&root);
    let mut results = Vec::new();

    let walker = WalkBuilder::new(&root_path)
        .hidden(false)
        .git_ignore(true)
        .git_global(true)
        .git_exclude(true)
        .filter_entry(|e| {
            if let Some(name) = e.file_name().to_str() {
                if e.file_type().map(|ft| ft.is_dir()).unwrap_or(false) && should_skip_dir_name(name)
                {
                    return false;
                }
            }
            true
        })
        .build();

    for entry in walker.flatten() {
        if entry.file_type().map(|ft| ft.is_file()).unwrap_or(false) {
            results.push(entry.path().to_string_lossy().to_string());
            if results.len() >= limit {
                break;
            }
        }
    }

    Ok(results)
}

#[tauri::command]
pub fn read_file_content(path: String) -> Result<FileContent, String> {
    let p = Path::new(&path);
    let meta = fs::metadata(p).map_err(|e| format!("Failed to stat {}: {}", path, e))?;
    let modified = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
        .unwrap_or(0);

    let bytes = fs::read(p).map_err(|e| format!("Failed to read {}: {}", path, e))?;

    // Check first 8KB for null bytes to detect binary files
    let sample_len = bytes.len().min(8192);
    let is_binary = bytes[..sample_len].contains(&0);

    if is_binary {
        return Ok(FileContent {
            path,
            content: String::new(),
            is_binary: true,
            line_ending: "LF".to_string(),
            size: meta.len(),
            modified,
        });
    }

    let content = String::from_utf8_lossy(&bytes).to_string();
    let line_ending = if content.contains("\r\n") {
        "CRLF".to_string()
    } else {
        "LF".to_string()
    };

    Ok(FileContent {
        path,
        content,
        is_binary: false,
        line_ending,
        size: meta.len(),
        modified,
    })
}

#[tauri::command]
pub fn read_file_base64(path: String) -> Result<String, String> {
    let bytes = fs::read(&path).map_err(|e| format!("Failed to read {}: {}", path, e))?;
    let ext = Path::new(&path)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();
    let mime = match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "ico" => "image/x-icon",
        "bmp" => "image/bmp",
        _ => "application/octet-stream",
    };
    Ok(format!("data:{};base64,{}", mime, BASE64.encode(bytes)))
}

#[tauri::command]
pub fn write_file_content(path: String, content: String) -> Result<(), String> {
    if let Some(parent) = Path::new(&path).parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create parent dir: {}", e))?;
    }
    fs::write(&path, content.as_bytes()).map_err(|e| format!("Failed to write {}: {}", path, e))
}

#[tauri::command]
pub fn create_file(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if p.exists() {
        return Err(format!("Path already exists: {}", path));
    }
    if let Some(parent) = p.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create parent dir: {}", e))?;
    }
    fs::write(p, b"").map_err(|e| format!("Failed to create file {}: {}", path, e))
}

#[tauri::command]
pub fn create_dir(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if p.exists() {
        return Err(format!("Directory already exists: {}", path));
    }
    fs::create_dir_all(p).map_err(|e| format!("Failed to create dir {}: {}", path, e))
}

#[tauri::command]
pub fn rename_entry(old_path: String, new_path: String) -> Result<(), String> {
    fs::rename(&old_path, &new_path)
        .map_err(|e| format!("Failed to rename {} to {}: {}", old_path, new_path, e))
}

#[tauri::command]
pub fn delete_entry(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if p.is_dir() {
        fs::remove_dir_all(p).map_err(|e| format!("Failed to delete dir {}: {}", path, e))
    } else {
        fs::remove_file(p).map_err(|e| format!("Failed to delete file {}: {}", path, e))
    }
}

#[tauri::command]
pub fn watch_workspace(
    app: AppHandle,
    state: State<'_, WatcherState>,
    root: String,
) -> Result<(), String> {
    let mut guard = state.watcher.lock().map_err(|e| e.to_string())?;
    *guard = None;

    let app_handle = app.clone();
    let mut watcher = notify::recommended_watcher(move |res: Result<Event, notify::Error>| {
        if let Ok(event) = res {
            let paths: Vec<String> = event
                .paths
                .iter()
                .map(|p| p.to_string_lossy().to_string())
                .filter(|p| {
                    !p.contains("\\.git\\")
                        && !p.contains("/.git/")
                        && !p.contains("\\node_modules\\")
                        && !p.contains("/node_modules/")
                        && !p.contains("\\target\\")
                        && !p.contains("/target/")
                })
                .collect();
            if !paths.is_empty() {
                let _ = app_handle.emit("fs-changed", paths);
            }
        }
    })
    .map_err(|e| format!("Failed to create file watcher: {}", e))?;

    watcher
        .watch(Path::new(&root), RecursiveMode::Recursive)
        .map_err(|e| format!("Failed to watch {}: {}", root, e))?;

    *guard = Some(watcher);
    Ok(())
}
