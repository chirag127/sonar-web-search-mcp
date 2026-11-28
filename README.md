# sonar-web-search-mcp

MCP (`Model Context Protocol`) stdio server for live web search, deep research, and fact-checking powered by Perplexity **Sonar Pro**, **Sonar Deep Research**, and **Sonar** through [sap-aic-openai-proxy](https://github.com/chirag127/sap-aic-openai-proxy).

## Features

- **`sonar_search`** (`sonar-pro`): Live web search with configurable `focus` (`detailed`, `concise`, `sources_only`), `recency` (`hour`, `day`, `week`, `month`, `year`), `include_domains`, `exclude_domains`, and deduplicated source citations.
- **`sonar_research`** (`sonar-deep-research`): Multi-source research synthesis (`standard` or `comprehensive` depth) with inline citations and source list.
- **`sonar_fact_check`** (`sonar`): Low-latency claim verification returning a normalized verdict (`supported`, `contradicted`, `mixed`, `unverified`) and supporting URLs.
- **Structured & readable output:** Every tool returns both clean Markdown text (with `## Sources`) and `structuredContent` matching Zod `outputSchema`.
- **Stdout hygiene:** JSON-RPC uses `stdout` exclusively; startup diagnostics are written to `stderr`.

## Configuration

| Variable | Default | Description |
| :--- | :--- | :--- |
| `SAP_PROXY_BASE_URL` | `http://127.0.0.1:8787` | Base URL of `sap-aic-openai-proxy` (trailing `/` or `/v1` handled automatically) |
| `SAP_PROXY_API_KEY` | _(unset)_ | Optional Bearer token if `PROXY_API_KEY` is enabled on the proxy |
| `SONAR_SEARCH_MODEL` | `sonar-pro` | Model ID for `sonar_search` |
| `SONAR_RESEARCH_MODEL` | `sonar-deep-research` | Model ID for `sonar_research` |
| `SONAR_FACT_CHECK_MODEL` | `sonar` | Model ID for `sonar_fact_check` |
| `SONAR_TIMEOUT_MS` | `90000` | Request timeout for `sonar_search` and `sonar_fact_check` |
| `SONAR_RESEARCH_TIMEOUT_MS` | `180000` | Request timeout for `sonar_research` |
| `SONAR_MAX_TOKENS` | `2048` | Default `max_tokens` for `sonar_search` |
| `SONAR_RESEARCH_MAX_TOKENS` | `4096` | Default `max_tokens` for `sonar_research` |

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
