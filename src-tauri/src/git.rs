use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitFileStatus {
    pub path: String,
    pub full_path: String,
    pub status: String,
    pub staged: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitStatusSummary {
    pub is_repo: bool,
    pub branch: String,
    pub ahead: i32,
    pub behind: i32,
    pub staged: Vec<GitFileStatus>,
    pub changes: Vec<GitFileStatus>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitDiffPayload {
    pub original: String,
    pub modified: String,
    pub file_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitCommitEntry {
    pub hash: String,
    pub short_hash: String,
    pub message: String,
    pub author: String,
    pub relative_date: String,
}

fn run_git(root: &str, args: &[&str]) -> Result<String, String> {
    let output = Command::new("git")
        .current_dir(root)
        .args(args)
        .output()
        .map_err(|e| format!("Failed to run git: {}", e))?;

    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).to_string())
    } else {
        Err(String::from_utf8_lossy(&output.stderr).trim().to_string())
    }
}

#[tauri::command]
pub fn git_status(root: String) -> Result<GitStatusSummary, String> {
    let check = run_git(&root, &["rev-parse", "--is-inside-work-tree"]);
    if check.is_err() {
        return Ok(GitStatusSummary {
            is_repo: false,
            branch: String::new(),
            ahead: 0,
            behind: 0,
            staged: Vec::new(),
            changes: Vec::new(),
        });
    }

    let branch = run_git(&root, &["rev-parse", "--abbrev-ref", "HEAD"])
        .unwrap_or_else(|_| "main".to_string())
        .trim()
        .to_string();

    let mut ahead = 0;
    let mut behind = 0;
    if let Ok(ab) = run_git(&root, &["rev-list", "--left-right", "--count", "HEAD...@{u}"]) {
        let parts: Vec<&str> = ab.split_whitespace().collect();
        if parts.len() == 2 {
            ahead = parts[0].parse().unwrap_or(0);
            behind = parts[1].parse().unwrap_or(0);
        }
    }

    let porcelain = run_git(&root, &["status", "--porcelain=v1", "-uall"]).unwrap_or_default();
    let mut staged = Vec::new();
    let mut changes = Vec::new();
    let root_path = Path::new(&root);

    for line in porcelain.lines() {
        if line.len() < 4 {
            continue;
        }
        let bytes = line.as_bytes();
        let x = bytes[0] as char;
        let y = bytes[1] as char;
        let raw_path = line[3..].trim().trim_matches('"');
        let rel_path = if let Some((_, new_p)) = raw_path.split_once(" -> ") {
            new_p.to_string()
        } else {
            raw_path.to_string()
        };
        let full_path = root_path.join(&rel_path).to_string_lossy().to_string();

        if x != ' ' && x != '?' {
            staged.push(GitFileStatus {
                path: rel_path.clone(),
                full_path: full_path.clone(),
                status: x.to_string(),
                staged: true,
            });
        }
        if y != ' ' {
            let status = if x == '?' && y == '?' {
                "U".to_string()
            } else {
                y.to_string()
            };
            changes.push(GitFileStatus {
                path: rel_path,
                full_path,
                status,
                staged: false,
            });
        }
    }

    Ok(GitStatusSummary {
        is_repo: true,
        branch,
        ahead,
        behind,
        staged,
        changes,
    })
}

#[tauri::command]
pub fn git_diff(root: String, rel_path: String, staged: bool) -> Result<GitDiffPayload, String> {
    let git_rel = rel_path.replace('\\', "/");
    let original = run_git(&root, &["show", &format!("HEAD:{}", git_rel)]).unwrap_or_default();
    let modified = if staged {
        run_git(&root, &["show", &format!(":{}", git_rel)]).unwrap_or_default()
    } else {
        let full = Path::new(&root).join(&rel_path);
        fs::read_to_string(full).unwrap_or_default()
    };

    Ok(GitDiffPayload {
        original,
        modified,
        file_path: Path::new(&root).join(&rel_path).to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub fn git_stage(root: String, paths: Vec<String>) -> Result<(), String> {
    if paths.is_empty() {
        run_git(&root, &["add", "-A"])?;
    } else {
        let mut args = vec!["add", "--"];
        let refs: Vec<&str> = paths.iter().map(|s| s.as_str()).collect();
        args.extend(refs);
        run_git(&root, &args)?;
    }
    Ok(())
}

#[tauri::command]
pub fn git_unstage(root: String, paths: Vec<String>) -> Result<(), String> {
    if paths.is_empty() {
        run_git(&root, &["reset", "HEAD"])?;
    } else {
        let mut args = vec!["reset", "HEAD", "--"];
        let refs: Vec<&str> = paths.iter().map(|s| s.as_str()).collect();
        args.extend(refs);
        run_git(&root, &args)?;
    }
    Ok(())
}

#[tauri::command]
pub fn git_discard(root: String, rel_path: String) -> Result<(), String> {
    // Try git checkout first; if untracked, delete file
    if run_git(&root, &["checkout", "--", &rel_path]).is_err() {
        let full = Path::new(&root).join(&rel_path);
        if full.exists() {
            if full.is_dir() {
                fs::remove_dir_all(full).map_err(|e| e.to_string())?;
            } else {
                fs::remove_file(full).map_err(|e| e.to_string())?;
            }
        }
    }
    Ok(())
}

#[tauri::command]
pub fn git_commit(root: String, message: String) -> Result<String, String> {
    if message.trim().is_empty() {
        return Err("Commit message cannot be empty".to_string());
    }
    run_git(&root, &["commit", "-m", message.trim()])
}

#[tauri::command]
pub fn git_branches(root: String) -> Result<Vec<String>, String> {
    let out = run_git(&root, &["branch", "--format=%(refname:short)"])?;
    Ok(out
        .lines()
        .map(|l| l.trim().to_string())
        .filter(|l| !l.is_empty())
        .collect())
}

#[tauri::command]
pub fn git_checkout(root: String, branch: String, create_new: bool) -> Result<String, String> {
    if create_new {
        run_git(&root, &["checkout", "-b", branch.trim()])
    } else {
        run_git(&root, &["checkout", branch.trim()])
    }
}

#[tauri::command]
pub fn git_log(root: String, limit: Option<usize>) -> Result<Vec<GitCommitEntry>, String> {
    let lim = format!("-{}", limit.unwrap_or(25));
    let out = run_git(
        &root,
        &["log", &lim, "--pretty=format:%H|%h|%s|%an|%ar"],
    )
    .unwrap_or_default();

    let commits = out
        .lines()
        .filter_map(|line| {
            let parts: Vec<&str> = line.splitn(5, '|').collect();
            if parts.len() == 5 {
                Some(GitCommitEntry {
                    hash: parts[0].to_string(),
                    short_hash: parts[1].to_string(),
                    message: parts[2].to_string(),
                    author: parts[3].to_string(),
                    relative_date: parts[4].to_string(),
                })
            } else {
                None
            }
        })
        .collect();

    Ok(commits)
}

#[tauri::command]
pub fn git_init(root: String) -> Result<String, String> {
    run_git(&root, &["init"])
}
