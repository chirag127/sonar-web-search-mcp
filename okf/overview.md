---
type: "mcp-server"
title: "Sonar Web Search MCP"
description: "Node.js ESM stdio MCP server exposing sonar_search, sonar_research, and sonar_fact_check over sap-aic-openai-proxy."
tags:
  - "mcp"
  - "web-search"
  - "sonar-pro"
  - "sonar-deep-research"
  - "sap-aic-openai-proxy"
status: "stable"
generated:
  by: "antigravity/1.0"
  at: "2026-11-28T14:20:00Z"
sources:
  - id: "readme"
    resource: "../README.md"
  - id: "agents"
    resource: "../AGENTS.md"
  - id: "package-json"
    resource: "../package.json"
---

# Sonar Web Search MCP

`sonar-web-search-mcp` is a Node.js (`>=20`, ESM) Model Context Protocol stdio server targeting the local [sap-aic-openai-proxy](../../sap-aic-openai-proxy/README.md) OpenAI-compatible `/v1/chat/completions` endpoint.

## Exposed MCP Tools (`src/server.mjs`)

- **`sonar_search`** (`sonar-pro`): Live web search with `focus` (`detailed`, `concise`, `sources_only`), `recency`, `include_domains`, and `exclude_domains`.
- **`sonar_research`** (`sonar-deep-research`): Multi-source synthesis (`standard` or `comprehensive` depth).
- **`sonar_fact_check`** (`sonar`): Claim verification returning a normalized `verdict` (`supported`, `contradicted`, `mixed`, `unverified`) and citations.

## Modules & Verification

- **Config & Client:** `src/config.mjs`, `src/client.mjs`, `src/citations.mjs`, `src/index.mjs`, `bin/sonar-web-search-mcp.mjs`.
- **Tests:** `npm test` (`node --test test/*.test.mjs`) verifies config normalization, citation extraction, all three MCP tools over loopback HTTP mocks, and live stdio transport without writing to `stdout`.
