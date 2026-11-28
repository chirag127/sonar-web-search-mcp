import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import {
  buildSonarMessages,
  createSonarClient,
  createSonarMcpServer,
  extractSources,
  extractVerdict,
  loadConfig,
  normalizeProxyBaseUrl,
} from '../src/index.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('normalizeProxyBaseUrl handles trailing slashes and /v1 suffix', () => {
  assert.equal(normalizeProxyBaseUrl('http://127.0.0.1:8787'), 'http://127.0.0.1:8787');
  assert.equal(normalizeProxyBaseUrl('http://127.0.0.1:8787/'), 'http://127.0.0.1:8787');
  assert.equal(normalizeProxyBaseUrl('http://127.0.0.1:8787/v1'), 'http://127.0.0.1:8787');
  assert.equal(normalizeProxyBaseUrl('http://127.0.0.1:8787/v1/'), 'http://127.0.0.1:8787');
});

test('loadConfig reads generic WEB_SEARCH_* and SONAR_* aliases with defaults', () => {
  const genericCfg = loadConfig({
    WEB_SEARCH_BASE_URL: 'https://openrouter.ai/api/v1/',
    WEB_SEARCH_API_KEY: 'or-key',
    WEB_SEARCH_MODEL: 'openai/gpt-4o:online',
    WEB_SEARCH_RESEARCH_MODEL: 'perplexity/sonar-deep-research',
    WEB_SEARCH_FAST_MODEL: 'gpt-4o-search-preview',
    WEB_SEARCH_TIMEOUT_MS: '60000',
  });
  assert.equal(genericCfg.baseUrl, 'https://openrouter.ai/api');
  assert.equal(genericCfg.apiKey, 'or-key');
  assert.equal(genericCfg.searchModel, 'openai/gpt-4o:online');
  assert.equal(genericCfg.researchModel, 'perplexity/sonar-deep-research');
  assert.equal(genericCfg.factCheckModel, 'gpt-4o-search-preview');
  assert.equal(genericCfg.timeoutMs, 60000);

  const sonarCfg = loadConfig({
    SAP_PROXY_BASE_URL: 'http://127.0.0.1:9999/v1/',
    SAP_PROXY_API_KEY: 'secret-token',
    SONAR_SEARCH_MODEL: 'sonar-pro-custom',
    SONAR_TIMEOUT_MS: '45000',
  });
  assert.equal(sonarCfg.baseUrl, 'http://127.0.0.1:9999');
  assert.equal(sonarCfg.apiKey, 'secret-token');
  assert.equal(sonarCfg.searchModel, 'sonar-pro-custom');
  assert.equal(sonarCfg.researchModel, 'sonar-deep-research');
  assert.equal(sonarCfg.factCheckModel, 'sonar');
  assert.equal(sonarCfg.timeoutMs, 45000);
});

test('extractSources merges Perplexity, OpenAI/OpenRouter annotations, Gemini groundingMetadata, and inline links', () => {
  const payload = {
    citations: ['https://nodejs.org/en/about', { url: 'https://modelcontextprotocol.io/docs', title: 'MCP Docs' }],
    choices: [
      {
        message: {
          annotations: [
            {
              type: 'url_citation',
              url_citation: {
                url: 'https://nodejs.org/en/about',
                title: 'About Node.js',
                content: 'Node.js runtime overview',
              },
            },
          ],
          content: 'Check [MCP Docs](https://modelcontextprotocol.io/docs) and [Node releases](https://nodejs.org/en/about/previous-releases). Also see https://github.com/chirag127.',
        },
      },
    ],
    groundingMetadata: {
      groundingChunks: [
        { web: { uri: 'https://ai.google.dev/gemini-api/docs/grounding', title: 'Gemini Grounding' } },
      ],
    },
  };

  const sources = extractSources(payload, payload.choices[0].message.content);
  assert.deepEqual(
    sources.map((s) => s.url),
    [
      'https://nodejs.org/en/about',
      'https://modelcontextprotocol.io/docs',
      'https://ai.google.dev/gemini-api/docs/grounding',
      'https://nodejs.org/en/about/previous-releases',
      'https://github.com/chirag127',
    ],
  );
  assert.equal(sources[0].title, 'About Node.js');
  assert.equal(sources[0].snippet, 'Node.js runtime overview');
  assert.equal(sources[2].title, 'Gemini Grounding');
});

test('extractVerdict normalizes supported/contradicted/mixed/unverified headings', () => {
  assert.equal(extractVerdict('**Verdict:** Supported\nDetails...'), 'supported');
  assert.equal(extractVerdict('Verdict: contradicted — outdated claim.'), 'contradicted');
  assert.equal(extractVerdict('Verdict: mixed'), 'mixed');
  assert.equal(extractVerdict('No explicit verdict line'), 'unverified');
});

test('buildSonarMessages encodes domain filters and recency constraints', () => {
  const { system, user } = buildSonarMessages('search', {
    query: 'Node 24 release date',
    focus: 'concise',
    recency: 'month',
    include_domains: ['https://nodejs.org/', 'github.com.'],
    exclude_domains: ['pinterest.com'],
  });
  assert.match(system, /past 30 days/i);
  assert.match(system, /nodejs\.org, github\.com/);
  assert.match(system, /Exclude and do not cite these domains: pinterest\.com/);
  assert.equal(user, 'Node 24 release date');
});

test('MCP server executes all tools, model overrides, web_search_options, and model listing', async () => {
  const requests = [];
  const mockServer = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/v1/models') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({
        object: 'list',
        data: [
          { id: 'sonar-pro', owned_by: 'sap-ai-launchpad' },
          { id: 'sonar-deep-research', owned_by: 'sap-ai-launchpad' },
          { id: 'gpt-4o-search-preview', owned_by: 'openai' },
        ],
      }));
      return;
    }

    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      const parsed = JSON.parse(raw);
      requests.push({ url: req.url, auth: req.headers.authorization, body: parsed });

      let content = 'Default answer [1].\n\n## Sources\n- [1] Example — https://example.com/a';
      if (parsed.model === 'sonar-deep-research') {
        content = 'Deep synthesis across sources [1][2].\n\n## Sources\n- [1] Primary Spec — https://spec.example.org/\n- [2] Benchmarks — https://bench.example.org/';
      } else if (parsed.model === 'sonar') {
        content = 'Verdict: supported\n\nConfirmed by primary docs [1].\n\n## Sources\n- [1] Docs — https://docs.example.org/';
      } else if (parsed.model === 'gpt-4o-search-preview') {
        content = 'OpenAI search answer [1].\n\n## Sources\n- [1] OpenAI Search — https://platform.openai.com/';
      }

      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({
        id: 'chatcmpl-test',
        object: 'chat.completion',
        model: parsed.model,
        choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 42, completion_tokens: 25, total_tokens: 67 },
      }));
    });
  });

  await new Promise((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
  const { port } = mockServer.address();

  const config = loadConfig({
    SAP_PROXY_BASE_URL: `http://127.0.0.1:${port}`,
    SAP_PROXY_API_KEY: 'test-key',
  });
  const mcpServer = createSonarMcpServer({ config });
  const mcpClient = new Client({ name: 'test-client', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  try {
    await Promise.all([mcpServer.connect(serverTransport), mcpClient.connect(clientTransport)]);

    const listed = await mcpClient.listTools();
    assert.deepEqual(listed.tools.map((t) => t.name).sort(), [
      'sonar_fact_check',
      'sonar_list_models',
      'sonar_research',
      'sonar_search',
    ]);

    const modelsRes = await mcpClient.callTool({ name: 'sonar_list_models', arguments: {} });
    assert.equal(modelsRes.structuredContent.models.length, 3);
    assert.equal(modelsRes.structuredContent.models[2].id, 'gpt-4o-search-preview');

    const searchRes = await mcpClient.callTool({
      name: 'sonar_search',
      arguments: { query: 'test query', focus: 'concise', include_domains: ['example.com'] },
    });
    assert.equal(searchRes.isError, undefined);
    assert.equal(searchRes.structuredContent.model, 'sonar-pro');
    assert.equal(searchRes.structuredContent.sources[0].url, 'https://example.com/a');

    const customModelRes = await mcpClient.callTool({
      name: 'sonar_search',
      arguments: {
        query: 'search with openai model',
        model: 'gpt-4o-search-preview',
        search_context_size: 'high',
      },
    });
    assert.equal(customModelRes.structuredContent.model, 'gpt-4o-search-preview');
    assert.equal(customModelRes.structuredContent.sources[0].url, 'https://platform.openai.com/');

    const researchRes = await mcpClient.callTool({
      name: 'sonar_research',
      arguments: { query: 'compare specs', depth: 'comprehensive' },
    });
    assert.equal(researchRes.structuredContent.model, 'sonar-deep-research');
    assert.equal(researchRes.structuredContent.sources.length, 2);

    const checkRes = await mcpClient.callTool({
      name: 'sonar_fact_check',
      arguments: { claim: 'MCP uses JSON-RPC 2.0' },
    });
    assert.equal(checkRes.structuredContent.model, 'sonar');
    assert.equal(checkRes.structuredContent.verdict, 'supported');
    assert.equal(checkRes.structuredContent.sources[0].url, 'https://docs.example.org/');

    assert.equal(requests.length, 4);
    assert.equal(requests[0].auth, 'Bearer test-key');
    assert.equal(requests[0].body.web_search_options, undefined);
    assert.deepEqual(requests[1].body.web_search_options, { search_context_size: 'high' });
  } finally {
    await mcpClient.close();
    await mcpServer.close();
    await new Promise((resolve) => mockServer.close(resolve));
  }
});

test('createSonarClient surfaces HTTP errors cleanly', async () => {
  const client = createSonarClient(loadConfig({ SAP_PROXY_BASE_URL: 'http://127.0.0.1:8787' }), {
    fetchImpl: async () => new Response(JSON.stringify({ error: { message: 'session expired' } }), { status: 401 }),
  });
  await assert.rejects(() => client.search({ query: 'hi' }), /Proxy HTTP 401 for sonar-pro: session expired/);
});

test('stdio binary serves tools cleanly without polluting stdout', async () => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(REPO_ROOT, 'bin', 'sonar-web-search-mcp.mjs')],
    env: { ...process.env, SAP_PROXY_BASE_URL: 'http://127.0.0.1:18787' },
  });
  const client = new Client({ name: 'stdio-smoke', version: '1.0.0' });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.equal(tools.length, 4);
  } finally {
    await client.close();
  }
});
