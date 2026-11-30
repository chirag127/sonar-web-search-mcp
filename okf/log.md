# Changelog

## 2026-11-29

- Documented the two-tool, sonar-pro-only contract and bounded multi-step research; migrated the bundle index to OKF v0.3.
- Preserved provider citation positions, including duplicate URLs and gaps from invalid entries; added offline regression coverage. All 17 offline tests passed.
- Registered the stdio server in local Claude Code configuration for C:/ws; CLI health check reported Connected. No live inference was performed.
- Workspace OKF check passed (82 checked, 3 missing checkouts skipped, 0 problems). The skill validator could not run because PyYAML is unavailable; no dependencies were installed.

## 2026-11-28

- Generalized `sonar-web-search-mcp` (`src/config.mjs`, `src/citations.mjs`, `src/client.mjs`, `src/server.mjs`) to support any realtime web-grounded OpenAI-compatible model via per-call `model` overrides, `WEB_SEARCH_*` env aliases, optional `web_search_options`, `sonar_list_models`, OpenRouter/OpenAI `url_citation.content` snippets, and Gemini `groundingMetadata.groundingChunks`.
- Initialized `sonar-web-search-mcp` repository, MCP stdio tools (`sonar_search`, `sonar_research`, `sonar_fact_check`), offline loopback/stdio tests, `AGENTS.md`, `README.md`, and repo-local `okf/` bundle.
