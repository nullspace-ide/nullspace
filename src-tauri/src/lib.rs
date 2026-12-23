mod agent;
mod fs_ops;
mod git;
mod runner;
mod search;
mod terminal;

use fs_ops::WatcherState;
use terminal::TerminalState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .manage(WatcherState::default())
        .manage(TerminalState::default())
        .invoke_handler(tauri::generate_handler![
            // Filesystem
            fs_ops::read_dir_tree,
            fs_ops::read_dir_children,
            fs_ops::list_workspace_files,
            fs_ops::read_file_content,
            fs_ops::read_file_base64,
            fs_ops::write_file_content,
            fs_ops::create_file,
            fs_ops::create_dir,
            fs_ops::rename_entry,
            fs_ops::delete_entry,
            fs_ops::watch_workspace,
            // Workspace Search & Replace
            search::search_workspace,
            search::replace_in_files,
            // Git
            git::git_status,
            git::git_diff,
            git::git_stage,
            git::git_unstage,
            git::git_discard,
            git::git_commit,
            git::git_branches,
            git::git_checkout,
            git::git_log,
            git::git_init,
            // Integrated PTY Terminal
            terminal::create_terminal,
            terminal::write_terminal,
            terminal::resize_terminal,
            terminal::close_terminal,
            // Runner & Config
            runner::load_app_config,
            runner::save_app_config,
            runner::get_system_info,
            runner::run_command_task,
            // Local AI Agent Harness (Ollama / OpenAI-compatible + Web Search)
            agent::agent_list_models,
            agent::agent_chat,
            agent::agent_web_search,
            agent::agent_fetch_url,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Nullspace");
}
