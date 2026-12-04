#!/usr/bin/env node
/**
 * Stdio entrypoint for sonar-web-search-mcp.
 * JSON-RPC traffic uses stdout exclusively; diagnostics go to stderr.
 */

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createSonarMcpServer } from '../src/server.js';
import { loadConfig } from '../src/config.js';

const config = loadConfig();
const server = createSonarMcpServer({ config });
const transport = new StdioServerTransport();

const shutdown = async (): Promise<void> => {
  try {
    await server.close();
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    process.stderr.write(`[sonar-web-search-mcp] close error: ${msg}\n`);
  }
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await server.connect(transport);
process.stderr.write(`[sonar-web-search-mcp] stdio ready -> ${config.baseUrl} (search=${config.searchModel})\n`);
