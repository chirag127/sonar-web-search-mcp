---
type: "mcp-server"
title: "Sonar Web Search MCP"
description: "Node.js ESM stdio MCP server exposing only sonar_search and bounded sonar_research using sonar-pro exclusively."
tags:
  - "mcp"
  - "web-search"
  - "sonar-pro"
  - "sap-aic-openai-proxy"
  - "openai-compatible"
status: "stable"
generated:
  by: "claude-code/gpt-6-astra"
  at: "2026-11-29T00:00:00Z"
sources:
  - id: "readme"
    resource: "../README.md"
    title: "Repository README"
  - id: "server"
    resource: "../src/server.mjs"
    title: "MCP tool definitions"
  - id: "client"
    resource: "../src/client.mjs"
    title: "Bounded research client"
  - id: "citations"
    resource: "../src/citations.mjs"
    title: "Citation extraction"
  - id: "tests"
    resource: "../test/citation-indexes.test.mjs"
    title: "Citation index regression tests"
  - id: "claude-mcp"
    resource: "https://code.claude.com/docs/en/mcp"
    title: "Official Claude Code MCP configuration"
---

# Sonar Web Search MCP

This stdio server exposes only `sonar_search` and `sonar_research`, routed exclusively to `sonar-pro` through an OpenAI-compatible gateway. Other-model MCP overrides are rejected; direct client overrides cannot change routing.[^server][^client]

## Research bounds

Standard research makes two evidence requests and one synthesis request; comprehensive research makes four evidence requests and one synthesis request. There are no retries or alternative-model fallbacks. A whole-operation timeout and cancellation stop research. Non-cancellation failures produce partial results if evidence remains; total evidence failure is an error. Usage sums successful responses, and token caps apply per request.[^client]

## Citations

Structured sources use provider metadata only, not generated prose URLs. Explicit citation arrays preserve duplicate URL slots and gaps from invalid URLs so later numbered markers do not shift. Each research step retains response-local numbering. Provider-reported metadata is not independently verified retrieval.[^citations][^client][^tests]

## Registration

Claude Code supports local-scope stdio registration through `claude mcp add --scope local --transport stdio`; `claude mcp get` inspects the named server. Registration and a successful stdio connection do not prove upstream inference works.[^claude-mcp]

[^readme]: Repository README.
[^server]: MCP tool definitions.
[^client]: Client request routing and research orchestration.
[^citations]: Citation extraction implementation.
[^tests]: Offline citation regression tests.
[^claude-mcp]: Official Claude Code MCP documentation.
