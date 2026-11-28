# sonar-web-search-mcp — Agent Guide

## Scope & Architecture

- Node.js (`>=20`, ESM `.mjs`) stdio MCP server located at `repos/own/public/cli-tools/sonar-web-search-mcp`.
- Calls `sap-aic-openai-proxy` (`http://127.0.0.1:8787/v1/chat/completions` by default) using `sonar-pro`, `sonar-deep-research`, and `sonar`.
- Never write non-JSON-RPC logs to `stdout`; all diagnostics belong on `stderr`.
- Run `npm test` for offline unit tests and in-memory/stdio MCP integration checks. Live proxy/upstream calls require explicit user approval.

## OKF

Repository-local knowledge bundle: [okf/index.md](okf/index.md).
