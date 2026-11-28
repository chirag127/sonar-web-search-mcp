# Changelog

## 2026-11-28

- Generalized `sonar-web-search-mcp` (`src/config.mjs`, `src/citations.mjs`, `src/client.mjs`, `src/server.mjs`) to support any realtime web-grounded OpenAI-compatible model via per-call `model` overrides, `WEB_SEARCH_*` env aliases, optional `web_search_options`, `sonar_list_models`, OpenRouter/OpenAI `url_citation.content` snippets, and Gemini `groundingMetadata.groundingChunks`.
- Initialized `sonar-web-search-mcp` repository, MCP stdio tools (`sonar_search`, `sonar_research`, `sonar_fact_check`), offline loopback/stdio tests, `AGENTS.md`, `README.md`, and repo-local `okf/` bundle.
