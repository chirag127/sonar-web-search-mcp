/**
 * MCP server definition registering `sonar_search`, `sonar_research`, and `sonar_fact_check`.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { createSonarClient, formatMarkdownResult } from './client.mjs';
import { loadConfig } from './config.mjs';

const SourceSchema = z.object({
  index: z.number().int().positive(),
  url: z.string(),
  title: z.string().optional(),
  snippet: z.string().optional(),
  date: z.string().optional(),
});

const UsageSchema = z.object({
  prompt_tokens: z.number().int().nonnegative(),
  completion_tokens: z.number().int().nonnegative(),
  total_tokens: z.number().int().nonnegative(),
}).optional();

const SearchOutputSchema = z.object({
  model: z.string(),
  answer: z.string(),
  sources: z.array(SourceSchema),
  usage: UsageSchema,
});

const FactCheckOutputSchema = SearchOutputSchema.extend({
  verdict: z.enum(['supported', 'contradicted', 'mixed', 'unverified']),
});

const FilterFields = {
  recency: z.enum(['hour', 'day', 'week', 'month', 'year']).optional()
    .describe('Restrict search freshness to recent content.'),
  include_domains: z.array(z.string().min(1)).max(20).optional()
    .describe('Optional allowlist of domains to prioritize or restrict search to (e.g. ["nodejs.org", "github.com"]).'),
  exclude_domains: z.array(z.string().min(1)).max(20).optional()
    .describe('Optional denylist of domains to exclude from results and citations.'),
};

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
};

function toolErrorResult(error) {
  return {
    isError: true,
    content: [{ type: 'text', text: error?.message || String(error) }],
  };
}

/**
 * Construct an initialized `McpServer` wired to `sap-aic-openai-proxy`.
 */
export function createSonarMcpServer({
  config = loadConfig(),
  client = createSonarClient(config),
  version = '1.0.0',
} = {}) {
  const server = new McpServer({
    name: 'sonar-web-search-mcp',
    version,
  });

  server.registerTool(
    'sonar_search',
    {
      title: 'Sonar Pro Web Search',
      description: 'Search the live web using Perplexity Sonar Pro via sap-aic-openai-proxy, returning a grounded answer and deduplicated source URLs.',
      inputSchema: z.object({
        query: z.string().min(1).describe('Search query or question to answer using live web results.'),
        focus: z.enum(['detailed', 'concise', 'sources_only']).default('detailed')
          .describe('Response density: detailed answer, concise bullets, or sources_only list.'),
        ...FilterFields,
        max_tokens: z.number().int().min(128).max(8192).optional()
          .describe('Optional completion token cap.'),
        temperature: z.number().min(0).max(1).optional()
          .describe('Sampling temperature (default 0.2).'),
      }),
      outputSchema: SearchOutputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const result = await client.search(args, { signal: extra?.signal });
        const structuredContent = {
          model: result.model,
          answer: result.answer,
          sources: result.sources,
          ...(result.usage ? { usage: result.usage } : {}),
        };
        return {
          content: [{ type: 'text', text: formatMarkdownResult(result) }],
          structuredContent,
        };
      } catch (error) {
        return toolErrorResult(error);
      }
    },
  );

  server.registerTool(
    'sonar_research',
    {
      title: 'Sonar Deep Research',
      description: 'Run multi-source web research synthesis using Perplexity Sonar Deep Research via sap-aic-openai-proxy.',
      inputSchema: z.object({
        query: z.string().min(1).describe('Complex topic or comparative question requiring deep multi-source synthesis.'),
        depth: z.enum(['standard', 'comprehensive']).default('standard')
          .describe('Research depth: standard report or exhaustive comparative synthesis.'),
        ...FilterFields,
        max_tokens: z.number().int().min(256).max(16384).optional()
          .describe('Optional completion token cap.'),
      }),
      outputSchema: SearchOutputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const result = await client.research(args, { signal: extra?.signal });
        const structuredContent = {
          model: result.model,
          answer: result.answer,
          sources: result.sources,
          ...(result.usage ? { usage: result.usage } : {}),
        };
        return {
          content: [{ type: 'text', text: formatMarkdownResult(result) }],
          structuredContent,
        };
      } catch (error) {
        return toolErrorResult(error);
      }
    },
  );

  server.registerTool(
    'sonar_fact_check',
    {
      title: 'Sonar Fact Check',
      description: 'Verify a factual or technical claim against live web sources using Perplexity Sonar via sap-aic-openai-proxy, returning a verdict and citations.',
      inputSchema: z.object({
        claim: z.string().min(1).describe('Statement or factual claim to verify.'),
        context: z.string().optional().describe('Optional disambiguating context (version, product, date, ecosystem).'),
        ...FilterFields,
        max_tokens: z.number().int().min(128).max(4096).optional()
          .describe('Optional completion token cap.'),
      }),
      outputSchema: FactCheckOutputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const result = await client.factCheck(args, { signal: extra?.signal });
        const structuredContent = {
          model: result.model,
          verdict: result.verdict,
          answer: result.answer,
          sources: result.sources,
          ...(result.usage ? { usage: result.usage } : {}),
        };
        return {
          content: [{ type: 'text', text: formatMarkdownResult(result) }],
          structuredContent,
        };
      } catch (error) {
        return toolErrorResult(error);
      }
    },
  );

  return server;
}
