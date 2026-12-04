import assert from 'node:assert/strict';
import test from 'node:test';
import { createSonarClient, loadConfig } from '../src/index.mjs';

function fixture(failures = []) {
  const requests = [];
  const client = createSonarClient({ ...loadConfig({}), searchModel: 'gpt-6-astra', researchModel: 'sonar-deep-research' }, {
    fetchImpl: async (_url, options) => {
      requests.push(JSON.parse(options.body));
      if (failures.includes(requests.length)) return new Response('unavailable', { status: 503 });
      return Response.json({ model: 'sonar-pro', citations: ['https://example.com/evidence'], choices: [{ message: { content: 'Evidence [1]. Generated URL https://example.com/invented' } }], usage: { prompt_tokens: 2, completion_tokens: 3, total_tokens: 5 } });
    },
  });
  return { client, requests };
}

test('direct overrides cannot bypass sonar-pro, including synthesis', async () => {
  const { client, requests } = fixture();
  const search = await client.search({ query: 'test', model: 'gpt-6-astra' });
  assert.deepEqual(search.sources.map(s => s.url), ['https://example.com/evidence']);
  const result = await client.research({ query: 'test', model: 'sonar-deep-research' });
  assert.equal(requests.length, 4);
  assert.ok(requests.every(r => r.model === 'sonar-pro'));
  assert.equal(result.steps.length, 2);
  assert.equal(result.partial, false);
  assert.equal(result.usage.total_tokens, 15);
  assert.match(requests[3].messages[1].content, /Synthesize/);
});

test('partial evidence and failed synthesis retain evidence and report failures', async () => {
  const { client, requests } = fixture([2, 3]);
  const result = await client.research({ query: 'test' });
  assert.equal(requests.length, 3);
  assert.equal(result.partial, true);
  assert.equal(result.failures.length, 2);
  assert.equal(result.steps.length, 1);
  assert.match(result.answer, /Synthesis unavailable/);
  assert.equal(result.sources.length, 1);
});

test('all evidence failures stop without synthesis', async () => {
  const { client, requests } = fixture([1, 2]);
  await assert.rejects(client.research({ query: 'test' }), /All research evidence requests failed/);
  assert.equal(requests.length, 2);
});

test('pre-cancelled research makes no requests', async () => {
  const { client, requests } = fixture();
  await assert.rejects(client.research({ query: 'test' }, { signal: AbortSignal.abort() }));
  assert.equal(requests.length, 0);
});

test('custom sub_questions, context, and comprehensive search_context_size', async () => {
  const { client, requests } = fixture();
  const result = await client.research({
    query: 'Compare MCP transports',
    depth: 'comprehensive',
    sub_questions: ['stdio vs Streamable HTTP latency', 'auth and session handling'],
    context: 'Node.js 22 production server',
  });
  assert.equal(requests.length, 3);
  assert.ok(requests.every((r) => r.model === 'sonar-pro'));
  assert.ok(requests.every((r) => r.web_search_options?.search_context_size === 'high'));
  assert.match(requests[0].messages[1].content, /stdio vs Streamable HTTP latency/);
  assert.match(requests[0].messages[1].content, /Node\.js 22 production server/);
  assert.match(requests[1].messages[1].content, /auth and session handling/);
  assert.equal(result.steps.length, 2);
});

test('batch urls fetch in parallel and run single-call synthesis in fast/urls mode', async () => {
  const proxyCalls = [];
  const fetchedUrls = [];
  const client = createSonarClient(loadConfig({}), {
    fetchImpl: async (url, options = {}) => {
      if (String(url).startsWith('https://')) {
        fetchedUrls.push(String(url));
        if (String(url).includes('fail')) return new Response('not found', { status: 404 });
        return new Response('<html><head><title>Obsidian Git</title></head><body><script>bad()</script><p>Free OAuth sync guide</p></body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        });
      }
      proxyCalls.push(JSON.parse(options.body));
      return Response.json({
        model: 'sonar-pro',
        citations: ['https://example.com/search'],
        choices: [{ message: { content: 'Combined synthesis [1].' } }],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      });
    },
  });

  const result = await client.research({
    query: 'Compare Obsidian Git plugins',
    urls: ['https://docs.example.com/a', 'https://docs.example.com/fail'],
  });
  assert.equal(fetchedUrls.length, 2);
  assert.equal(proxyCalls.length, 1);
  assert.match(proxyCalls[0].messages[1].content, /Free OAuth sync guide/);
  assert.doesNotMatch(proxyCalls[0].messages[1].content, /bad\(\)/);
  assert.equal(result.steps.length, 1);
  assert.equal(result.partial, true);
  assert.match(result.failures[0], /HTTP 404/);
  assert.ok(result.sources.some((s) => s.url === 'https://docs.example.com/a' && s.title === 'Obsidian Git'));
});

test('research supports more than 4 parallel sub_questions (up to 12) on sonar-pro', async () => {
  const { client, requests } = fixture();
  const subQuestions = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'];
  const result = await client.research({
    query: 'Multi-angle check',
    sub_questions: subQuestions,
  });
  assert.equal(requests.length, 7);
  assert.ok(requests.every((r) => r.model === 'sonar-pro'));
  assert.equal(result.steps.length, 6);
});
