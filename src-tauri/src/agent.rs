use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalModelInfo {
    pub id: String,
    pub name: String,
    pub size: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentChatRequest {
    pub provider: String, // "ollama" | "openai"
    pub base_url: String,
    pub model: String,
    pub api_key: Option<String>,
    pub temperature: Option<f32>,
    pub messages: Vec<Value>,
    pub tools: Vec<Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentToolCallPayload {
    pub id: String,
    pub name: String,
    pub arguments: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentChatResponse {
    pub content: String,
    pub tool_calls: Vec<AgentToolCallPayload>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WebSearchResultItem {
    pub title: String,
    pub url: String,
    pub snippet: String,
}

fn build_client(timeout_secs: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(timeout_secs))
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) NullspaceIDE/0.1")
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {}", e))
}

fn decode_html_entities(input: &str) -> String {
    input
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&#x27;", "'")
        .replace("&nbsp;", " ")
}

fn strip_html_tags(input: &str) -> String {
    let re_script = Regex::new(r"(?is)<(script|style|noscript)[^>]*>.*?</(script|style|noscript)>").unwrap();
    let no_script = re_script.replace_all(input, " ");
    let re_tags = Regex::new(r"(?s)<[^>]+>").unwrap();
    let stripped = re_tags.replace_all(&no_script, " ");
    let decoded = decode_html_entities(&stripped);
    let re_ws = Regex::new(r"\s+").unwrap();
    re_ws.replace_all(&decoded, " ").trim().to_string()
}

fn percent_encode(input: &str) -> String {
    let mut out = String::new();
    for b in input.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            b' ' => out.push('+'),
            _ => out.push_str(&format!("%{:02X}", b)),
        }
    }
    out
}

#[tauri::command]
pub async fn agent_list_models(
    provider: String,
    base_url: String,
    api_key: Option<String>,
) -> Result<Vec<LocalModelInfo>, String> {
    let client = build_client(12)?;
    let trimmed = base_url.trim_end_matches('/');

    if provider == "ollama" {
        let url = format!("{}/api/tags", trimmed);
        let resp = client
            .get(&url)
            .send()
            .await
            .map_err(|e| format!("Could not reach Ollama at {}: {}", trimmed, e))?;

        if !resp.status().is_success() {
            return Err(format!("Ollama returned HTTP {}", resp.status()));
        }

        let body: Value = resp
            .json()
            .await
            .map_err(|e| format!("Invalid JSON from Ollama: {}", e))?;

        let models = body
            .get("models")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|item| {
                        let name = item.get("name")?.as_str()?.to_string();
                        let size = item.get("size").and_then(|s| s.as_u64());
                        Some(LocalModelInfo {
                            id: name.clone(),
                            name,
                            size,
                        })
                    })
                    .collect()
            })
            .unwrap_or_default();

        Ok(models)
    } else {
        let url = format!("{}/models", trimmed);
        let mut req = client.get(&url);
        if let Some(key) = api_key {
            if !key.trim().is_empty() {
                req = req.bearer_auth(key.trim());
            }
        }
        let resp = req
            .send()
            .await
            .map_err(|e| format!("Could not reach local API at {}: {}", trimmed, e))?;

        if !resp.status().is_success() {
            return Err(format!("Server returned HTTP {}", resp.status()));
        }

        let body: Value = resp
            .json()
            .await
            .map_err(|e| format!("Invalid JSON from server: {}", e))?;

        let models = body
            .get("data")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|item| {
                        let id = item.get("id")?.as_str()?.to_string();
                        Some(LocalModelInfo {
                            id: id.clone(),
                            name: id,
                            size: None,
                        })
                    })
                    .collect()
            })
            .unwrap_or_default();

        Ok(models)
    }
}

#[tauri::command]
pub async fn agent_chat(request: AgentChatRequest) -> Result<AgentChatResponse, String> {
    let client = build_client(300)?;
    let trimmed = request.base_url.trim_end_matches('/');

    if request.provider == "ollama" {
        let url = format!("{}/api/chat", trimmed);
        let mut payload = json!({
            "model": request.model,
            "messages": request.messages,
            "stream": false,
            "options": {
                "temperature": request.temperature.unwrap_or(0.2)
            }
        });
        if !request.tools.is_empty() {
            payload["tools"] = Value::Array(request.tools.clone());
        }

        let resp = client
            .post(&url)
            .json(&payload)
            .send()
            .await
            .map_err(|e| format!("Ollama request failed: {}", e))?;

        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();

        // If the model does not support native Ollama tool calling, retry without `tools`
        // so the prompt-based fallback tool parser in the frontend still works seamlessly!
        if !status.is_success() && text.to_lowercase().contains("does not support tools") {
            let fallback_payload = json!({
                "model": request.model,
                "messages": request.messages,
                "stream": false,
                "options": {
                    "temperature": request.temperature.unwrap_or(0.2)
                }
            });
            let retry = client
                .post(&url)
                .json(&fallback_payload)
                .send()
                .await
                .map_err(|e| format!("Ollama fallback request failed: {}", e))?;
            if !retry.status().is_success() {
                let err_txt = retry.text().await.unwrap_or_default();
                return Err(format!("Ollama error: {}", err_txt));
            }
            let body: Value = retry.json().await.map_err(|e| e.to_string())?;
            let content = body
                .pointer("/message/content")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            return Ok(AgentChatResponse {
                content,
                tool_calls: Vec::new(),
            });
        }

        if !status.is_success() {
            return Err(format!("Ollama HTTP {}: {}", status, text));
        }

        let body: Value =
            serde_json::from_str(&text).map_err(|e| format!("Invalid JSON from Ollama: {}", e))?;

        let content = body
            .pointer("/message/content")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();

        let tool_calls = body
            .pointer("/message/tool_calls")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .enumerate()
                    .filter_map(|(i, tc)| {
                        let func = tc.get("function")?;
                        let name = func.get("name")?.as_str()?.to_string();
                        let raw_args = func.get("arguments").cloned().unwrap_or(json!({}));
                        let arguments = match raw_args {
                            Value::String(s) => serde_json::from_str(&s).unwrap_or(json!({})),
                            other => other,
                        };
                        let id = tc
                            .get("id")
                            .and_then(|v| v.as_str())
                            .map(|s| s.to_string())
                            .unwrap_or_else(|| format!("call_{}_{}", i, uuid::Uuid::new_v4()));
                        Some(AgentToolCallPayload { id, name, arguments })
                    })
                    .collect()
            })
            .unwrap_or_default();

        Ok(AgentChatResponse {
            content,
            tool_calls,
        })
    } else {
        // OpenAI-compatible local server (LM Studio, llama.cpp, vLLM, etc.)
        let url = format!("{}/chat/completions", trimmed);
        let mut payload = json!({
            "model": request.model,
            "messages": request.messages,
            "temperature": request.temperature.unwrap_or(0.2),
            "stream": false
        });
        if !request.tools.is_empty() {
            payload["tools"] = Value::Array(request.tools.clone());
        }

        let mut req = client.post(&url).json(&payload);
        if let Some(key) = request.api_key {
            if !key.trim().is_empty() {
                req = req.bearer_auth(key.trim());
            }
        }

        let resp = req
            .send()
            .await
            .map_err(|e| format!("Local LLM request failed: {}", e))?;

        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            return Err(format!("Server HTTP {}: {}", status, text));
        }

        let body: Value =
            serde_json::from_str(&text).map_err(|e| format!("Invalid JSON response: {}", e))?;

        let msg = body
            .pointer("/choices/0/message")
            .cloned()
            .unwrap_or(json!({}));

        let content = msg
            .get("content")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();

        let tool_calls = msg
            .get("tool_calls")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .enumerate()
                    .filter_map(|(i, tc)| {
                        let func = tc.get("function")?;
                        let name = func.get("name")?.as_str()?.to_string();
                        let raw_args = func.get("arguments").cloned().unwrap_or(json!({}));
                        let arguments = match raw_args {
                            Value::String(s) => serde_json::from_str(&s).unwrap_or(json!({})),
                            other => other,
                        };
                        let id = tc
                            .get("id")
                            .and_then(|v| v.as_str())
                            .map(|s| s.to_string())
                            .unwrap_or_else(|| format!("call_{}_{}", i, uuid::Uuid::new_v4()));
                        Some(AgentToolCallPayload { id, name, arguments })
                    })
                    .collect()
            })
            .unwrap_or_default();

        Ok(AgentChatResponse {
            content,
            tool_calls,
        })
    }
}

#[tauri::command]
pub async fn agent_web_search(
    query: String,
    max_results: Option<usize>,
) -> Result<Vec<WebSearchResultItem>, String> {
    let limit = max_results.unwrap_or(6).min(12);
    let client = build_client(20)?;
    let encoded = percent_encode(&query);
    let url = format!("https://html.duckduckgo.com/html/?q={}", encoded);

    let resp = client
        .get(&url)
        .header("Accept", "text/html,application/xhtml+xml")
        .header("Accept-Language", "en-US,en;q=0.9")
        .send()
        .await
        .map_err(|e| format!("Web search request failed: {}", e))?;

    let html = resp
        .text()
        .await
        .map_err(|e| format!("Failed to read search results: {}", e))?;

    let link_re = Regex::new(
        r#"(?is)<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>"#,
    )
    .unwrap();
    let snippet_re = Regex::new(
        r#"(?is)<a[^>]*class="result__snippet"[^>]*>(.*?)</a>|<div[^>]*class="result__snippet"[^>]*>(.*?)</div>"#,
    )
    .unwrap();

    let snippets: Vec<String> = snippet_re
        .captures_iter(&html)
        .map(|cap| {
            let raw = cap.get(1).or_else(|| cap.get(2)).map(|m| m.as_str()).unwrap_or("");
            strip_html_tags(raw)
        })
        .collect();

    let mut results = Vec::new();
    for (idx, cap) in link_re.captures_iter(&html).enumerate() {
        if results.len() >= limit {
            break;
        }
        let raw_href = decode_html_entities(&cap[1]);
        let title = strip_html_tags(&cap[2]);

        // Unwrap DuckDuckGo uddg redirect URLs if present
        let clean_url = if let Some(pos) = raw_href.find("uddg=") {
            let sub = &raw_href[pos + 5..];
            let end = sub.find('&').unwrap_or(sub.len());
            url_decode(&sub[..end])
        } else if raw_href.starts_with("//") {
            format!("https:{}", raw_href)
        } else {
            raw_href
        };

        let snippet = snippets.get(idx).cloned().unwrap_or_default();
        if !title.is_empty() && !clean_url.is_empty() {
            results.push(WebSearchResultItem {
                title,
                url: clean_url,
                snippet,
            });
        }
    }

    Ok(results)
}

fn url_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex_str) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex_str, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        } else if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

#[tauri::command]
pub async fn agent_fetch_url(url: String, max_chars: Option<usize>) -> Result<String, String> {
    let limit = max_chars.unwrap_or(12000).min(40000);
    let client = build_client(20)?;
    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch {}: {}", url, e))?;

    if !resp.status().is_success() {
        return Err(format!("HTTP {} fetching {}", resp.status(), url));
    }

    let content_type = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_lowercase();

    let body = resp
        .text()
        .await
        .map_err(|e| format!("Failed to read response body: {}", e))?;

    let cleaned = if content_type.contains("html") || body.trim_start().starts_with('<') {
        strip_html_tags(&body)
    } else {
        body
    };

    let truncated: String = cleaned.chars().take(limit).collect();
    Ok(truncated)
}
