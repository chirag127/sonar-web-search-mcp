/**
 * MCP server definition registering web-search tools (`sonar_search`,
 * `sonar_research`) for any realtime web-grounded model behind
 * sap-aic-openai-proxy or another OpenAI-compatible gateway.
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

const FilterFields = {
  model: z.literal('sonar-pro').optional()
    .describe('Only sonar-pro is supported; other model overrides are rejected.'),
  search_context_size: z.enum(['low', 'medium', 'high']).optional()
    .describe('Optional web_search_options context depth for OpenAI/OpenRouter search models.'),
  recency: z.enum(['hour', 'day', 'week', 'month', 'year']).optional()
    .describe('Restrict search freshness to recent content.'),
  include_domains: z.array(z.string().min(1)).max(20).optional()
    .describe('Optional allowlist of domains to prioritize or restrict search to (e.g. ["nodejs.org", "github.com"]).'),
  exclude_domains: z.array(z.string().min(1)).max(20).optional()
    .describe('Optional denylist of domains to exclude from results and citations.'),
  urls: z.array(z.string().url()).max(24).optional()
    .describe('Optional batch of up to 24 http/https URLs to fetch in parallel inside this single call and include as grounded context (replaces multiple separate page-fetch calls).'),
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
 * Construct an initialized `McpServer` wired to `sap-aic-openai-proxy` or any
 * OpenAI-compatible web-search gateway.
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
      title: 'Web Search (Sonar Pro)',
      description: 'Search the live web using only sonar-pro, returning an answer and provider-reported source URLs (not independently verified).',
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
      title: 'Deep Web Research (Sonar Pro)',
      description: 'Run bounded parallel multi-step deep research using only sonar-pro: 2 parallel evidence calls for standard, 4 for comprehensive, 1 for fast/urls, or up to 12 custom sub_questions in parallel, then one synthesis call. Partial failures are reported.',
      inputSchema: z.object({
        query: z.string().min(1).describe('Complex topic or comparative question requiring deep multi-source synthesis.'),
        depth: z.enum(['fast', 'standard', 'comprehensive']).default('standard')
          .describe('Research depth: fast (1 single sonar-pro call, ideal with urls), standard (2 evidence angles + synthesis), or comprehensive (4 angles + synthesis).'),
        sub_questions: z.array(z.string().min(1)).min(1).max(12).optional()
          .describe('Optional custom research sub-questions/angles (1-12) to investigate in parallel with sonar-pro before synthesis.'),
        context: z.string().min(1).optional()
          .describe('Optional background, constraints, or target stack context to guide the research.'),
        ...FilterFields,
        max_tokens: z.number().int().min(256).max(16384).optional()
          .describe('Optional completion token cap per request (max 16384).'),
      }),
      outputSchema: SearchOutputSchema.extend({
        partial: z.boolean(),
        failures: z.array(z.string()),
        steps: z.array(z.object({ step: z.number().int(), answer: z.string(), sources: z.array(SourceSchema) })),
      }),
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const result = await client.research(args, { signal: extra?.signal });
        const structuredContent = {
          partial: result.partial,
          failures: result.failures,
          steps: result.steps,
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

  server.registerPrompt(
    'deep_research',
    {
      title: 'Sonar Pro Deep Research',
      description: 'Instruct the assistant to run comprehensive multi-angle deep research directly via sonar_research (sonar-pro).',
      argsSchema: {
        topic: z.string().min(1).describe('Research topic or question.'),
        context: z.string().optional().describe('Optional constraints, stack, or focus areas.'),
      },
    },
    ({ topic, context }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Conduct comprehensive deep research on: ${topic}`,
              context ? `Context & constraints: ${context}` : '',
              'Use the `sonar_research` MCP tool with `depth: "comprehensive"` (and `sub_questions` if helpful to cover distinct angles).',
              'If any claim needs extra verification, follow up with targeted `sonar_search` calls.',
              'Synthesize primary sources, numbers, trade-offs, caveats, and exact URLs without inventing citations.',
            ].filter(Boolean).join('\n\n'),
          },
        },
      ],
    }),
  );

  return server;
}
