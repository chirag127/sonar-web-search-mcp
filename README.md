# sonar-web-search-mcp

MCP stdio server for live web search and bounded multi-step research using **sonar-pro only**, through an OpenAI-compatible proxy. No other-model fallback is used. Legacy model environment variables are ignored; MCP model overrides other than `sonar-pro` are rejected.

## Features

- **`sonar_search`**: One sonar-pro request, with focus and prompt-based freshness/domain preferences.
- **`sonar_research`**: Two parallel evidence requests (standard) or four (comprehensive), or 1–4 custom `sub_questions` with optional `context`, followed by one sonar-pro synthesis; no retries or model fallback. The research timeout covers the whole operation; cancellation/timeouts terminate with an error. Other failures return partial results when evidence remains.
- **`deep_research` MCP prompt**: Built-in prompt for invoking `sonar_research` (`depth: "comprehensive"`) directly from any MCP client.
- Research returns `steps` with response-local citation numbering, `partial`, and `failures`. `max_tokens` caps each request (maximum 16384), not the entire operation. Usage sums successful responses only.
- Structured `sources` contain provider-reported metadata, not independently verified retrieval. Generated prose URLs are not promoted into structured sources. A gateway that strips citation metadata yields empty source arrays.
- Only these two MCP tools are exposed. Other-model MCP overrides are rejected; direct client model overrides and legacy model environment settings cannot change routing.
- **Stdout hygiene:** JSON-RPC uses `stdout` exclusively; startup diagnostics are written to `stderr`.

## Configuration

| Variable | Default | Description |
| :--- | :--- | :--- |
| `WEB_SEARCH_BASE_URL` / `SAP_PROXY_BASE_URL` | `http://127.0.0.1:8787` | Base URL of `sap-aic-openai-proxy` or OpenAI-compatible gateway |
| `WEB_SEARCH_API_KEY` / `SAP_PROXY_API_KEY` | _(unset)_ | Optional Bearer token if gateway auth is required |
| `WEB_SEARCH_TIMEOUT_MS` / `SONAR_TIMEOUT_MS` | `90000` | Request timeout for `sonar_search` |
| `WEB_SEARCH_RESEARCH_TIMEOUT_MS` / `SONAR_RESEARCH_TIMEOUT_MS` | `180000` | Whole-operation timeout for `sonar_research` |
| `WEB_SEARCH_MAX_TOKENS` / `SONAR_MAX_TOKENS` | `2048` | Default `max_tokens` for `sonar_search` |
| `WEB_SEARCH_RESEARCH_MAX_TOKENS` / `SONAR_RESEARCH_MAX_TOKENS` | `4096` | Default `max_tokens` for `sonar_research` |

## Usage

```bash
npm install
npm test
npm start
```

### MCP client config (`stdio`)

```json
{
  "command": "node",
  "args": ["C:/ws/repos/own/public/cli-tools/sonar-web-search-mcp/bin/sonar-web-search-mcp.mjs"],
  "env": {
    "SAP_PROXY_BASE_URL": "http://127.0.0.1:8787"
  }
}
```

<footer class="hire-me">
    <h3>Hire me</h3>
    <p>Chirag Singhal — building free, open APIs and tools.</p>
    <p>
        <a href="mailto:chirag@oriz.in">chirag@oriz.in</a> ·
        <a href="https://github.com/chirag127">GitHub</a> ·
        <a href="https://www.linkedin.com/in/chirag127/">LinkedIn</a> ·
        <a href="https://x.com/singhal127">X</a> ·
        <a href="https://www.youtube.com/@ChiragSinghal127">YouTube</a> ·
        <a href="https://www.instagram.com/chiragsinghal127/">Instagram</a> ·
        <a href="https://www.reddit.com/user/Far_Macaron_9910/">Reddit</a> ·
        <a href="https://buymeacoffee.com/chirag127">Buy me a coffee</a>
    </p>
</footer>
