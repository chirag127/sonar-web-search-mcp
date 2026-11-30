import assert from 'node:assert/strict';
import test from 'node:test';
import { extractSources, createSonarClient, loadConfig } from '../src/index.mjs';

test('citation positions preserve duplicates and invalid gaps with enriched metadata', () => {
  const payload = {
    citations: ['https://example.com/a', 'https://example.com/a', null, 'javascript:bad', 'https://example.com/b'],
    search_results: [{ url: 'https://example.com/a', title: 'A' }, { url: 'https://example.com/c' }],
  };
  assert.deepEqual(extractSources(payload).map(({ index, url }) => [index, url]), [
    [1, 'https://example.com/a'], [2, 'https://example.com/a'],
    [5, 'https://example.com/b'], [6, 'https://example.com/c'],
  ]);
  assert.equal(extractSources(payload)[1].title, 'A');
});

test('message citations retain their original positions', () => {
  assert.deepEqual(extractSources({ choices: [{ message: { citations: ['invalid', { url: 'https://example.com/b' }] } }] }),
    [{ index: 2, url: 'https://example.com/b' }]);
});

test('search and research preserve response-local citation identifiers', async () => {
  const client = createSonarClient(loadConfig({}), {
    fetchImpl: async () => Response.json({ citations: ['https://example.com/a', 'https://example.com/a', null, 'https://example.com/b'], choices: [{ message: { content: 'A [2]; B [4].' } }] }),
  });
  for (const result of [await client.search({ query: 'test' }), await client.research({ query: 'test' })]) {
    assert.equal(result.answer, 'A [2]; B [4].');
    assert.deepEqual(result.sources.map(s => s.index), [1, 2, 4]);
    for (const step of result.steps || []) assert.deepEqual(step.sources.map(s => s.index), [1, 2, 4]);
  }
});
