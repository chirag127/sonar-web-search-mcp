#!/usr/bin/env node
/**
 * Stdio entrypoint for sonar-web-search-mcp.
 * JSON-RPC traffic uses stdout exclusively; diagnostics go to stderr.
 */

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createSonarMcpServer } from '../src/server.mjs';
import { loadConfig } from '../src/config.mjs';

const config = loadConfig();
const server = createSonarMcpServer({ config });
const transport = new StdioServerTransport();

const shutdown = async () => {
  try {
    await server.close();
  } catch (error) {
    process.stderr.write(`[sonar-web-search-mcp] close error: ${error?.message || error}\n`);
  }
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await server.connect(transport);
process.stderr.write(`[sonar-web-search-mcp] stdio ready -> ${config.baseUrl} (search=${config.searchModel})\n`);
