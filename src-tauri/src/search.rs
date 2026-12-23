use ignore::WalkBuilder;
use regex::RegexBuilder;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchMatch {
    pub line_number: usize,
    pub column: usize,
    pub length: usize,
    pub line_text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchFileResult {
    pub path: String,
    pub relative_path: String,
    pub matches: Vec<SearchMatch>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchOptions {
    pub root: String,
    pub query: String,
    pub case_sensitive: bool,
    pub whole_word: bool,
    pub use_regex: bool,
    pub include_pattern: Option<String>,
    pub exclude_pattern: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReplaceResult {
    pub files_modified: usize,
    pub replacements_made: usize,
}

fn build_regex(query: &str, case_sensitive: bool, whole_word: bool, use_regex: bool) -> Result<regex::Regex, String> {
    let mut pattern = if use_regex {
        query.to_string()
    } else {
        regex::escape(query)
    };
    if whole_word {
        pattern = format!(r"\b{}\b", pattern);
    }
    RegexBuilder::new(&pattern)
        .case_insensitive(!case_sensitive)
        .build()
        .map_err(|e| format!("Invalid search pattern: {}", e))
}

fn matches_simple_glob(rel_path: &str, pattern: &str) -> bool {
    let normalized = rel_path.replace('\\', "/").to_lowercase();
    for part in pattern.split(',').map(|s| s.trim().to_lowercase()).filter(|s| !s.is_empty()) {
        if let Some(ext) = part.strip_prefix("*.") {
            if normalized.ends_with(&format!(".{}", ext)) {
                return true;
            }
        } else if normalized.contains(&part.replace('*', "")) {
            return true;
        }
    }
    false
}

#[tauri::command]
pub fn search_workspace(options: SearchOptions) -> Result<Vec<SearchFileResult>, String> {
    if options.query.is_empty() {
        return Ok(Vec::new());
    }

    let re = build_regex(
        &options.query,
        options.case_sensitive,
        options.whole_word,
        options.use_regex,
    )?;

    let root_path = PathBuf::from(&options.root);
    let mut file_results = Vec::new();
    let mut total_matches = 0usize;
    const MAX_TOTAL_MATCHES: usize = 2000;

    let walker = WalkBuilder::new(&root_path)
        .hidden(false)
        .git_ignore(true)
        .git_global(true)
        .git_exclude(true)
        .filter_entry(|e| {
            if let Some(name) = e.file_name().to_str() {
                if e.file_type().map(|ft| ft.is_dir()).unwrap_or(false)
                    && matches!(name, "node_modules" | ".git" | "target" | "dist" | "__pycache__")
                {
                    return false;
                }
            }
            true
        })
        .build();

    for entry in walker.flatten() {
        if total_matches >= MAX_TOTAL_MATCHES {
            break;
        }
        if !entry.file_type().map(|ft| ft.is_file()).unwrap_or(false) {
            continue;
        }

        let path = entry.path();
        if let Ok(meta) = entry.metadata() {
            if meta.len() > 2 * 1024 * 1024 {
                continue;
            }
        }

        let rel = path
            .strip_prefix(&root_path)
            .unwrap_or(path)
            .to_string_lossy()
            .replace('\\', "/");

        if let Some(ref inc) = options.include_pattern {
            if !inc.trim().is_empty() && !matches_simple_glob(&rel, inc) {
                continue;
            }
        }
        if let Some(ref exc) = options.exclude_pattern {
            if !exc.trim().is_empty() && matches_simple_glob(&rel, exc) {
                continue;
            }
        }

        let bytes = match fs::read(path) {
            Ok(b) => b,
            Err(_) => continue,
        };
        if bytes[..bytes.len().min(4096)].contains(&0) {
            continue;
        }
        let text = match String::from_utf8(bytes) {
            Ok(s) => s,
            Err(_) => continue,
        };

        let mut matches = Vec::new();
        for (idx, line) in text.lines().enumerate() {
            for m in re.find_iter(line) {
                let col = line[..m.start()].chars().count() + 1;
                let len = m.as_str().chars().count();
                matches.push(SearchMatch {
                    line_number: idx + 1,
                    column: col,
                    length: len,
                    line_text: line.chars().take(300).collect(),
                });
                total_matches += 1;
                if total_matches >= MAX_TOTAL_MATCHES {
                    break;
                }
            }
            if total_matches >= MAX_TOTAL_MATCHES {
                break;
            }
        }

        if !matches.is_empty() {
            file_results.push(SearchFileResult {
                path: path.to_string_lossy().to_string(),
                relative_path: rel,
                matches,
            });
        }
    }

    Ok(file_results)
}

#[tauri::command]
pub fn replace_in_files(
    options: SearchOptions,
    replacement: String,
    target_files: Option<Vec<String>>,
) -> Result<ReplaceResult, String> {
    if options.query.is_empty() {
        return Ok(ReplaceResult {
            files_modified: 0,
            replacements_made: 0,
        });
    }

    let re = build_regex(
        &options.query,
        options.case_sensitive,
        options.whole_word,
        options.use_regex,
    )?;

    let files = match target_files {
        Some(f) if !f.is_empty() => f,
        _ => search_workspace(options)?
            .into_iter()
            .map(|r| r.path)
            .collect(),
    };

    let mut files_modified = 0;
    let mut replacements_made = 0;

    for file_path in files {
        let content = match fs::read_to_string(&file_path) {
            Ok(c) => c,
            Err(_) => continue,
        };
        let count = re.find_iter(&content).count();
        if count > 0 {
            let replaced = re.replace_all(&content, replacement.as_str()).to_string();
            fs::write(&file_path, replaced)
                .map_err(|e| format!("Failed to write {}: {}", file_path, e))?;
            files_modified += 1;
            replacements_made += count;
        }
    }

    Ok(ReplaceResult {
        files_modified,
        replacements_made,
    })
}
