---
type: "mcp-server"
title: "Sonar Web Search MCP"
description: "Node.js ESM stdio MCP server exposing sonar_search, sonar_research, sonar_fact_check, and sonar_list_models across Sonar Pro and any realtime web-grounded OpenAI-compatible model."
tags:
  - "mcp"
  - "web-search"
  - "sonar-pro"
  - "sonar-deep-research"
  - "sap-aic-openai-proxy"
  - "openai-compatible"
status: "stable"
generated:
  by: "antigravity/1.0"
  at: "2026-11-28T14:42:00Z"
sources:
  - id: "readme"
    resource: "../README.md"
  - id: "agents"
    resource: "../AGENTS.md"
  - id: "package-json"
    resource: "../package.json"
---

# Sonar Web Search MCP

`sonar-web-search-mcp` is a Node.js (`>=20`, ESM) Model Context Protocol stdio server targeting the local [sap-aic-openai-proxy](../../sap-aic-openai-proxy/README.md) or any OpenAI-compatible gateway exposing realtime web-grounded models.

## Exposed MCP Tools (`src/server.mjs`)

- **`sonar_search`** (default `sonar-pro`, per-call `model` override): Live web search with `focus`, optional `search_context_size`, `recency`, `include_domains`, and `exclude_domains`.
- **`sonar_research`** (default `sonar-deep-research`, per-call `model` override): Multi-source synthesis (`standard` or `comprehensive` depth).
- **`sonar_fact_check`** (default `sonar`, per-call `model` override): Claim verification returning a normalized `verdict` (`supported`, `contradicted`, `mixed`, `unverified`) and citations.
- **`sonar_list_models`**: Inspects `/v1/models` on the configured gateway to surface available realtime web models.

## Citation Extraction & Verification

- **`src/citations.mjs`** merges Perplexity `citations`/`search_results`, OpenAI/OpenRouter `url_citation` annotations (including snippet `content`), Gemini `groundingMetadata.groundingChunks`, Markdown links, reference definitions, and bare URLs.
- **Tests:** `npm test` (`node --test test/*.test.mjs`) verifies generic and Sonar config normalization, multi-provider citation extraction, all four MCP tools over loopback HTTP mocks, and live stdio transport without writing to `stdout`.
